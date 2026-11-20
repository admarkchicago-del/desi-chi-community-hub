// @vitest-environment jsdom
// @vitest-environment-options {"url":"http://localhost:8080/reset-password"}
// MOCKED PROVIDER: these tests drive the real AuthProvider/ResetPassword against a synthetic auth client.
// They do not exercise hosted Auth, provider MFA or real recovery links.
import { act, cleanup as cleanupAll, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useState, type ReactNode } from "react";

const m = vi.hoisted(() => ({
  listeners: new Set<(event: string, session: unknown) => void>(),
  session: null as any,
  claims: null as any,
  getUserFails: false,
  summaryFails: false,
  signOutError: null as any,
  updateUser: null as null | (() => Promise<{ error: unknown }>),
  getUserCalls: [] as string[],
  claimsGate: null as null | Promise<void>,
  signOutGate: null as null | Promise<void>,
  updateCalls: 0,
  factors: [] as any[],
  verify: null as null | (() => Promise<{ error: unknown }>),
  verifyCalls: 0,
  signOutCalls: 0,
  exchange: null as null | ((code: string) => Promise<{ ok: boolean; sessionId: string | null }>),
  exchangeCalls: 0,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: {
    getSession: async () => ({ data: { session: m.session }, error: null }),
    getUser: async () => { m.getUserCalls.push(m.session?.user.id); return m.getUserFails || !m.session ? { data: { user: null }, error: new Error("x") } : { data: { user: m.session.user }, error: null }; },
    getClaims: async () => { if (m.claimsGate) await m.claimsGate; return m.claims ? { data: { claims: m.claims }, error: null } : { data: null, error: new Error("none") }; },
    onAuthStateChange: (cb: any) => { m.listeners.add(cb); return { data: { subscription: { unsubscribe: () => m.listeners.delete(cb) } } }; },
    signOut: async () => { if (m.signOutGate) await m.signOutGate; return { error: m.signOutError }; },
    updateUser: async () => { m.updateCalls++; return m.updateUser ? m.updateUser() : { error: null }; },
  },
  removeAllChannels: async () => {},
  from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role: "admin" }, error: null }) }) }) }) }),
} }));
// The page uses only the dedicated recovery client; a separate shared-client spy proves it is never touched.
vi.mock("@/lib/account/recoveryClient", () => ({
  RECOVERY_STORAGE_KEY: "dh-recovery-pkce-v1",
  exchangeRecoveryCode: (code: string) => { m.exchangeCalls++; return m.exchange ? m.exchange(code) : Promise.resolve({ ok: false, sessionId: null }); },
  storedRecoverySessionId: () => { try { return m.session ? JSON.parse(atob(m.session.access_token.split(".")[1])).session_id : null; } catch { return null; } },
  recoveryAuth: () => ({
    getUser: async () => (!m.session ? { data: { user: null }, error: new Error("x") } : { data: { user: { ...m.session.user, factors: m.factors } }, error: null }),
    getClaims: async () => { if (m.claimsGate) await m.claimsGate; return m.claims ? { data: { claims: m.claims }, error: null } : { data: null, error: new Error("none") }; },
    onAuthStateChange: (cb: any) => { m.listeners.add(cb); return { data: { subscription: { unsubscribe: () => m.listeners.delete(cb) } } }; },
    signOut: async () => { m.signOutCalls++; if (m.signOutGate) await m.signOutGate; return { error: m.signOutError }; },
    updateUser: async () => { m.updateCalls++; return m.updateUser ? m.updateUser() : { error: null }; },
    mfa: { challengeAndVerify: async () => { m.verifyCalls++; return m.verify ? m.verify() : { error: null }; } },
  }),
}));
vi.mock("@/lib/account/security", () => ({ securityRpc: async (name: string) => { if (name === "account_security_summary_v1" && m.summaryFails) throw new Error("suspended"); return {}; } }));

