/** One shared same-origin destination resolver; credentials never belong in return URLs. */
export function safeReturnPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020%]/.test(value)) return fallback;
  try {
    const u = new URL(value, "https://internal.invalid");
    if (u.origin !== "https://internal.invalid" || /^(\/auth|\/reset-password)(\/|$)/.test(u.pathname)) return fallback;
    if (!/^\/(dashboard|admin|events|directory|marketplace|jobs|deals|reels|news|videos)(\/|$)/.test(u.pathname)) return fallback;
    return u.pathname + u.search + u.hash;
  } catch { return fallback; }
}

export function callbackOrigin(origin: string): string {
  const u = new URL(origin);
  const staging = import.meta.env.VITE_SUPABASE_PROJECT_ID === "aixgvkpakcwjudcrofxb";
  const allowed = staging
    ? ["http://localhost:8080", "https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app"]
    : [window.location.origin];
  if (u.origin !== origin || u.username || u.password || !allowed.includes(origin)) throw new Error("Untrusted authentication callback origin");
  return origin;
}

export const neutralEmailResponse = "If this address is eligible, an email will arrive with the next step.";

/** Fresh email-link authentication (provider records recovery links as "otp"). Not recovery on its own. */
export function recentRecovery(amr: unknown, now = Date.now() / 1000): number | null {
  if (!Array.isArray(amr)) return null;
  const hit = amr.filter(e => (e?.method === "otp" || e?.method === "recovery") && typeof e.timestamp === "number" && Number.isFinite(e.timestamp) && e.timestamp <= now && now - e.timestamp <= 600).map(e => e.timestamp as number);
  return hit.length ? Math.max(...hit) : null;
}

export type RecoveryIntentLike = { userId: string; sessionId: string; observedAt: number } | null | undefined;
/**
 * UX eligibility only: verified claims (sub/session_id/fresh email-link AMR) AND an SDK-observed
 * recovery redirect bound to the same user and provider session within the same 10-minute window.
 * A fresh OTP/magic-link sign-in without that observation never qualifies.
 */
export function recoveryIdentity(claims: Record<string, unknown> | undefined, userId: string | undefined, intent?: RecoveryIntentLike, now = Date.now() / 1000): string | null {
  if (!claims || !userId || claims.sub !== userId || typeof claims.session_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(claims.session_id)) return null;
  const authAt = recentRecovery(claims.amr, now);
  if (authAt === null || !intent || intent.userId !== userId || intent.sessionId !== claims.session_id) return null;
  if (!Number.isFinite(intent.observedAt) || intent.observedAt > now + 5 || now - intent.observedAt > 600 || intent.observedAt < authAt - 60) return null;
  return `${userId}:${claims.session_id}`;
}

export function recentMfa(amr: unknown, now: number): boolean {
  return Array.isArray(amr) && amr.some((entry) => entry?.method === "totp" && Number.isFinite(entry.timestamp) && entry.timestamp <= now && now - entry.timestamp <= 600);
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Local session matching only (never authorization): the provider session id inside an access token. */
export function sessionIdFromAccessToken(token: unknown): string | null {
  if (typeof token !== "string") return null;
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    return typeof json?.session_id === "string" && UUID_RE.test(json.session_id) ? json.session_id : null;
  } catch { return null; }
}
