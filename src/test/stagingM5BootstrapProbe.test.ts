import { describe, expect, it, vi } from "vitest";
import { BOOTSTRAP_ATTEMPT_KEY, bootstrapAttemptAvailable, runBootstrapOnce, validPersonalBootstrap, type AttemptLock } from "@/lib/staging/m5BootstrapProbe";
import { M5_PREVIEW_ORIGIN } from "@/lib/staging/m5ReadProbe";
import { PROBE_USER_ID, type ProbeClient } from "@/lib/staging/assuranceProbe";
vi.mock("@/lib/staging/environment", () => ({ isStagingCopy: () => true, configuredBackendError: () => null }));
const payload = { professional_enabled: false, user: { display_name: "private-marker", has_profile: true }, workspaces: [{ kind: "personal" }], actors: [{ kind: "profile", actor_id: "00000000-0000-4000-8000-000000000001" }], assignments: [] };
function setup() {
  const values = new Map<string, string>();
  const store = { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); } };
  let queue = Promise.resolve();
  const lock: AttemptLock = { request: async <T,>(_key: string, fn: () => Promise<T>) => { const prev = queue; let release = () => {}; queue = new Promise<void>(r => { release = r; }); await prev; try { return await fn(); } finally { release(); } } };
  const getUser = vi.fn(async () => ({ data: { user: { id: PROBE_USER_ID } } }));
  const rpc = vi.fn(async () => ({ data: payload, error: null }));
  return { store, lock, getUser, rpc, client: { auth: { getUser }, rpc } as ProbeClient };
}
describe("authorized one-shot bootstrap (mocks only)", () => {
  it("dispatches exactly one argument-free bootstrap and sanitizes output", async () => {
    const s = setup(); const result = await runBootstrapOnce(s.client, s.store, s.lock, M5_PREVIEW_ORIGIN);
    expect(s.rpc.mock.calls).toEqual([["identity_bootstrap_v1"]]);
    expect(result.status).toBe("PASS"); expect(result.label).toContain("indeterminate");
    expect(JSON.stringify(result)).not.toContain("private-marker"); expect(JSON.stringify(result)).not.toContain(PROBE_USER_ID);
    expect(s.store.getItem(BOOTSTRAP_ATTEMPT_KEY)).toBe("reserved");
  });
  it("blocks duplicate simultaneous clicks and later reload attempts", async () => {
    const s = setup();
    const result = await Promise.all([runBootstrapOnce(s.client,s.store,s.lock,M5_PREVIEW_ORIGIN),runBootstrapOnce(s.client,s.store,s.lock,M5_PREVIEW_ORIGIN)]);
    expect(result.map(r => r.status)).toEqual(["PASS","BLOCKED"]);
    expect(await runBootstrapOnce(s.client,s.store,s.lock,M5_PREVIEW_ORIGIN)).toHaveProperty("status","BLOCKED");
    expect(s.rpc).toHaveBeenCalledTimes(1);
  });
  it.each(["http://localhost:8080","https://example.test"])("blocks origin %s before any auth", async origin => {
    const s=setup(); expect(await runBootstrapOnce(s.client,s.store,s.lock,origin)).toHaveProperty("status","BLOCKED"); expect(s.getUser).not.toHaveBeenCalled(); expect(s.rpc).not.toHaveBeenCalled();
  });
  it("requires cross-tab lock support", async () => {
    const s=setup(); expect(await runBootstrapOnce(s.client,s.store,undefined,M5_PREVIEW_ORIGIN)).toHaveProperty("status","BLOCKED"); expect(s.rpc).not.toHaveBeenCalled();
  });
  it("cannot dispatch if storage fails", async () => {
    const s=setup(); const store={getItem:()=>null,setItem:()=>{throw Error("storage");}};
    await runBootstrapOnce(s.client,store,s.lock,M5_PREVIEW_ORIGIN); expect(s.rpc).not.toHaveBeenCalled();
    expect(bootstrapAttemptAvailable({getItem:()=>{throw Error();},setItem:()=>{}})).toBe(false);
  });
  it("another account consumes attempt but cannot dispatch", async () => {
    const s=setup(); s.getUser.mockResolvedValue({data:{user:{id:"other"}}});
    expect(await runBootstrapOnce(s.client,s.store,s.lock,M5_PREVIEW_ORIGIN)).toHaveProperty("status","BLOCKED"); expect(s.rpc).not.toHaveBeenCalled(); expect(bootstrapAttemptAvailable(s.store)).toBe(false);
  });
  it("unmount during deferred identity check prevents dispatch", async () => {
    const s=setup(); let mounted=true; let resolve: ((v: Awaited<ReturnType<typeof s.getUser>>) => void) | undefined;
    s.getUser.mockImplementation(()=>new Promise(r=>{resolve=r;}));
    const running=runBootstrapOnce(s.client,s.store,s.lock,M5_PREVIEW_ORIGIN,()=>mounted);
    await vi.waitFor(()=>expect(resolve).toBeDefined()); mounted=false; resolve?.({data:{user:{id:PROBE_USER_ID}}});
    expect(await running).toHaveProperty("status","BLOCKED"); expect(s.rpc).not.toHaveBeenCalled();
  });
  it("unknown network outcome stays closed with no retry", async () => {
    const s=setup(); s.rpc.mockRejectedValue(Error("private-network-marker"));
    const r=await runBootstrapOnce(s.client,s.store,s.lock,M5_PREVIEW_ORIGIN); expect(r.status).toBe("INDETERMINATE"); expect(JSON.stringify(r)).not.toContain("private-network-marker");
    await runBootstrapOnce(s.client,s.store,s.lock,M5_PREVIEW_ORIGIN); expect(s.rpc).toHaveBeenCalledTimes(1);
  });
  it("identity replacement after dispatch cannot report verified success", async () => {
    const s=setup(); s.getUser.mockResolvedValueOnce({data:{user:{id:PROBE_USER_ID}}}).mockResolvedValue({data:{user:{id:"other"}}});
    expect(await runBootstrapOnce(s.client,s.store,s.lock,M5_PREVIEW_ORIGIN)).toHaveProperty("status","INDETERMINATE"); expect(s.rpc).toHaveBeenCalledTimes(1);
  });
  it.each([null,{...payload,professional_enabled:true},{...payload,actors:[]},{...payload,workspaces:[{kind:"organizer"}]},{...payload,assignments:[{}]},{...payload,user:{has_profile:false}}])("rejects wrong bootstrap contract %j", data => {
    expect(validPersonalBootstrap(data)).toBe(false);
  });
});