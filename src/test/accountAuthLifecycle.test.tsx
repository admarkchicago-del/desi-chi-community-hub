// @vitest-environment jsdom
// @vitest-environment-options {"url":"http://localhost:8080/reset-password"}
// MOCKED PROVIDER: these tests drive the real AuthProvider/ResetPassword against a synthetic auth client.
// They do not exercise hosted Auth, provider MFA or real recovery links.
import { act, render, screen, waitFor, fireEvent } from "@testing-library/react";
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
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: {
    getSession: async () => ({ data: { session: m.session }, error: null }),
    getUser: async () => { m.getUserCalls.push(m.session?.user.id); return m.getUserFails || !m.session ? { data: { user: null }, error: new Error("x") } : { data: { user: m.session.user }, error: null }; },
    getClaims: async () => m.claims ? { data: { claims: m.claims }, error: null } : { data: null, error: new Error("none") },
    onAuthStateChange: (cb: any) => { m.listeners.add(cb); return { data: { subscription: { unsubscribe: () => m.listeners.delete(cb) } } }; },
    signOut: async () => ({ error: m.signOutError }),
    updateUser: async () => m.updateUser ? m.updateUser() : { error: null },
  },
  removeAllChannels: async () => {},
  from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role: "admin" }, error: null }) }) }) }) }),
} }));
vi.mock("@/lib/account/security", () => ({ securityRpc: async (name: string) => { if (name === "account_security_summary_v1" && m.summaryFails) throw new Error("suspended"); return {}; } }));

import { AuthProvider, useAuth, CLOSED_SESSION_KEY } from "@/hooks/useAuth";
import ResetPassword from "@/pages/ResetPassword";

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
  m.signOutError = null; m.updateUser = null; m.getUserCalls = []; sessionStorage.clear();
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
  const recovery = (n: number, ts = now()) => { m.session = sess("u1", n); m.claims = { sub: "u1", session_id: sid(n), amr: [{ method: "recovery", timestamp: ts }] }; };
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
    expect(screen.getByText(/earlier password change was not confirmed/)).toBeTruthy();
  });
  it("cancel reports an unconfirmed sign-out without claiming link revocation", async () => {
    recovery(1); mount(<ResetPassword />); await flush(); m.signOutError = new Error("offline");
    await act(async () => { fireEvent.click(screen.getByText("Cancel and return to sign in")); });
    expect(screen.getByText(/original link is not revoked/)).toBeTruthy();
  });
});
