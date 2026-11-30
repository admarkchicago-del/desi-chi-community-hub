// STAGING-ONLY: identity security staging copy. Strip from any portable patch.
export const STAGING_BACKEND_REF = "aixgvkpakcwjudcrofxb";
export const STAGING_BACKEND_ORIGIN = "https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud";
export const FORBIDDEN_BACKEND_REFS = ["bcimdzwqgpkrfexutmoo"];
/** Exact isolated draft backend (P5 two-account draft thr_ta3e9u0cma9j); its env carries no project ref. */
export const DRAFT_BACKEND_ORIGIN = "https://cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0-thr_ta3e9u0cma9j.lovableproject.com";
export const DRAFT_BACKEND_PATH = "/_port_8001";

function isExactDraftBackend(url: unknown): boolean {
  try { const u = new URL(String(url)); return !u.username && !u.password && u.origin === DRAFT_BACKEND_ORIGIN && u.pathname.replace(/\/$/, "") === DRAFT_BACKEND_PATH && !u.search && !u.hash; } catch { return false; }
}

export const isStagingCopy = () => import.meta.env.VITE_SUPABASE_PROJECT_ID === STAGING_BACKEND_REF || isExactDraftBackend(import.meta.env.VITE_SUPABASE_URL);

export function configuredBackendError(url = import.meta.env.VITE_SUPABASE_URL, ref = import.meta.env.VITE_SUPABASE_PROJECT_ID): string | null {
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
  const pageOrigin = new URL(base).origin;
  const origin = u.origin.replace(/^ws(s?):/, "http$1:");
  if (origin === STAGING_BACKEND_ORIGIN || origin === pageOrigin) return null;
  if (origin === DRAFT_BACKEND_ORIGIN && (u.pathname === DRAFT_BACKEND_PATH || u.pathname.startsWith(DRAFT_BACKEND_PATH + "/"))) return null;
  return `blocked staging egress: ${u.host}`;
}

/** Early staging-only CSP (meta delivery; frame-ancestors/report-uri unsupported). */
export function stagingCsp(pageOrigin: string): string {
  const ws = pageOrigin.replace(/^http/, "ws");
  // CSP host-source grammar rejects the underscore in the draft host, so CSP names its parent domain;
  // the fetch/XHR/WebSocket/beacon guard still enforces the exact draft origin and path.
  const be = `${STAGING_BACKEND_ORIGIN} https://*.lovableproject.com`;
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
