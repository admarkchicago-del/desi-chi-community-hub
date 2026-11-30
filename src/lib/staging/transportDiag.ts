// STAGING-ONLY: sanitized transport stage labels so testers can report the first failing step
// without URLs, tokens or bodies. Strip from any portable patch.
import { DRAFT_BACKEND_ORIGIN, DRAFT_BACKEND_PATH, STAGING_BACKEND_ORIGIN } from "./environment";

export type AuthTransportStage =
  | "none" | "guard_blocked" | "dispatched" | "fetch_rejected" | `http_${number}`;
export type AuthTransportTarget = "first_party" | "draft_direct" | "staging" | "other";

let last: { stage: AuthTransportStage; target: AuthTransportTarget } = { stage: "none", target: "other" };

export function classifyTarget(url: string, pageOrigin: string): AuthTransportTarget {
  try {
    const u = new URL(url, pageOrigin);
    if (u.origin === pageOrigin && u.pathname.startsWith(DRAFT_BACKEND_PATH + "/")) return "first_party";
    if (u.origin === DRAFT_BACKEND_ORIGIN) return "draft_direct";
    if (u.origin === STAGING_BACKEND_ORIGIN) return "staging";
  } catch { /* fall through */ }
  return "other";
}

/** Only auth endpoints are recorded; nothing beyond the fixed stage/target labels is kept. */
export const isAuthEndpoint = (url: string) => /\/auth\/v1\//.test(url);
export function recordAuthTransport(stage: AuthTransportStage, target: AuthTransportTarget) { last = { stage, target }; }
export function lastAuthTransport() { return last; }
export function resetAuthTransport() { last = { stage: "none", target: "other" }; }

// The hosted draft preview (id-preview-1) reaches the draft backend through its own first-party
// /_port_8001 path; calling the lovableproject.com host cross-site needs third-party cookies that
// browsers such as Opera block. Rewrite only that exact prefix, only on the exact draft preview host.
const DRAFT_PREVIEW_HOST = "id-preview-1--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app";
export function firstPartyDraftUrl(url: string, pageHost: string, pageOrigin: string): string {
  const prefix = DRAFT_BACKEND_ORIGIN + DRAFT_BACKEND_PATH + "/";
  return pageHost === DRAFT_PREVIEW_HOST && url.startsWith(prefix) ? pageOrigin + DRAFT_BACKEND_PATH + "/" + url.slice(prefix.length) : url;
}