import { AuthProvider, useAuth, CLOSED_SESSION_KEY } from "@/hooks/useAuth";
import ResetPassword from "@/pages/ResetPassword";
import { RECOVERY_GATE_KEY, resetRecoveryCallbackForTests } from "@/lib/account/recoveryCallback";

const jwt = (sid: string) => `h.${btoa(JSON.stringify({ session_id: sid })).replace(/=+$/, "")}.s`;
const sid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const sess = (user: string, n: number) => ({ user: { id: user }, access_token: jwt(sid(n)) });
const emit = (event: string, s: unknown) => act(() => { [...m.listeners].forEach(cb => cb(event, s)); });
const flush = () => act(async () => { await new Promise(r => setTimeout(r, 5)); });
const now = () => Math.floor(Date.now() / 1000);

let auth: ReturnType<typeof useAuth>;
function Probe() { auth = useAuth(); const [draft, setDraft] = useState(""); return <input aria-label="draft" value={draft} onChange={e => setDraft(e.target.value)} />; }
function mount(child: ReactNode = <Probe />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter><AuthProvider>{child}</AuthProvider></MemoryRouter></QueryClientProvider>);
  return client;
}

beforeEach(() => {
  m.listeners.clear(); m.session = null; m.claims = null; m.getUserFails = false; m.summaryFails = false;
  m.signOutError = null; m.updateUser = null; m.getUserCalls = []; m.claimsGate = null; m.signOutGate = null; m.updateCalls = 0; m.factors = []; m.verify = null; m.verifyCalls = 0; sessionStorage.clear(); localStorage.clear();
  m.signOutCalls = 0; m.exchange = null; m.exchangeCalls = 0; resetRecoveryCallbackForTests(); window.history.replaceState(null, "", "/reset-password");
});

describe("AuthProvider lifecycle (mocked provider)", () => {
  it("failed sign-out stays signed out against same-session SIGNED_IN, refresh and reload", async () => {
    m.session = sess("u1", 1); mount(); await flush();
    expect(auth.user?.id).toBe("u1");
    m.signOutError = new Error("offline");
    await act(async () => { await expect(auth.signOut()).rejects.toThrow(/could not be confirmed/); });
    expect(auth.user).toBeNull();
    emit("SIGNED_IN", m.session); emit("TOKEN_REFRESHED", m.session); await flush();
    expect(auth.user).toBeNull(); expect(auth.loading).toBe(false);
    expect(sessionStorage.getItem(CLOSED_SESSION_KEY)).toBe(sid(1));
  });
  it("reload with a tab-closed persisted session does not resurrect it", async () => {
    sessionStorage.setItem(CLOSED_SESSION_KEY, sid(1)); m.session = sess("u1", 1); mount(); await flush();
    expect(auth.user).toBeNull(); expect(auth.loading).toBe(false); expect(m.getUserCalls).toHaveLength(0);
  });
  it("a genuinely new session after sign-out is verified and reopens", async () => {
    sessionStorage.setItem(CLOSED_SESSION_KEY, sid(1)); mount(); await flush();
    m.session = sess("u1", 2); emit("SIGNED_IN", m.session); await flush();
    expect(auth.user?.id).toBe("u1"); expect(sessionStorage.getItem(CLOSED_SESSION_KEY)).toBeNull();
  });
  it("same-account token refresh keeps drafts and privileges; another account purges and stays pending", async () => {
    m.session = sess("u1", 1); const client = mount(); await flush();
    fireEvent.change(screen.getByLabelText("draft"), { target: { value: "unsaved" } });
    client.setQueryData(["private"], 1);
    m.session = { ...sess("u1", 1), access_token: jwt(sid(1)) + "r" };
    emit("TOKEN_REFRESHED", m.session); expect(auth.isAdmin).toBe(true); await flush();
    expect((screen.getByLabelText("draft") as HTMLInputElement).value).toBe("unsaved");
    expect(client.getQueryData(["private"])).toBe(1);
    m.session = sess("u2", 3); emit("SIGNED_IN", m.session);
    expect(auth.user).toBeNull(); expect(auth.loading).toBe(true); expect(client.getQueryData(["private"])).toBeUndefined();
    expect((screen.getByLabelText("draft") as HTMLInputElement).value).toBe("");
    await flush(); expect(auth.user?.id).toBe("u2"); expect(auth.loading).toBe(false);
  });
  it("queued callbacks from an older event are discarded", async () => {
    mount(); await flush(); m.getUserCalls = [];
    m.session = sess("u1", 1); emit("SIGNED_IN", m.session);
    m.session = sess("u2", 2); emit("SIGNED_IN", m.session); await flush();
    expect(m.getUserCalls).toEqual(["u2"]); expect(auth.user?.id).toBe("u2");
  });
  it("same-account security denial clears identity and caches", async () => {
    m.session = sess("u1", 1); const client = mount(); await flush(); client.setQueryData(["private"], 1);
    m.summaryFails = true; emit("USER_UPDATED", m.session); await flush();
    expect(auth.user).toBeNull(); expect(auth.isAdmin).toBe(false); expect(client.getQueryData(["private"])).toBeUndefined();
  });
});

