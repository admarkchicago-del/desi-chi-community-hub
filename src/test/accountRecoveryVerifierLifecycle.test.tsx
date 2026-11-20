// @vitest-environment jsdom
// @vitest-environment-options {"url":"http://localhost:8080/reset-password"}
// REAL auth-js SDK + real Auth request path + real ResetPassword against a MOCKED provider that
// enforces PKCE (challenge stored per recovery request, verifier checked at exchange, single-use flow states).
// Local component observations only; not hosted Auth.
import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { recoveryAuth, requestRecoveryEmail, resetRecoveryClientForTests, resetRecoveryExchangesForTests, RECOVERY_STORAGE_KEY } from "@/lib/account/recoveryClient";
import { resetRecoveryCallbackForTests } from "@/lib/account/recoveryCallback";
import ResetPassword from "@/pages/ResetPassword";

const UID = "4d9375f8-0000-4000-8000-000000000001";
const b64u = (v: string | Buffer) => Buffer.from(v).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const now = () => Math.floor(Date.now() / 1000);
const jwt = (sid: string, method: string) => `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify({ sub: UID, session_id: sid, aal: "aal1", amr: [{ method, timestamp: now() }], role: "authenticated", aud: "authenticated", iat: now(), exp: now() + 3600 }))}.sig`;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "x-supabase-api-version": "2024-01-01" } });
const sid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const sessionBody = (s: string, method = "recovery") => ({ access_token: jwt(s, method), refresh_token: "r-" + s, token_type: "bearer", expires_in: 3600, expires_at: now() + 3600, user: { id: UID, aud: "authenticated", factors: [] } });

type Flow = { challenge: string; method: string; used: boolean; amr: string };
let flows: Flow[] = [];
let recoverStatus: number[] = [];
let tokenCalls = 0;
let nextAmr = "recovery";
const flush = (ms = 40) => act(async () => { await new Promise(r => setTimeout(r, ms)); });
const inputs = () => document.querySelectorAll('input[type="password"]').length;
const text = () => document.body.textContent ?? "";
async function openLink(query: string) {
  cleanup(); resetRecoveryClientForTests(); resetRecoveryExchangesForTests(); resetRecoveryCallbackForTests();
  window.history.replaceState(null, "", "/reset-password" + query);
  render(<MemoryRouter><ResetPassword /></MemoryRouter>); await flush(80);
}
const request = () => requestRecoveryEmail("test@example.invalid", "http://localhost:8080/reset-password");

beforeEach(() => {
  cleanup(); localStorage.clear(); sessionStorage.clear(); flows = []; recoverStatus = []; tokenCalls = 0; nextAmr = "recovery";
  resetRecoveryClientForTests(); resetRecoveryExchangesForTests(); resetRecoveryCallbackForTests();
  window.history.replaceState(null, "", "/reset-password");
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    if (url.includes("/auth/v1/recover")) {
      const status = recoverStatus.shift() ?? 200;
      if (status !== 200) return json(status, { code: "over_email_send_rate_limit", msg: "rate limited" });
      flows.push({ challenge: body.code_challenge, method: body.code_challenge_method, used: false, amr: nextAmr });
      return json(200, {});
    }
    if (url.includes("grant_type=pkce")) {
      tokenCalls++;
      const f = flows[Number(String(body.auth_code).replace("code-", "")) - 1];
      if (!f || f.used) return json(404, { code: "flow_state_not_found", msg: "not found" });
      const expected = f.method === "s256" ? b64u(createHash("sha256").update(String(body.code_verifier)).digest()) : String(body.code_verifier);
      if (expected !== f.challenge) return json(403, { code: "bad_code_verifier", msg: "mismatch" });
      f.used = true;
      return json(200, sessionBody(sid(tokenCalls), f.amr));
    }
    if (url.includes("/auth/v1/logout")) return new Response(null, { status: 204 });
    if (url.endsWith("/auth/v1/user")) return json(200, { id: UID, aud: "authenticated", factors: [] });
    return json(404, {});
  }));
});

