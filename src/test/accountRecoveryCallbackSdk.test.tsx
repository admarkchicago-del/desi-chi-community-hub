// @vitest-environment jsdom
// @vitest-environment-options {"url":"http://localhost:8080/reset-password"}
// REAL auth-js SDK + real ResetPassword/recoveryCallback against MOCKED provider HTTP (deferrable token call).
// The SDK itself emits INITIAL_SESSION / SIGNED_IN, so the startup event race is real. Not hosted Auth.
import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recoveryAuth, resetRecoveryClientForTests, resetRecoveryExchangesForTests, RECOVERY_STORAGE_KEY } from "@/lib/account/recoveryClient";
import { resetRecoveryCallbackForTests } from "@/lib/account/recoveryCallback";
import ResetPassword from "@/pages/ResetPassword";

const UID = "4d9375f8-0000-4000-8000-000000000001";
const S = (n: number) => `00000000-0000-4000-8000-0000000000a${n}`;
const b64u = (v: string) => btoa(v).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const now = () => Math.floor(Date.now() / 1000);
const jwt = (sid: string, method = "recovery") => `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify({ sub: UID, session_id: sid, aal: "aal1", amr: [{ method, timestamp: now() }], role: "authenticated", aud: "authenticated", iat: now(), exp: now() + 3600 }))}.sig`;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const sessionBody = (sid: string) => ({ access_token: jwt(sid), refresh_token: "r-" + sid, token_type: "bearer", expires_in: 3600, expires_at: now() + 3600, user: { id: UID, aud: "authenticated", factors: [] } });

let calls: string[] = [];
let tokenGate: Promise<Response>;
let releaseToken: (r: Response) => void;
const flush = (ms = 20) => act(async () => { await new Promise(r => setTimeout(r, ms)); });
const inputs = () => document.querySelectorAll('input[type="password"]').length;
const page = () => render(<MemoryRouter><ResetPassword /></MemoryRouter>);
async function reload() { cleanup(); resetRecoveryClientForTests(); resetRecoveryExchangesForTests(); resetRecoveryCallbackForTests(); window.history.replaceState(null, "", "/reset-password"); page(); await flush(60); }
const cacheSession = (sid: string) => localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(sessionBody(sid)));
async function requestEmail() { await recoveryAuth().resetPasswordForEmail("test@example.invalid", { redirectTo: "http://localhost:8080/reset-password" }); }

beforeEach(() => {
  cleanup(); localStorage.clear(); sessionStorage.clear(); calls = [];
  resetRecoveryClientForTests(); resetRecoveryExchangesForTests(); resetRecoveryCallbackForTests();
  window.history.replaceState(null, "", "/reset-password");
  tokenGate = new Promise(r => { releaseToken = r; });
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    calls.push(url);
    if (url.includes("/auth/v1/recover")) return json(200, {});
    if (url.includes("grant_type=pkce")) return tokenGate;
    if (url.includes("/auth/v1/logout")) return new Response(null, { status: 204 });
    if (url.endsWith("/auth/v1/user")) return json(200, { id: UID, aud: "authenticated", factors: [] });
    return json(404, {});
  }));
});

describe("ResetPassword callback gate with the real SDK (mocked HTTP)", () => {
  it("control: a cached valid recovery session opens without a callback", async () => {
    cacheSession(S(1)); page(); await flush(60); expect(inputs()).toBe(2);
  });
  it("explicit provider error with a cached valid recovery session stays closed, including after reload", async () => {
    cacheSession(S(1)); window.history.replaceState(null, "", "/reset-password?error=access_denied&error_code=otp_expired");
    page(); await flush(60);
    expect(inputs()).toBe(0); expect(calls.some(c => c.includes("grant_type=pkce"))).toBe(false);
    await reload(); expect(inputs()).toBe(0);
  });
  it("deferred rejected exchange after the SDK's INITIAL_SESSION for a cached session never opens; reload stays closed", async () => {
    cacheSession(S(1)); await requestEmail(); resetRecoveryClientForTests();
    window.history.replaceState(null, "", "/reset-password?code=used-code");
    page(); await flush(60);
    expect(calls.some(c => c.includes("grant_type=pkce"))).toBe(true);
    expect(inputs()).toBe(0);
    await act(async () => { releaseToken(json(403, { code: "flow_state_not_found", msg: "used" })); }); await flush(60);
    expect(inputs()).toBe(0);
    await reload(); expect(inputs()).toBe(0);
  });
  it("valid deferred callback with no cached session opens after the SDK's SIGNED_IN and success; reload keeps it", async () => {
    await requestEmail(); resetRecoveryClientForTests();
    window.history.replaceState(null, "", "/reset-password?code=fresh-code");
    page(); await flush(60); expect(inputs()).toBe(0);
    await act(async () => { releaseToken(json(200, sessionBody(S(2)))); }); await flush(80);
    expect(inputs()).toBe(2);
    await reload(); expect(inputs()).toBe(2);
  });
  it("cancel before the exchange completes: the late session is logged out locally and reopen stays closed", async () => {
    await requestEmail(); resetRecoveryClientForTests();
    window.history.replaceState(null, "", "/reset-password?code=fresh-code");
    const r = page(); await flush(60);
    await act(async () => { (r.getByText("Cancel and return to sign in") as HTMLButtonElement).click(); }); await flush();
    await act(async () => { releaseToken(json(200, sessionBody(S(3)))); }); await flush(80);
    expect(calls.filter(c => c.includes("/logout")).length).toBe(1);
    expect(localStorage.getItem(RECOVERY_STORAGE_KEY)).toBeNull();
    await reload(); expect(inputs()).toBe(0);
  });
});
