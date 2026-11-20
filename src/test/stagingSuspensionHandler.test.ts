import { describe, it, expect, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { createBanHandler, DISPOSABLE_UID, PREVIEW_ORIGIN, BACKEND_ORIGIN, BACKEND_REF, type BanDependencies } from "../../supabase/functions/staging-disposable-ban/handler";

const user = (banned_until: string | null = null) => ({ data: { user: { id: DISPOSABLE_UID, banned_until } }, error: null });
const setup = (overrides: Partial<BanDependencies> = {}) => {
  const deps = { backendUrl: BACKEND_ORIGIN, backendRef: BACKEND_REF, configured: true,
    verify: vi.fn(async () => user()), read: vi.fn(async () => user()), update: vi.fn(async () => user()),
    now: () => Date.parse("2026-11-20T23:50:00Z"), ...overrides };
  return { deps, handle: createBanHandler(deps, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" }) };
};
const request = (method = "POST", origin = PREVIEW_ORIGIN, body?: string, query = "") => new Request(`https://example.invalid/functions/v1/staging-disposable-ban${query}`, { method, headers: { Origin: origin, Authorization: "Bearer mock-token" }, ...(body === undefined ? {} : { body }) });

describe("temporary fixed-self staging suspension handler (mock only)", () => {
  it("rejects every other origin before identity or mutation", async () => {
    const { deps, handle } = setup();
    for (const origin of ["null", "http://localhost:8080", `${PREVIEW_ORIGIN}.evil`, "https://desi-chi-community-hub.lovable.app"]) {
      const r = await handle(request("POST", origin)); expect(r.status).toBe(403); expect(r.headers.get("access-control-allow-origin")).toBe(PREVIEW_ORIGIN);
    }
    expect(deps.verify).not.toHaveBeenCalled(); expect(deps.update).not.toHaveBeenCalled();
  });
  it("supports exact-origin preflight without auth or writes", async () => {
    const { deps, handle } = setup(); const r = await handle(request("OPTIONS"));
    expect(r.status).toBe(204); expect(r.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS"); expect(deps.verify).not.toHaveBeenCalled();
  });
  it("rejects all non-POST mutation methods", async () => {
    const { deps, handle } = setup(); for (const method of ["GET", "PUT", "PATCH", "DELETE", "HEAD"]) expect((await handle(request(method))).status).toBe(405);
    expect(deps.update).not.toHaveBeenCalled();
  });
  it("fails closed on backend/ref or missing configuration", async () => {
    for (const override of [{ backendUrl: "https://wrong.invalid" }, { backendRef: "wrong" }, { backendUrl: undefined }, { configured: false }]) {
      const { deps, handle } = setup(override); expect((await handle(request())).status).toBe(503); expect(deps.verify).not.toHaveBeenCalled();
    }
  });
  it("rejects all body and query input, even an empty object", async () => {
    const { deps, handle } = setup();
    for (const body of ["{}", '{"user_id":"other"}', '{"ban_duration":"none"}', '{"action":"ban"}']) expect((await handle(request("POST", PREVIEW_ORIGIN, body))).status).toBe(400);
    expect((await handle(request("POST", PREVIEW_ORIGIN, undefined, "?duration=5"))).status).toBe(400); expect(deps.verify).not.toHaveBeenCalled();
  });
  it("requires a bearer and rejects invalid provider verification", async () => {
    const { handle, deps } = setup({ verify: vi.fn(async () => ({ data: { user: null }, error: true })) });
    expect((await handle(new Request("https://example.invalid", { method: "POST", headers: { Origin: PREVIEW_ORIGIN } }))).status).toBe(401);
    expect((await handle(request())).status).toBe(403); expect(deps.update).not.toHaveBeenCalled();
  });
  it("accepts transport zero-byte stream without treating it as caller body input", async () => {
    const { deps, handle } = setup();
    const r = await handle(new Request("https://example.invalid", { method: "POST", headers: { Origin: PREVIEW_ORIGIN }, body: new ReadableStream({ start(controller) { controller.close(); } }), duplex: "half" } as RequestInit));
    expect(r.status).toBe(401); expect(deps.update).not.toHaveBeenCalled();
  });
  it("rejects other users including staff; no role bypass exists", async () => {
    const { deps, handle } = setup({ verify: vi.fn(async () => ({ data: { user: { id: "other" } }, error: null })) });
    expect((await handle(request())).status).toBe(403); expect(deps.read).not.toHaveBeenCalled(); expect(deps.update).not.toHaveBeenCalled();
  });
  it("refuses active and malformed bans without overwriting them", async () => {
    for (const until of ["2026-11-20T23:51:00Z", "malformed"]) {
      const { deps, handle } = setup({ read: vi.fn(async () => user(until)) }); expect((await handle(request())).status).toBe(409); expect(deps.update).not.toHaveBeenCalled();
    }
  });
  it("refuses failed reads and mismatched returned identity", async () => {
    for (const result of [{ data: { user: null }, error: true }, { data: { user: { id: "other" } }, error: null }]) {
      const { deps, handle } = setup({ read: vi.fn(async () => result) }); expect((await handle(request())).status).toBe(503); expect(deps.update).not.toHaveBeenCalled();
    }
  });
  it("writes only fixed same-user 5m after null or expired ban, returns no metadata", async () => {
    for (const until of [null, "2026-11-20T23:49:59Z"]) {
      const { deps, handle } = setup({ read: vi.fn(async () => user(until)) }); const r = await handle(request());
      expect(deps.verify).toHaveBeenCalledWith("mock-token"); expect(deps.read).toHaveBeenCalledWith(DISPOSABLE_UID);
      expect(deps.update).toHaveBeenCalledExactlyOnceWith(DISPOSABLE_UID, { ban_duration: "5m" });
      expect(await r.json()).toEqual({ ok: true, duration_seconds: 300 }); expect(r.headers.get("cache-control")).toBe("no-store");
    }
  });
  it("does not expose provider errors or retry failed mutations", async () => {
    const { deps, handle } = setup({ update: vi.fn(async () => { throw Error("private-provider-detail"); }) });
    const r = await handle(request()); expect(r.status).toBe(503); expect(await r.json()).toEqual({ ok: false }); expect(deps.update).toHaveBeenCalledTimes(1);
  });
  it("real SDK mock HTTP confirms server getUser, admin read and exact PUT ban body", async () => {
    const calls: { method: string; path: string; body: unknown }[] = [];
    const fetcher: typeof fetch = async (input, init) => {
      const path = new URL(String(input)).pathname;
      calls.push({ method: init?.method ?? "GET", path, body: init?.body ? JSON.parse(String(init.body)) : null });
      return new Response(JSON.stringify({ id: DISPOSABLE_UID, banned_until: null }), { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const sdk = createClient(BACKEND_ORIGIN, "mock-service-key", { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: fetcher } });
    const { handle } = setup({ verify: token => sdk.auth.getUser(token), read: uid => sdk.auth.admin.getUserById(uid), update: (uid, args) => sdk.auth.admin.updateUserById(uid, args) });
    expect((await handle(request())).status).toBe(200);
    expect(calls).toEqual([{ method: "GET", path: "/auth/v1/user", body: null }, { method: "GET", path: `/auth/v1/admin/users/${DISPOSABLE_UID}`, body: null }, { method: "PUT", path: `/auth/v1/admin/users/${DISPOSABLE_UID}`, body: { ban_duration: "5m" } }]);
  });
});