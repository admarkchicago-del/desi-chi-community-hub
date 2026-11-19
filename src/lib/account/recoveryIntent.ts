import { sessionIdFromAccessToken } from "@/lib/account/authSafety";

/**
 * Recovery INTENT (UX only, never authorization). The managed provider records a recovery-link
 * sign-in as AMR "otp", identical to other email OTP sign-ins, so the JWT cannot distinguish recovery.
 * The SDK emits PASSWORD_RECOVERY only after it validated a provider redirect of type=recovery and
 * fetched the user. We record that observation (user id + provider session id + time, no tokens or
 * URL contents) in tab-local storage. The page requires it to match the verified JWT's sub/session.
 * Provider password endpoints enforce their own policy regardless of this marker.
 */
export const RECOVERY_INTENT_KEY = "dh.recovery-intent.v1";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type RecoveryIntent = { userId: string; sessionId: string; observedAt: number };

export function readRecoveryIntent(): RecoveryIntent | null {
  try {
    const raw = sessionStorage.getItem(RECOVERY_INTENT_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (!v || typeof v.userId !== "string" || !UUID_RE.test(v.userId) && !/^[\w-]{1,64}$/.test(v.userId)) return null;
    if (typeof v.sessionId !== "string" || !UUID_RE.test(v.sessionId) || typeof v.observedAt !== "number" || !Number.isFinite(v.observedAt)) return null;
    return { userId: v.userId, sessionId: v.sessionId, observedAt: v.observedAt };
  } catch { return null; }
}
export function clearRecoveryIntent() { try { sessionStorage.removeItem(RECOVERY_INTENT_KEY); } catch { /* storage unavailable */ } }

type SessionLike = { user?: { id?: unknown } | null; access_token?: unknown } | null | undefined;
export function recordRecoveryIntent(session: SessionLike, now = Date.now() / 1000) {
  const userId = session?.user?.id; const sessionId = sessionIdFromAccessToken(session?.access_token);
  if (typeof userId !== "string" || !sessionId) { clearRecoveryIntent(); return; }
  try { sessionStorage.setItem(RECOVERY_INTENT_KEY, JSON.stringify({ userId, sessionId, observedAt: Math.floor(now) })); } catch { /* storage unavailable: form stays closed */ }
}

type AuthLike = { onAuthStateChange: (cb: (event: string, session: SessionLike) => void) => unknown };
/** Must be installed at startup: the SDK emits PASSWORD_RECOVERY before lazy routes mount. */
export function installRecoveryIntentListener(auth: AuthLike) {
  auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") { recordRecoveryIntent(session); return; }
    if (event === "SIGNED_OUT") { clearRecoveryIntent(); return; }
    const intent = readRecoveryIntent();
    if (intent && session && sessionIdFromAccessToken(session.access_token) !== intent.sessionId) clearRecoveryIntent();
  });
}