describe("recovery verifier lifecycle across repeated requests and tabs (real SDK, PKCE-enforcing mock)", () => {
  it("control: one request, its link opens the form", async () => {
    await request(); await openLink("?code=code-1"); expect(inputs()).toBe(2);
  });
  it("a rejected (rate-limited) repeat request does not destroy the verifier of the email already sent", async () => {
    recoverStatus = [200, 429];
    await request(); await request();
    expect(flows.length).toBe(1);
    await openLink("?code=code-1"); expect(inputs()).toBe(2);
  });
  it("an older recovery tab's local sign-out (cancel/success/dispose) does not destroy a newer pending verifier", async () => {
    localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(sessionBody(sid(90))));
    await request();
    await recoveryAuth().signOut({ scope: "local" });
    expect(localStorage.getItem(RECOVERY_STORAGE_KEY)).toBeNull();
    await openLink("?code=code-1"); expect(inputs()).toBe(2);
  });
  it("a rejected password update in another recovery tab does not destroy a newer pending verifier", async () => {
    localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(sessionBody(sid(91))));
    await request();
    vi.mocked(fetch).mockImplementationOnce(async () => json(422, { code: "weak_password", msg: "weak" }));
    await recoveryAuth().updateUser({ password: "short-but-mocked" });
    await openLink("?code=code-1"); expect(inputs()).toBe(2);
  });
  it("a successful newer request supersedes the older email: older link closes with a provider-rejected reference, newest opens", async () => {
    await request(); await request();
    await openLink("?code=code-1"); expect(inputs()).toBe(0); expect(text()).toContain("exchange_rejected_bad_code_verifier");
    await request(); // the failed exchange consumed the browser verifier; the newest email needs its own
    await openLink("?code=code-3"); expect(inputs()).toBe(2);
  });
  it("a new callback after a cancelled attempt opens (cancel tombstone is superseded only by a successful exchange)", async () => {
    await request(); await openLink("?code=code-1"); expect(inputs()).toBe(2);
    await act(async () => { (Array.from(document.querySelectorAll("button")).find(b => b.textContent?.startsWith("Cancel")) as HTMLButtonElement).click(); }); await flush(80);
    await openLink(""); expect(inputs()).toBe(0); expect(text()).toContain("Staging reference: blocked");
    await request(); await openLink("?code=code-2"); expect(inputs()).toBe(2);
  });
  it("a new callback after a failed attempt opens; the failed link stays closed on reload", async () => {
    await request(); await openLink("?code=code-9"); expect(inputs()).toBe(0); expect(text()).toContain("exchange_rejected_flow_state_not_found");
    await openLink(""); expect(inputs()).toBe(0);
    await request(); await openLink("?code=code-2"); expect(inputs()).toBe(2);
  });
});

describe("staging diagnostic references (fixed codes only; strict checks unchanged)", () => {
  it("missing browser verifier is distinguished and no token request is made", async () => {
    await openLink("?code=code-1"); expect(inputs()).toBe(0); expect(text()).toContain("verifier_missing"); expect(tokenCalls).toBe(0);
  });
  it("provider error redirect is distinguished by a whitelisted error code; unknown codes are not echoed", async () => {
    await request(); await openLink("?error=access_denied&error_code=otp_expired&error_description=secret-ish+text");
    expect(text()).toContain("link_error_otp_expired"); expect(text()).not.toContain("secret-ish");
    await request(); await openLink("?error=x&error_code=attacker_supplied_text");
    expect(text()).toContain("link_error_other"); expect(text()).not.toContain("attacker_supplied_text");
  });
  it("malformed callback is distinguished", async () => {
    await request(); await openLink("?code=a&code=b"); expect(text()).toContain("callback_malformed"); expect(tokenCalls).toBe(0);
  });
  it("blocked visit without a callback is distinguished", async () => {
    await openLink(""); expect(inputs()).toBe(0); expect(text()).toContain("no_recovery_session");
  });
  it("exchange that yields generic otp AMR stays closed as signed_recovery_missing", async () => {
    nextAmr = "otp"; await request(); await openLink("?code=code-1"); expect(inputs()).toBe(0); expect(text()).toContain("signed_recovery_missing");
  });
  it("references never contain codes, verifiers, tokens, emails or user identifiers", async () => {
    await request(); const verifier = localStorage.getItem(`${RECOVERY_STORAGE_KEY}-code-verifier`) ?? "";
    await openLink("?code=code-1");
    const t = text();
    for (const s of ["code-1", verifier.split("/")[0], UID, "example.invalid", "r-"]) expect(t).not.toContain(s);
  });
});