describe("ResetPassword lifecycle (mocked provider)", () => {
  // Provider semantics (PKCE recovery exchange): the signed session carries AMR "recovery".
  const recovery = (n: number, ts = now(), method = "recovery") => { m.session = sess("u1", n); m.claims = { sub: "u1", session_id: sid(n), amr: [{ method, timestamp: ts }] }; };
  const fill = () => { fireEvent.change(screen.getByLabelText("New password"), { target: { value: "longpassword" } }); fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "longpassword" } }); };
  it("a persisted fresh recovery session opens the form on reload/remount without the event", async () => {
    recovery(1); mount(<ResetPassword />); await flush();
    expect(screen.getByLabelText("New password")).toBeTruthy();
  });
  it.each([["expired", -601], ["future", 5]])("%s recovery claims never open the form", async (_l, delta) => {
    recovery(1, now() + delta); mount(<ResetPassword />); await flush();
    expect(screen.queryByLabelText("New password")).toBeNull();
  });
  it("a replacement session closes the pending form when rendered alone", async () => {
    recovery(1); render(<MemoryRouter><ResetPassword /></MemoryRouter>); await flush();
    recovery(2); emit("TOKEN_REFRESHED", m.session); await flush();
    expect(screen.queryByLabelText("New password")).toBeNull();
    expect(screen.getByText(/different session replaced/)).toBeTruthy();
  });
  it("inside the provider, a replacement session discards typed values and rebinds only to a fresh recovery", async () => {
    recovery(1); mount(<ResetPassword />); await flush(); fill();
    recovery(2); emit("SIGNED_IN", m.session); await flush();
    expect((screen.getByLabelText("New password") as HTMLInputElement).value).toBe("");
    m.claims = { sub: "u1", session_id: sid(3), amr: [{ method: "password", timestamp: now() }] }; m.session = sess("u1", 3);
    emit("SIGNED_IN", m.session); await flush();
    expect(screen.queryByLabelText("New password")).toBeNull();
  });
  it("USER_UPDATED during the change still reports a confirmed update and never re-enables", async () => {
    recovery(1); mount(<ResetPassword />); await flush(); fill();
    m.updateUser = async () => { emit("USER_UPDATED", m.session); return { error: null }; };
    await act(async () => { fireEvent.submit(screen.getByLabelText("New password").closest("form")!); });
    await flush();
    expect(screen.getByText(/Password updated/)).toBeTruthy(); expect(screen.queryByLabelText("New password")).toBeNull();
  });
  it("a change interrupted by a replacement session still reports its outcome", async () => {
    recovery(1); mount(<ResetPassword />); await flush(); fill();
    m.updateUser = async () => { recovery(2); emit("SIGNED_IN", m.session); return { error: new Error("x") }; };
    await act(async () => { fireEvent.submit(screen.getByLabelText("New password").closest("form")!); });
    await flush();
    expect(screen.getByText(/was sent and was not accepted\. \(from an earlier recovery form\)/)).toBeTruthy();
  });
  it("cancel reports an unconfirmed sign-out without claiming link revocation", async () => {
    recovery(1); mount(<ResetPassword />); await flush(); m.signOutError = new Error("offline");
    await act(async () => { fireEvent.click(screen.getByText("Cancel and return to sign in")); });
    expect(screen.getByText(/original link is not revoked/)).toBeTruthy();
  });
  const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(r => { resolve = r; }); return { promise, resolve }; };
  const submitForm = () => act(async () => { fireEvent.submit(screen.getByLabelText("New password").closest("form")!); });
  it("cancel while verification is pending (sign-out also pending) never dispatches the password write", async () => {
    recovery(1); render(<MemoryRouter><ResetPassword /></MemoryRouter>); await flush(); fill();
    const claims = deferred(); const out = deferred(); m.claimsGate = claims.promise; m.signOutGate = out.promise;
    await submitForm();
    await act(async () => { fireEvent.click(screen.getByText("Cancel and return to sign in")); });
    await act(async () => { claims.resolve(); }); await flush();
    expect(m.updateCalls).toBe(0);
    await act(async () => { out.resolve(); }); await flush();
    expect(m.updateCalls).toBe(0);
  });
  it("cancel during a dispatched write reports the provider outcome, not a rollback", async () => {
    recovery(1); render(<MemoryRouter><ResetPassword /></MemoryRouter>); await flush(); fill();
    const upd = deferred(); m.updateUser = async () => { await upd.promise; return { error: null }; };
    await submitForm(); await flush();
    expect(m.updateCalls).toBe(1);
    await act(async () => { fireEvent.click(screen.getByText("Cancel and return to sign in")); });
    expect(screen.getByText(/already sent and cannot be recalled/)).toBeTruthy();
    await act(async () => { upd.resolve(); }); await flush();
    expect(screen.getByText(/Cancelled after sending: Password updated/)).toBeTruthy();
    expect(screen.queryByText(/No password change was sent/)).toBeNull();
  });
  it("an actor/session change during verification denies the write without retry", async () => {
    recovery(1); render(<MemoryRouter><ResetPassword /></MemoryRouter>); await flush(); fill();
    const claims = deferred(); m.claimsGate = claims.promise;
    await submitForm();
    emit("SIGNED_IN", sess("u2", 2));
    await act(async () => { claims.resolve(); }); await flush();
    expect(m.updateCalls).toBe(0); expect(screen.queryByLabelText("New password")).toBeNull();
  });
  it("an unconfirmed provider result is reported once without automatic retry", async () => {
    recovery(1); render(<MemoryRouter><ResetPassword /></MemoryRouter>); await flush(); fill();
    m.updateUser = async () => { throw new Error("network"); };
    await submitForm(); await flush();
    expect(m.updateCalls).toBe(1); expect(screen.getByText(/No automatic retry/)).toBeTruthy();
  });
  it("a late outcome is never shown to a replacement account", async () => {
    recovery(1); mount(<ResetPassword />); await flush(); fill();
    m.updateUser = async () => { m.session = sess("u2", 2); m.claims = { sub: "u2", session_id: sid(2), amr: [{ method: "recovery", timestamp: now() }] }; emit("SIGNED_IN", m.session); return { error: null }; };
    await submitForm(); await flush();
    expect(screen.queryByText(/earlier recovery form/)).toBeNull();
  });
  it("a fresh generic OTP session never opens the form, even with a correctly forged marker and URL type", async () => {
    recovery(1, now(), "otp");
    sessionStorage.setItem("dh.recovery-intent.v1", JSON.stringify({ userId: "u1", sessionId: sid(1), observedAt: now() }));
    localStorage.setItem("recovery", "true");
    localStorage.setItem(RECOVERY_GATE_KEY, JSON.stringify({ v: 1, blockAll: false, deny: [] }));
    window.history.replaceState(null, "", "/reset-password?type=recovery#type=recovery");
    mount(<ResetPassword />); await flush();
    expect(screen.queryByLabelText("New password")).toBeNull();
    window.history.replaceState(null, "", "/reset-password");
  });
  it.each([["password"], ["magiclink"], ["totp"]])("a fresh %s session never opens the form", async (method) => {
    recovery(1, now(), method); mount(<ResetPassword />); await flush();
    expect(screen.queryByLabelText("New password")).toBeNull();
  });
  it("a failed, malformed or replayed code exchange closes the form and strips the code from the address", async () => {
    window.history.replaceState(null, "", "/reset-password?code=used-code");
    mount(<ResetPassword />); await flush();
    expect(screen.queryByLabelText("New password")).toBeNull();
    expect(screen.getByText(/invalid, expired or already used/)).toBeTruthy();
    expect(window.location.search).toBe("");
    await act(async () => { fireEvent.click(screen.getByText(/Cancel and return/)); }); await flush();
  });
  it("the normal shared session is never consulted by the recovery page", async () => {
    recovery(1); m.getUserCalls = []; render(<MemoryRouter><ResetPassword /></MemoryRouter>); await flush();
    expect(screen.getByLabelText("New password")).toBeTruthy(); expect(m.getUserCalls).toEqual([]);
  });
  it("an enrolled authenticator requires a user-entered code, and the verified session must keep the same binding", async () => {
    recovery(1); m.factors = [{ id: "f1", status: "verified", factor_type: "totp" }]; m.claims.aal = "aal1";
    render(<MemoryRouter><ResetPassword /></MemoryRouter>); await flush();
    expect(screen.queryByLabelText("New password")).toBeNull();
    m.verify = async () => ({ error: { code: "mfa_verification_failed" } });
    fireEvent.change(screen.getByLabelText("Authenticator code"), { target: { value: "123456" } });
    await act(async () => { fireEvent.submit(screen.getByLabelText("Authenticator code").closest("form")!); }); await flush();
    expect(screen.getByText(/not accepted/)).toBeTruthy(); expect(m.verifyCalls).toBe(1); expect(screen.queryByLabelText("New password")).toBeNull();
    m.verify = async () => { m.claims = { ...m.claims, aal: "aal2", amr: [{ method: "totp", timestamp: now() }, ...m.claims.amr] }; return { error: null }; };
    await act(async () => { fireEvent.submit(screen.getByLabelText("Authenticator code").closest("form")!); }); await flush();
    expect(m.verifyCalls).toBe(2); expect(screen.getByLabelText("New password")).toBeTruthy();
  });
  it("an authenticator verification that changes the session binding closes the form", async () => {
    recovery(1); m.factors = [{ id: "f1", status: "verified", factor_type: "totp" }];
    render(<MemoryRouter><ResetPassword /></MemoryRouter>); await flush();
    m.verify = async () => { m.claims = { sub: "u1", session_id: sid(5), aal: "aal2", amr: [{ method: "recovery", timestamp: now() }] }; return { error: null }; };
    fireEvent.change(screen.getByLabelText("Authenticator code"), { target: { value: "123456" } });
    await act(async () => { fireEvent.submit(screen.getByLabelText("Authenticator code").closest("form")!); }); await flush();
    expect(screen.queryByLabelText("New password")).toBeNull(); expect(screen.getByText(/session changed during verification/)).toBeTruthy();
  });
  it("reauthentication_needed is reported as a separate provider step, not an authenticator check", async () => {
    recovery(1); m.updateUser = async () => ({ error: { code: "reauthentication_needed" } }); mount(<ResetPassword />); await flush();
    fill(); await act(async () => { fireEvent.submit(screen.getByLabelText("New password").closest("form")!); }); await flush();
    expect(m.updateCalls).toBe(1); expect(screen.getByText(/separate reauthentication code/)).toBeTruthy();
    expect(screen.queryByText(/authenticator check/)).toBeNull();
  });
  it("provider MFA requirement is reported truthfully, once, and closes the form", async () => {
    recovery(1); m.updateUser = async () => ({ error: { code: "insufficient_aal" } }); mount(<ResetPassword />); await flush();
    fill(); await act(async () => { fireEvent.submit(screen.getByLabelText("New password").closest("form")!); }); await flush();
    expect(m.updateCalls).toBe(1); expect(screen.getByText(/requires an authenticator check/)).toBeTruthy();
    expect(screen.queryByLabelText("New password")).toBeNull();
  });
  it("success ends the recovery session and asks for a normal sign-in", async () => {
    recovery(1); render(<MemoryRouter><ResetPassword /></MemoryRouter>); await flush(); fill();
    await act(async () => { fireEvent.submit(screen.getByLabelText("New password").closest("form")!); }); await flush();
    expect(screen.getByText(/Sign in with your new password/)).toBeTruthy(); expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
  });
});

