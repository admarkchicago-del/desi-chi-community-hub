// Real SDK, mocked transport: recovery-client local sign-out must not touch the normal client.
import { describe, it, expect, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";

const URL_ = "https://staging.invalid";
const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const jwt = (sub: string, sid: string) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, session_id: sid, exp: Math.floor(Date.now() / 1000) + 3600, aal: "aal2" })}.sig`;
const session = (sid: string) => ({ access_token: jwt("u1", sid), refresh_token: "r-" + sid, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: "u1", aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "" } });

describe("recovery client isolation", () => {
  it("local recovery sign-out sends only local scope and leaves the normal session and events intact", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => { calls.push(String(input)); return new Response(null, { status: 204 }); }));
    localStorage.setItem("main-key", JSON.stringify(session("normal")));
    localStorage.setItem("rec-key", JSON.stringify(session("recovery")));
    const opts = (k: string) => ({ auth: { storageKey: k, storage: localStorage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false } });
    const main = createClient(URL_, "pk", opts("main-key"));
    const rec = createClient(URL_, "pk", { auth: { ...opts("rec-key").auth, flowType: "pkce" as const } });
    const mainEvents: string[] = [];
    main.auth.onAuthStateChange((e) => { mainEvents.push(e); });
    await main.auth.getSession();
    const r = await rec.auth.signOut({ scope: "local" });
    expect(r.error).toBeNull();
    expect(calls.every((c) => c.includes("/logout?scope=local"))).toBe(true);
    expect(localStorage.getItem("rec-key")).toBeNull();
    expect(JSON.parse(localStorage.getItem("main-key")!).refresh_token).toBe("r-normal");
    expect((await main.auth.getSession()).data.session?.refresh_token).toBe("r-normal");
    expect(mainEvents).not.toContain("SIGNED_OUT");
    vi.unstubAllGlobals();
  });
});
