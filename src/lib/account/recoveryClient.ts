import { resolveBackend } from "@/lib/staging/environment"; // STAGING-ONLY hunk: portable code reads import.meta.env directly
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { sessionIdFromAccessToken } from "./authSafety";

/**
 * Dedicated recovery-only auth client (PKCE). It requests the reset email and exchanges the callback
 * code with the same browser-held verifier, so the provider issues a signed `recovery` AMR.
 * Distinct storage key: the shared client never sees this verifier/session (its PKCE detection needs
 * its own verifier) and this client never reads the normal session. No URL detection, no auto refresh:
 * the page exchanges the code explicitly and the recovery window is short.
 * localStorage is required because the email link opens in a new tab of the same browser.
 *
 * The SDK keeps ONE verifier slot and erases it on every sign-out, session-missing read, rejected
 * password update and rejected recovery request, in any tab. That destroyed the verifier of an email
 * that was already sent, so a fresh valid link failed. The slot is therefore removable only by this
 * tab's own code exchange; a rejected request restores the previous verifier. Overwrite by a newer
 * successful request is inherent (only the newest email works in this browser). The verifier grants
 * nothing alone: the provider still binds it to the emailed code, and the form still needs signed recovery AMR.
 */
export const RECOVERY_STORAGE_KEY = "dh-recovery-pkce-v1";
export const RECOVERY_VERIFIER_KEY = `${RECOVERY_STORAGE_KEY}-code-verifier`;
let client: SupabaseClient | null = null;
let exchanging = 0;

const recoveryStorage = {
  getItem: (k: string) => window.localStorage.getItem(k),
  setItem: (k: string, v: string) => window.localStorage.setItem(k, v),
  removeItem: (k: string) => { if (k === RECOVERY_VERIFIER_KEY && exchanging === 0) return; window.localStorage.removeItem(k); },
};

export function recoveryAuth() {
  if (!client) {
    const key = resolveBackend().key as string;
    const opaque = key.startsWith("sb_publishable_") || key.startsWith("sb_secret_");
    client = createClient(resolveBackend().url as string, key, {
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (opaque && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
      auth: { flowType: "pkce", storageKey: RECOVERY_STORAGE_KEY, storage: recoveryStorage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return client.auth;
}

/** Test-only: drop the cached instance. */
export function resetRecoveryClientForTests() { client = null; exchanging = 0; }

const readVerifier = () => { try { return window.localStorage.getItem(RECOVERY_VERIFIER_KEY); } catch { return null; } };
const writeVerifier = (v: string | null) => { try { if (v === null) window.localStorage.removeItem(RECOVERY_VERIFIER_KEY); else window.localStorage.setItem(RECOVERY_VERIFIER_KEY, v); } catch { /* storage unavailable */ } };

/**
 * Request a recovery email. A definitive provider rejection (4xx, e.g. rate limit) restores the verifier
 * of the previously sent email; an unknown outcome keeps the new one (an email may have been sent for it).
 * The caller shows the same neutral message either way.
 */
export async function requestRecoveryEmail(email: string, redirectTo: string): Promise<void> {
  const prior = readVerifier();
  let restore = false;
  try {
    const { error } = await recoveryAuth().resetPasswordForEmail(email, { redirectTo });
    const status = (error as { status?: unknown } | null)?.status;
    restore = !!error && typeof status === "number" && status >= 400 && status < 500;
  } finally {
    if (restore) writeVerifier(prior);
  }
}

const EXCHANGE_CODES = ["flow_state_not_found", "flow_state_expired", "bad_code_verifier", "validation_failed", "over_request_rate_limit", "session_not_found"];
/** Fixed diagnostic labels only; never provider text, codes from the URL, tokens or identifiers. */
export type ExchangeReason = "ok" | "verifier_missing" | "verifier_not_recovery" | "exchange_unreachable" | "exchange_not_recovery" | "exchange_no_session" | `exchange_rejected_${string}`;
export type RecoveryExchange = { ok: boolean; sessionId: string | null; reason: ExchangeReason };
const exchanges = new Map<string, Promise<RecoveryExchange>>();
/** Exchange a callback code at most once per page load (no retry). sessionId is local matching only, never authorization. */
export function exchangeRecoveryCode(code: string): Promise<RecoveryExchange> {
  let p = exchanges.get(code);
  if (!p) {
    // The SDK stores the slot JSON-encoded as "<verifier>/recovery"; only its presence and type suffix are read.
    let verifier: unknown = null;
    try { const raw = readVerifier(); verifier = raw === null ? null : JSON.parse(raw); } catch { verifier = null; }
    if (typeof verifier !== "string" || !verifier) p = Promise.resolve({ ok: false, sessionId: null, reason: "verifier_missing" as const });
    else if (!verifier.endsWith("/recovery")) p = Promise.resolve({ ok: false, sessionId: null, reason: "verifier_not_recovery" as const });
    else {
      exchanging++;
      p = recoveryAuth().exchangeCodeForSession(code).then((r): RecoveryExchange => {
        if (r.error) {
          const e = r.error as { name?: unknown; code?: unknown };
          if (e.name === "AuthRetryableFetchError") return { ok: false, sessionId: null, reason: "exchange_unreachable" };
          const c = typeof e.code === "string" && EXCHANGE_CODES.includes(e.code) ? e.code : "other";
          return { ok: false, sessionId: null, reason: `exchange_rejected_${c}` };
        }
        const sessionId = sessionIdFromAccessToken(r.data.session?.access_token);
        if (!r.data.session || !sessionId) return { ok: false, sessionId, reason: "exchange_no_session" };
        if ((r.data as { redirectType?: string | null }).redirectType !== "recovery") return { ok: false, sessionId, reason: "exchange_not_recovery" };
        return { ok: true, sessionId, reason: "ok" };
      }, (): RecoveryExchange => ({ ok: false, sessionId: null, reason: "exchange_unreachable" }))
        .finally(() => { exchanging = Math.max(0, exchanging - 1); });
    }
    exchanges.set(code, p);
  }
  return p;
}
export function resetRecoveryExchangesForTests() { exchanges.clear(); }

/** Session id of the dedicated client's stored session, read locally for DENIAL decisions only. */
export function storedRecoverySessionId(): string | null {
  try {
    const raw = window.localStorage.getItem(RECOVERY_STORAGE_KEY);
    if (!raw) return null;
    return sessionIdFromAccessToken((JSON.parse(raw) as { access_token?: unknown })?.access_token);
  } catch { return null; }
}