describe("ResetPassword callback gate (mocked provider; pre-existing cached recovery session where noted)", () => {
  const recovery = (n: number, ts = now()) => { m.session = sess("u1", n); m.claims = { sub: "u1", session_id: sid(n), amr: [{ method: "recovery", timestamp: ts }] }; };
  const deferredExchange = () => {
    let resolve!: (v: { ok: boolean; sessionId: string | null }) => void;
    const promise = new Promise<{ ok: boolean; sessionId: string | null }>(r => { resolve = r; });
    m.exchange = () => promise; return { resolve };
  };
  const inputs = () => document.querySelectorAll('input[type="password"]').length;
  const page = () => render(<MemoryRouter><ResetPassword /></MemoryRouter>);
  const reload = async () => { resetRecoveryCallbackForTests(); const r = page(); await flush(); return r; };

  it("control: a cached valid recovery session opens on reload without any callback", async () => {
    recovery(1); page(); await flush(); expect(inputs()).toBe(2);
  });
  it.each([
    ["explicit provider error", "?error=access_denied&error_code=otp_expired&error_description=expired"],
    ["fragment error", "#error=access_denied&error_description=expired"],
    ["empty code", "?code="],
    ["malformed code", "?code=a%20b"],
    ["duplicated code", "?code=a&code=b"],
    ["code with error", "?code=abc&error=server_error"],
    ["type only", "?type=recovery"],
  ])("%s never falls back to the cached recovery session, across remount and reload", async (_l, suffix) => {
    recovery(1); window.history.replaceState(null, "", `/reset-password${suffix}`);
    const r = page(); await flush();
    expect(inputs()).toBe(0); expect(m.exchangeCalls).toBe(0);
    expect(window.location.search + window.location.hash).toBe("");
    emit("INITIAL_SESSION", m.session); emit("SIGNED_IN", m.session); await flush();
    expect(inputs()).toBe(0);
    r.unmount(); const r2 = page(); await flush(); expect(inputs()).toBe(0);
    r2.unmount(); await reload(); expect(inputs()).toBe(0);
  });
  it("deferred rejected exchange: INITIAL_SESSION/SIGNED_IN with a cached session before the failure never open it", async () => {
    recovery(1); const ex = deferredExchange(); window.history.replaceState(null, "", "/reset-password?code=used-code");
    const r = page(); await flush();
    emit("INITIAL_SESSION", m.session); await flush(); emit("SIGNED_IN", m.session); emit("TOKEN_REFRESHED", m.session); await flush();
    expect(inputs()).toBe(0); expect(screen.getByText(/Checking your recovery link/)).toBeTruthy();
    await act(async () => { ex.resolve({ ok: false, sessionId: null }); }); await flush();
    expect(inputs()).toBe(0); expect(screen.getByText(/invalid, expired or already used/)).toBeTruthy();
    emit("SIGNED_IN", m.session); await flush(); expect(inputs()).toBe(0);
    r.unmount(); const r2 = page(); await flush(); expect(inputs()).toBe(0);
    r2.unmount(); await reload(); expect(inputs()).toBe(0);
  });
  it("valid deferred callback with NO cached session: INITIAL_SESSION then success opens the form; remount and reload keep it", async () => {
    const ex = deferredExchange(); window.history.replaceState(null, "", "/reset-password?code=fresh-code");
    const r = page(); await flush();
    emit("INITIAL_SESSION", null); await flush();
    expect(inputs()).toBe(0); expect(screen.queryByText(/Open a valid/)).toBeNull();
    recovery(2); emit("SIGNED_IN", m.session); await flush(); expect(inputs()).toBe(0);
    await act(async () => { ex.resolve({ ok: true, sessionId: sid(2) }); }); await flush();
    expect(inputs()).toBe(2);
    r.unmount(); const r2 = page(); await flush(); expect(inputs()).toBe(2);
    r2.unmount(); await reload(); expect(inputs()).toBe(2);
  });
  it("valid deferred callback over an older cached recovery session binds only to the exchanged session", async () => {
    recovery(1); const ex = deferredExchange(); window.history.replaceState(null, "", "/reset-password?code=fresh-code");
    const r = page(); await flush(); emit("INITIAL_SESSION", m.session); await flush(); expect(inputs()).toBe(0);
    // Exchange reports S2 but the stored session is still S1: never opens for S1.
    await act(async () => { ex.resolve({ ok: true, sessionId: sid(2) }); }); await flush();
    expect(inputs()).toBe(0); expect(screen.getByText(/different session replaced/)).toBeTruthy();
    r.unmount(); recovery(2); page(); await flush(); expect(inputs()).toBe(2);
    // The superseded cached session stays denied after reload even if it were restored.
    cleanupAll(); recovery(1); await reload(); expect(inputs()).toBe(0);
  });
  it("cancel before the exchange completes: late success is denied and disposed, never dispatches, and stays closed on reopen/reload", async () => {
    const ex = deferredExchange(); window.history.replaceState(null, "", "/reset-password?code=fresh-code");
    const r = page(); await flush();
    await act(async () => { fireEvent.click(screen.getByText("Cancel and return to sign in")); }); await flush();
    expect(m.signOutCalls).toBe(0);
    recovery(3); emit("SIGNED_IN", m.session);
    await act(async () => { ex.resolve({ ok: true, sessionId: sid(3) }); }); await flush();
    expect(m.signOutCalls).toBe(1); expect(m.updateCalls).toBe(0);
    r.unmount(); const r2 = page(); await flush(); expect(inputs()).toBe(0);
    r2.unmount(); await reload(); expect(inputs()).toBe(0); expect(m.updateCalls).toBe(0);
  });
  it("a late cancelled exchange never revokes a newer stored session", async () => {
    const ex = deferredExchange(); window.history.replaceState(null, "", "/reset-password?code=fresh-code");
    page(); await flush();
    await act(async () => { fireEvent.click(screen.getByText("Cancel and return to sign in")); }); await flush();
    recovery(4); // a different, newer session is stored by the time the late exchange resolves
    await act(async () => { ex.resolve({ ok: true, sessionId: sid(3) }); }); await flush();
    expect(m.signOutCalls).toBe(0);
  });
  it("cancel of an open form keeps it closed on reload even if the local sign-out fails", async () => {
    recovery(1); m.signOutError = new Error("offline"); const r = page(); await flush(); expect(inputs()).toBe(2);
    await act(async () => { fireEvent.click(screen.getByText("Cancel and return to sign in")); }); await flush();
    r.unmount(); await reload(); expect(inputs()).toBe(0);
  });
  it("a completed password change retires the session for the form on reload", async () => {
    recovery(1); m.signOutError = new Error("offline"); const r = page(); await flush();
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "longpassword" } }); fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "longpassword" } });
    await act(async () => { fireEvent.submit(screen.getByLabelText("New password").closest("form")!); }); await flush();
    expect(m.updateCalls).toBe(1);
    r.unmount(); await reload(); expect(inputs()).toBe(0); expect(m.updateCalls).toBe(1);
  });
  it("a malformed persisted gate value only denies", async () => {
    recovery(1); localStorage.setItem(RECOVERY_GATE_KEY, "{not json"); page(); await flush(); expect(inputs()).toBe(0);
  });
});
