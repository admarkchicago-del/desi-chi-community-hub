// @vitest-environment jsdom
// @vitest-environment-options {"url":"http://localhost:8080/auth"}
// REAL SDK (auth-js) against a MOCKED HTTP provider. Exercises PKCE challenge/verifier transport and typed
// claims for the dedicated recovery client. Not hosted Auth: deployed AMR behaviour still needs user acceptance.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { exchangeRecoveryCode, recoveryAuth, resetRecoveryClientForTests, resetRecoveryExchangesForTests, RECOVERY_STORAGE_KEY } from "@/lib/account/recoveryClient";
import { recoveryIdentity } from "@/lib/account/authSafety";

const SID = "00000000-0000-4000-8000-0000000000aa";
const UID = "4d9375f8-0000-4000-8000-000000000001";
const b64u = (v: string) => btoa(v).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const now = () => Math.floor(Date.now() / 1000);
const jwt = (method: string) => `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify({ sub: UID, session_id: SID, aal: "aal1", amr: [{ method, timestamp: now() }], role: "authenticated", aud: "authenticated", iat: now(), exp: now() + 3600 }))}.sig`;

type Call = { url: string; method: string; body: any };
let calls: Call[] = [];
let tokenResponse: () => Response;
let amrMethod = "recovery";
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); calls = []; amrMethod = "recovery";
  resetRecoveryClientForTests(); resetRecoveryExchangesForTests();
  tokenResponse = () => { const t = jwt(amrMethod); return json(200, { access_token: t, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: now() + 3600, user: { id: UID, aud: "authenticated", factors: [] } }); };
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ url, method: init?.method ?? "GET", body });
    if (url.includes("/auth/v1/recover")) return json(200, {});
    if (url.includes("/auth/v1/token?grant_type=pkce")) return tokenResponse();
    if (url.endsWith("/auth/v1/user")) return json(200, { id: UID, aud: "authenticated", factors: [] });
    return json(404, {});
  }));
});

async function sha256b64u(v: string) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)); return b64u(String.fromCharCode(...new Uint8Array(d))); }

describe("recovery PKCE client (real SDK, mocked provider HTTP)", () => {
  it("requests with an S256 challenge, exchanges with the matching verifier and yields signed recovery identity", async () => {
    await recoveryAuth().resetPasswordForEmail("test@example.invalid", { redirectTo: "http://localhost:8080/reset-password" });
    const recover = calls.find(c => c.url.includes("/recover"))!;
    expect(recover.body.code_challenge_method).toBe("s256");
    const stored = JSON.parse(localStorage.getItem(`${RECOVERY_STORAGE_KEY}-code-verifier`)!) as string;
    expect(stored.endsWith("/recovery")).toBe(true);
    const verifier = stored.split("/")[0];
    expect(await sha256b64u(verifier)).toBe(recover.body.code_challenge);

    expect((await exchangeRecoveryCode("code-1")).ok).toBe(true);
    const token = calls.find(c => c.url.includes("grant_type=pkce"))!;
    expect(token.body).toEqual({ auth_code: "code-1", code_verifier: verifier });
    expect(localStorage.getItem(`${RECOVERY_STORAGE_KEY}-code-verifier`)).toBeNull();

    const claims = await recoveryAuth().getClaims(); const user = await recoveryAuth().getUser();
    expect(recoveryIdentity(claims.data?.claims as never, user.data.user?.id)).toBe(`${UID}:${SID}`);
    // The shared app client's storage is never written by the recovery client.
    expect(Object.keys(localStorage).every(k => k.startsWith(RECOVERY_STORAGE_KEY))).toBe(true);
  });
  it("a replayed code (verifier consumed) never exchanges or opens", async () => {
    await recoveryAuth().resetPasswordForEmail("test@example.invalid", { redirectTo: "http://localhost:8080/reset-password" });
    expect((await exchangeRecoveryCode("code-1")).ok).toBe(true);
    resetRecoveryClientForTests(); localStorage.clear(); resetRecoveryExchangesForTests(); calls = [];
    expect((await exchangeRecoveryCode("code-1")).ok).toBe(false);
    expect(calls.some(c => c.url.includes("grant_type=pkce"))).toBe(false);
  });
  it("a code from a different browser (no verifier) never exchanges", async () => {
    expect((await exchangeRecoveryCode("foreign")).ok).toBe(false);
    expect(calls.some(c => c.url.includes("grant_type=pkce"))).toBe(false);
  });
  it("a provider-rejected or malformed exchange yields no session", async () => {
    await recoveryAuth().resetPasswordForEmail("test@example.invalid", { redirectTo: "http://localhost:8080/reset-password" });
    tokenResponse = () => json(403, { code: "flow_state_expired", msg: "expired" });
    expect((await exchangeRecoveryCode("bad")).ok).toBe(false);
    expect((await recoveryAuth().getSession()).data.session).toBeNull();
  });
  it("a non-recovery PKCE sign-in (verifier without the recovery suffix) is not accepted", async () => {
    await recoveryAuth().resetPasswordForEmail("test@example.invalid", { redirectTo: "http://localhost:8080/reset-password" });
    const key = `${RECOVERY_STORAGE_KEY}-code-verifier`;
    localStorage.setItem(key, JSON.stringify((JSON.parse(localStorage.getItem(key)!) as string).replace("/recovery", "")));
    expect((await exchangeRecoveryCode("code-x")).ok).toBe(false);
  });
  it("an exchanged session with generic otp AMR does not qualify", async () => {
    amrMethod = "otp";
    await recoveryAuth().resetPasswordForEmail("test@example.invalid", { redirectTo: "http://localhost:8080/reset-password" });
    expect((await exchangeRecoveryCode("code-otp")).ok).toBe(true);
    const claims = await recoveryAuth().getClaims(); const user = await recoveryAuth().getUser();
    expect(recoveryIdentity(claims.data?.claims as never, user.data.user?.id)).toBeNull();
  });
});
