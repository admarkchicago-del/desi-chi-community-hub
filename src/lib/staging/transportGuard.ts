// STAGING-ONLY transport guard. Imported first in main.tsx so it runs before any
// client, analytics or provider code. Strip from any portable patch.
import { blockedTargetReason, configuredBackendError, resolveBackend, stagingCsp } from "./environment";
import { classifyTarget, firstPartyDraftUrl, isAuthEndpoint, recordAuthTransport } from "./transportDiag";

export { firstPartyDraftUrl } from "./transportDiag";

const effective = resolveBackend();
const configError = configuredBackendError(effective.url, effective.ref, typeof location !== "undefined" ? location.host : "", effective.key);
if (configError) {
  document.documentElement.innerHTML = `<body style="font-family:sans-serif;padding:2rem"><h1>Staging preflight failed</h1><p>${configError}. Networking disabled.</p></body>`;
  throw new Error(`[staging] ${configError}`);
}

if (typeof window !== "undefined") {
  const meta = document.createElement("meta");
  meta.httpEquiv = "Content-Security-Policy";
  meta.content = stagingCsp(location.origin);
  document.head.prepend(meta);
  const origFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = firstPartyDraftUrl(raw, location.host, location.origin);
    if (url !== raw) input = input instanceof Request ? new Request(url, input) : url;
    const reason = blockedTargetReason(url, location.href);
    const auth = isAuthEndpoint(url);
    const target = classifyTarget(url, location.origin);
    if (reason) { if (auth) recordAuthTransport("guard_blocked", target); return Promise.reject(new TypeError(`[staging] ${reason}`)); }
    if (auth) recordAuthTransport("dispatched", target);
    // Cross-origin redirects must not escape the allowlist.
    const pending = origFetch(input, { ...init, redirect: "error" });
    if (!auth) return pending;
    return pending.then(
      (r) => { recordAuthTransport(r.type === "opaqueredirect" ? "fetch_rejected" : `http_${r.status}`, target); return r; },
      (e) => { recordAuthTransport("fetch_rejected", target); throw e; },
    );
  };
  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
    url = firstPartyDraftUrl(String(url), location.host, location.origin);
    const reason = blockedTargetReason(String(url), location.href);
    if (reason) throw new TypeError(`[staging] ${reason}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (origOpen as any).call(this, method, url, ...rest);
  } as typeof XMLHttpRequest.prototype.open;
  if (navigator.sendBeacon) {
    const origBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => (url = firstPartyDraftUrl(String(url), location.host, location.origin), blockedTargetReason(String(url), location.href) ? false : origBeacon(url, data));
  }
  const OrigWS = window.WebSocket;
  window.WebSocket = class extends OrigWS {
    constructor(url: string | URL, protocols?: string | string[]) {
      // Realtime uses wss://<draft host>/_port_8001; map it to the first-party preview path too.
      const asHttp = String(url).replace(/^ws/, "http");
      const mapped = firstPartyDraftUrl(asHttp, location.host, location.origin);
      if (mapped !== asHttp) url = mapped.replace(/^http/, "ws");
      const reason = blockedTargetReason(String(url).replace(/^ws/, "http"), location.href);
      if (reason) throw new TypeError(`[staging] ${reason}`);
      super(url, protocols);
    }
  } as typeof WebSocket;
}
