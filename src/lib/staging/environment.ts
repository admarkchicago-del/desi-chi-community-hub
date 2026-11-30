// STAGING-ONLY: identity security staging copy. Strip from any portable patch.
export const STAGING_BACKEND_REF = "aixgvkpakcwjudcrofxb";
export const STAGING_BACKEND_ORIGIN = "https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud";
export const FORBIDDEN_BACKEND_REFS = ["bcimdzwqgpkrfexutmoo"];
/** Exact isolated draft backend (P5 two-account draft thr_ta3e9u0cma9j); its env carries no project ref. */
export const DRAFT_BACKEND_ORIGIN = "https://cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0-thr_ta3e9u0cma9j.lovableproject.com";
export const DRAFT_BACKEND_PATH = "/_port_8001";
/** Exact hosted preview host of this draft. Its build bakes in the repo's existing-staging values, so it is overridden below. */
export const DRAFT_PREVIEW_HOST = "id-preview-1--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app";
/** Publishable (anon) key of this draft's isolated backend; public by design, not a secret. */
export const DRAFT_PUBLISHABLE_KEY = "eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6IjljMjU0ZDA2LTZmODUtNGQwYi05ZjE5LTMwYmY3MTQ5MmZhZSJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk1Mzk0NzY3LCJuYmYiOjE3OTUzOTQ3NjcsImV4cCI6MjExMDc1NDc2N30.Xwcim1-B9N2sFhIwhMjL-C8dYMZL7vtbn2XiuD56-uG8oYoCpdLnjitBAzdEJlqStU36y4wNzBRJYl1_XM184A";
const DRAFT_SURFACE_HOSTS = [DRAFT_PREVIEW_HOST, new URL(DRAFT_BACKEND_ORIGIN).host];
const currentHost = () => (typeof location !== "undefined" ? location.host : "");
/** True only on this draft's exact preview hosts. */
export const isDraftSurface = (host: string = currentHost()) => DRAFT_SURFACE_HOSTS.includes(host);

export interface BackendConfig { url: string; key: string; ref: string }
/**
 * Effective backend for this build. On the draft's own preview hosts it is always the draft's isolated
 * backend, whatever values the build baked in; elsewhere it is the build's env values.
 */
export function resolveBackend(host: string = currentHost()): BackendConfig {
  if (isDraftSurface(host)) return { url: DRAFT_BACKEND_ORIGIN + DRAFT_BACKEND_PATH, key: DRAFT_PUBLISHABLE_KEY, ref: "" };
  return { url: String(import.meta.env.VITE_SUPABASE_URL ?? ""), key: String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ""), ref: String(import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "") };
}

function isExactDraftBackend(url: unknown): boolean {
  try { const u = new URL(String(url)); return !u.username && !u.password && u.origin === DRAFT_BACKEND_ORIGIN && u.pathname.replace(/\/$/, "") === DRAFT_BACKEND_PATH && !u.search && !u.hash; } catch { return false; }
}

export const isStagingCopy = () => isDraftSurface() || import.meta.env.VITE_SUPABASE_PROJECT_ID === STAGING_BACKEND_REF || isExactDraftBackend(import.meta.env.VITE_SUPABASE_URL);

export function configuredBackendError(url: unknown = resolveBackend().url, ref: unknown = resolveBackend().ref, host: string = currentHost(), key: unknown = resolveBackend().key): string | null {
  // On the draft's own preview hosts nothing but the draft's isolated backend is acceptable.
  if (isDraftSurface(host)) return !ref && isExactDraftBackend(url) && key === DRAFT_PUBLISHABLE_KEY ? null : "draft preview backend is not this draft's isolated backend";
  if (!ref && isExactDraftBackend(url)) return null;
  if (ref !== STAGING_BACKEND_REF) return "backend ref is not the approved staging ref";
  let u: URL;
  try { u = new URL(String(url)); } catch { return "backend URL unparseable"; }
  if (u.username || u.password) return "backend URL has userinfo";
  if (u.origin !== STAGING_BACKEND_ORIGIN) return "backend origin is not the approved staging origin";
  return null;
}

/** Exact allowlist: only the page's own origin and the approved staging backend. */
export function blockedTargetReason(target: string, base = "http://localhost"): string | null {
  let u: URL;
  try { u = new URL(target, base); } catch { return "unparseable target"; }
  if (u.protocol === "data:" || u.protocol === "blob:") return null;
  if (FORBIDDEN_BACKEND_REFS.some((r) => u.href.includes(r))) return "forbidden source backend";
  if (u.username || u.password) return "target has userinfo";
  const page = new URL(base);
  const pageOrigin = page.origin;
  const origin = u.origin.replace(/^ws(s?):/, "http$1:");
  if (origin === pageOrigin) return null;
  if (origin === STAGING_BACKEND_ORIGIN) return isDraftSurface(page.host) ? "blocked: draft preview may only reach its isolated backend" : null;
  if (origin === DRAFT_BACKEND_ORIGIN && (u.pathname === DRAFT_BACKEND_PATH || u.pathname.startsWith(DRAFT_BACKEND_PATH + "/"))) return null;
  return `blocked staging egress: ${u.host}`;
}

/** Early staging-only CSP (meta delivery; frame-ancestors/report-uri unsupported). */
export function stagingCsp(pageOrigin: string): string {
  const ws = pageOrigin.replace(/^http/, "ws");
  // CSP host-source grammar rejects the underscore in the draft host, so CSP names its parent domain;
  // the fetch/XHR/WebSocket/beacon guard still enforces the exact draft origin and path.
  const be = isDraftSurface(new URL(pageOrigin).host) ? "https://*.lovableproject.com" : `${STAGING_BACKEND_ORIGIN} https://*.lovableproject.com`;
  return [
    "default-src 'self'",
    // Vite dev preview needs inline/eval module bootstrapping (narrow documented exception).
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${be}`,
    `media-src 'self' blob: ${be}`,
    "font-src 'self' data:",
    `connect-src 'self' ${ws} ${be} ${be.replace(/https:/g, "wss:")}`,
    "frame-src 'none'",
    "object-src 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "worker-src 'self' blob:",
  ].join("; ");
}

/** True in this staging copy: Maps/video/third-party embeds are replaced by placeholders. */
export const externalEmbedsDisabled = () => isStagingCopy();
