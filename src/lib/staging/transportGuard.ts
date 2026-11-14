// STAGING-ONLY transport guard. Imported first in main.tsx so it runs before any
// client, analytics or provider code. Strip from any portable patch.
import { blockedTargetReason, configuredBackendError, stagingCsp } from "./environment";

const configError = configuredBackendError();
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
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const reason = blockedTargetReason(url, location.href);
    if (reason) return Promise.reject(new TypeError(`[staging] ${reason}`));
    // Cross-origin redirects must not escape the allowlist.
    return origFetch(input, { ...init, redirect: "error" });
  };
  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
    const reason = blockedTargetReason(String(url), location.href);
    if (reason) throw new TypeError(`[staging] ${reason}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (origOpen as any).call(this, method, url, ...rest);
  } as typeof XMLHttpRequest.prototype.open;
  if (navigator.sendBeacon) {
    const origBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => (blockedTargetReason(String(url), location.href) ? false : origBeacon(url, data));
  }
  const OrigWS = window.WebSocket;
  window.WebSocket = class extends OrigWS {
    constructor(url: string | URL, protocols?: string | string[]) {
      const reason = blockedTargetReason(String(url).replace(/^ws/, "http"), location.href);
      if (reason) throw new TypeError(`[staging] ${reason}`);
      super(url, protocols);
    }
  } as typeof WebSocket;
}
