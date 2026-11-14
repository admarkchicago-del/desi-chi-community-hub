import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { buildEvent, flushDiscoveryEvents, __test, type DiscoveryEventV1 } from "@/lib/discovery/measurement";
import { readFileSync } from "node:fs";

const ID = "11111111-1111-4111-8111-111111111111";
const SESSION = "22222222-2222-4222-8222-222222222222";
const base = { name: "card_impression" as const, module: "directory" as const, entityId: ID, surface: "home_highlight" as const, slot: 3 };

describe("H5 discovery event contract", () => {
  beforeEach(() => __test.reset());

  it("builds a v1 payload with only public, non-identifying fields", () => {
    const e = buildEvent({ ...base, query: "secret search" }, SESSION, 1000)!;
    expect(Object.keys(e).sort()).toEqual(["client_ts","entity_id","event_key","event_name","location_scope","module","query_len_bucket","query_present","ranking_policy_version","request_id","schema_version","session_id","slot","surface"]);
    expect(JSON.stringify(e)).not.toContain("secret");
    expect(e.query_len_bucket).toBe("long");
    expect(e.schema_version).toBe(1);
    for (const banned of ["user_id","owner_id","environment","is_sponsored","query","title","city","state","email","phone"]) expect(e).not.toHaveProperty(banned);
  });

  it("rejects invalid module, surface, entity id and slot", () => {
    expect(buildEvent({ ...base, module: "classified" as never }, SESSION)).toBeNull();
    expect(buildEvent({ ...base, surface: "footer" as never }, SESSION)).toBeNull();
    expect(buildEvent({ ...base, entityId: "biz-7" }, SESSION)).toBeNull();
    expect(buildEvent({ ...base, slot: 200 }, SESSION)).toBeNull();
    expect(buildEvent({ ...base, slot: -1 }, SESSION)).toBeNull();
  });

  it("gives every event a unique idempotency key", () => {
    expect(buildEvent(base, SESSION)!.event_key).not.toBe(buildEvent(base, SESSION)!.event_key);
  });

  it("an analytics outage is swallowed and never throws", async () => {
    __test.setSender(async () => { throw new Error("down"); });
    __test.enqueueRaw(buildEvent(base, SESSION) as DiscoveryEventV1);
    await expect(flushDiscoveryEvents()).resolves.toBeUndefined();
    expect(__test.queue()).toHaveLength(0);
  });

  it("the server kill switch stops further sending", async () => {
    __test.setSender(async () => ({ disabled: true }));
    __test.enqueueRaw(buildEvent(base, SESSION) as DiscoveryEventV1);
    await flushDiscoveryEvents();
    expect(__test.isDisabled()).toBe(true);
  });
});

describe("H5 server contract (migration SQL)", () => {
  const sql = readFileSync("drizzle/migrations/0009_discovery_measurement_v1.sql", "utf8");
  const table = sql.slice(sql.indexOf("CREATE TABLE public.discovery_events_v1"), sql.indexOf("GRANT ALL ON public.discovery_events_v1"));
  it("stores no PII-capable columns", () => {
    const cols = table.split("\n").slice(1).map((l) => l.trim().split(/\s+/)[0]);
    for (const col of ["email","phone","query","title","address","ip","city","state","message","metadata"]) expect(cols).not.toContain(col);
  });
  it("derives identity and environment on the server", () => {
    expect(sql).toContain("uid uuid := auth.uid()");
    expect(sql).toContain("cfg.environment");
    expect(sql).toMatch(/ON CONFLICT \(event_key\) DO NOTHING/);
  });
  it("grants no direct table access to browsers", () => {
    expect(sql).not.toMatch(/GRANT [^;]*ON public\.discovery_events_v1 TO (anon|authenticated)/);
  });
  it("owner leads RPC has no staff branch", () => {
    const owner = sql.slice(sql.indexOf("FUNCTION public.owner_weekly_leads_v1"), sql.indexOf("FUNCTION public.discovery_measurement_summary_v1"));
    expect(owner).not.toMatch(/has_role|is_measurement_staff|is_internal/);
  });
});


describe("H5.2 queued privacy and blocked delivery", () => {
  beforeEach(() => __test.reset());
  afterEach(() => { Object.defineProperty(navigator, "globalPrivacyControl", { value: false, configurable: true }); Object.defineProperty(navigator, "doNotTrack", { value: "0", configurable: true }); });
  it.each(["gpc", "dnt"])("%s drops already queued events without transport", async signal => {
    const send = vi.fn(async () => null); __test.setSender(send);
    __test.enqueueRaw(buildEvent(base, SESSION) as DiscoveryEventV1);
    Object.defineProperty(navigator, signal === "gpc" ? "globalPrivacyControl" : "doNotTrack", { value: signal === "gpc" ? true : "1", configurable: true });
    await flushDiscoveryEvents(); expect(send).not.toHaveBeenCalled(); expect(__test.queue()).toHaveLength(0);
  });
  it("blocked response clears every queued batch and stops repeated sending", async () => {
    const send = vi.fn(async (_events: DiscoveryEventV1[]) => ({ disabled: true })); __test.setSender(send);
    for (let i=0;i<60;i++) __test.enqueueRaw(buildEvent(base, SESSION) as DiscoveryEventV1);
    await flushDiscoveryEvents(); await flushDiscoveryEvents(); expect(send).toHaveBeenCalledTimes(1); expect(send.mock.calls[0][0]).toHaveLength(25); expect(__test.queue()).toHaveLength(0);
  });
});
