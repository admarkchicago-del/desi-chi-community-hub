import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { sessionIdFromAccessToken } from "./authSafety";

/**
 * Dedicated recovery-only auth client (PKCE). It requests the reset email and exchanges the callback
 * code with the same browser-held verifier, so the provider issues a signed `recovery` AMR.
 * Distinct storage key: the shared client never sees this verifier/session (its PKCE detection needs
 * its own verifier) and this client never reads the normal session. No URL detection, no auto refresh:
 * the page exchanges the code explicitly and the recovery window is short.
 * localStorage is required because the email link opens in a new tab of the same browser.
 */
export const RECOVERY_STORAGE_KEY = "dh-recovery-pkce-v1";
let client: SupabaseClient | null = null;

export function recoveryAuth() {
  if (!client) {
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
    const opaque = key.startsWith("sb_publishable_") || key.startsWith("sb_secret_");
    client = createClient(import.meta.env.VITE_SUPABASE_URL as string, key, {
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (opaque && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
      auth: { flowType: "pkce", storageKey: RECOVERY_STORAGE_KEY, storage: window.localStorage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return client.auth;
}

/** Test-only: drop the cached instance. */
export function resetRecoveryClientForTests() { client = null; }

export type RecoveryExchange = { ok: boolean; sessionId: string | null };
const exchanges = new Map<string, Promise<RecoveryExchange>>();
/** Exchange a callback code at most once per page load (no retry). sessionId is local matching only, never authorization. */
export function exchangeRecoveryCode(code: string): Promise<RecoveryExchange> {
  let p = exchanges.get(code);
  if (!p) {
    p = recoveryAuth().exchangeCodeForSession(code).then(r => {
      const sessionId = r.error ? null : sessionIdFromAccessToken(r.data.session?.access_token);
      const ok = !r.error && !!r.data.session && !!sessionId && (r.data as { redirectType?: string | null }).redirectType === "recovery";
      return { ok, sessionId };
    }, () => ({ ok: false, sessionId: null }));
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
