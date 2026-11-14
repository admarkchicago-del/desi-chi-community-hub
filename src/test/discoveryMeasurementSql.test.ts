import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, it, expect } from "vitest";

const db = new PGlite();
const staff = "10000000-0000-0000-0000-0000000000aa", member = "10000000-0000-0000-0000-0000000000bb", owner = "10000000-0000-0000-0000-0000000000cc";
const biz = "20000000-0000-0000-0000-000000000001", draft = "20000000-0000-0000-0000-000000000002";
const sess = "30000000-0000-4000-8000-000000000001";
let n = 0;
const key = () => `40000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const ev = (o: Record<string, unknown> = {}) => ({ schema_version: 1, event_key: key(), event_name: "card_impression", module: "directory", entity_id: biz, surface: "home_highlight", slot: 0, session_id: sess, ...o });
const track = async (events: unknown[]) => (await db.query<{ r: { accepted: number; rejected: number; disabled: boolean } }>("select discovery_track_v1($1::jsonb) r", [JSON.stringify(events)])).rows[0].r;
const count = async (where = "true") => (await db.query<{ n: number }>(`select count(*)::int n from discovery_events_v1 where ${where}`)).rows[0].n;

beforeAll(async () => {
  await db.exec(readFileSync("src/test/fixtures/discoveryCanonical.sql", "utf8"));
  await db.exec(readFileSync("src/test/fixtures/savesCanonical.sql", "utf8"));
  await db.exec(readFileSync("src/test/fixtures/h5Canonical.sql", "utf8"));
  await db.exec(readFileSync("src/test/fixtures/mediaCanonical.sql", "utf8"));
  const journal = JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8"));
  for (const e of journal.entries) await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`, "utf8"));
  // Re-running the H5 migrations' idempotent parts must be safe.
  await db.exec(readFileSync("drizzle/migrations/0012_discovery_measurement_v1_corrections.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0013_discovery_measurement_h5_1_hardening.sql", "utf8"));
  await db.exec(`insert into businesses(id,owner_id,name,slug,status) values('${biz}','${owner}','Public','public','published'),('${draft}','${owner}','Draft','draft','draft');
    insert into user_roles(user_id,role) values('${staff}','admin'); set test.uid='';`);
}, 60_000);
afterAll(() => db.close());

it("ingestion is disabled by default and returns an honest disabled response", async () => {
  expect((await db.query("select ingest_enabled from analytics_settings")).rows).toEqual([{ ingest_enabled: false }]);
  expect(await track([ev()])).toEqual({ accepted: 0, rejected: 0, duplicates: 0, disabled: true });
  expect(await count()).toBe(0);
});

it("browsers have no direct table or settings access", async () => {
  await db.exec("set role anon");
  await expect(db.query("select * from discovery_events_v1")).rejects.toThrow();
  await expect(db.query("select * from analytics_settings")).rejects.toThrow();
  await db.exec("reset role; set role authenticated");
  await expect(db.query("select * from discovery_events_v1")).rejects.toThrow();
  await expect(db.exec(`insert into discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,session_id,environment,traffic_class) values('${key()}','card_open','directory','${biz}','home_rail',0,'${sess}','production','public')`)).rejects.toThrow();
  await db.exec("reset role");
});

it("when enabled: valid accepted, duplicates no-op, spoofed fields ignored", async () => {
  await db.exec("update analytics_settings set ingest_enabled=true");
  const e = ev({ user_id: staff, environment: "preview", is_sponsored: true, traffic_class: "bot", query: "secret", title: "x", owner_id: owner });
  expect(await track([e, e])).toEqual({ accepted: 1, rejected: 0, duplicates: 1, disabled: false });
  expect(await track([e])).toEqual({ accepted: 0, rejected: 0, duplicates: 1, disabled: false });
  expect(await count()).toBe(1);
  const row = (await db.query<Record<string, unknown>>("select user_id,environment,is_sponsored,traffic_class from discovery_events_v1")).rows[0];
  expect(row).toEqual({ user_id: null, environment: "production", is_sponsored: false, traffic_class: "public" });
});

it("partial batch: invalid module/surface/slot/entity/query bucket rejected without failing neighbours", async () => {
  const before = await count();
  const r = await track([ev(), ev({ module: "classifieds" }), ev({ surface: "search_suggest" }), ev({ slot: 200 }), ev({ entity_id: "nope" }), ev({ entity_id: draft }), ev({ query_present: true, query_len_bucket: "none" }), ev({ schema_version: 2 })]);
  expect(r).toEqual({ accepted: 1, rejected: 7, duplicates: 0, disabled: false });
  expect(await count()).toBe(before + 1);
});

it("all eight modules reject entities that are not currently public", async () => {
  const missing = "99999999-0000-4000-8000-000000000000";
  const r = await track(["directory", "marketplace", "news", "reels", "tv", "events", "jobs", "deals"].map((m) => ev({ module: m, entity_id: missing })));
  expect(r).toEqual({ accepted: 0, rejected: 8, duplicates: 0, disabled: false });
});

it("oversize batch rejected; signed-in identity comes from auth", async () => {
  expect((await track(Array.from({ length: 201 }, () => ev()))).accepted).toBe(0);
  await db.exec(`set test.uid='${staff}'`);
  await track([ev({ event_name: "card_open" })]);
  expect(await count(`user_id='${staff}' and traffic_class='internal'`)).toBe(1);
  await db.exec("set test.uid=''");
});

it("H5.1: save outcomes cannot be submitted by anon or authenticated callers and write nothing", async () => {
  const before = await count();
  expect(await track([ev({ event_name: "save_set" }), ev({ event_name: "save_unset" })])).toEqual({ accepted: 0, rejected: 2, duplicates: 0, disabled: false });
  await db.exec(`set test.uid='${member}'`);
  expect(await track([ev({ event_name: "save_set" }), ev({ event_name: "save_unset", entity_id: draft })])).toEqual({ accepted: 0, rejected: 2, duplicates: 0, disabled: false });
  await db.exec("set test.uid=''");
  expect(await count()).toBe(before);
  expect(await count("event_name in ('save_set','save_unset')")).toBe(0);
  await expect(db.exec(`insert into discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,session_id,environment,traffic_class) values('${key()}','save_set','directory','${biz}','home_rail',0,'${sess}','production','public')`)).rejects.toThrow();
});

it("H5.1: every module accepts a currently public entity through saved_public_eligible_v1", async () => {
  const id = (i: number) => `80000000-0000-4000-8000-00000000000${i}`;
  const emp = "80000000-0000-4000-8000-0000000000e1";
  await db.exec(`insert into news_articles(id,title,status,editorial_state,published_at) values('${id(1)}','N','published','published',now()-interval '1 hour');
    insert into videos_public_v(id,title,slug) values('${id(2)}','TV','tv-h51');
    insert into events(id,title,status,moderation_status,is_test,starts_at) values('${id(3)}','E','published','approved',false,now()+interval '1 day');
    insert into employers(id,owner_id,is_test) values('${emp}','${owner}',false);
    insert into jobs(id,slug,employer_id,status,is_test) values('${id(4)}','h51','${emp}','approved',false);
    insert into reels(id,title,status) values('${id(5)}','R','approved');
    insert into deals_public_v(id,title) values('${id(6)}','D');
    insert into classifieds_listings(id,title,status,is_test) values('${id(7)}','M','active',false);`);
  const mods: Array<[string, string]> = [["directory", biz], ["news", id(1)], ["tv", id(2)], ["events", id(3)], ["jobs", id(4)], ["reels", id(5)], ["deals", id(6)]];
  expect(await track(mods.map(([m, e]) => ev({ module: m, entity_id: e })))).toEqual({ accepted: 7, rejected: 0, duplicates: 0, disabled: false });
  // Marketplace stays closed until its canonical launch gate opens; then the same listing is accepted.
  expect((await track([ev({ module: "marketplace", entity_id: id(7) })])).rejected).toBe(1);
  await db.exec("create or replace function marketplace_public_enabled() returns boolean language sql as 'select true'");
  expect((await track([ev({ module: "marketplace", entity_id: id(7) })])).accepted).toBe(1);
  await db.exec("create or replace function marketplace_public_enabled() returns boolean language sql as 'select false'");
  for (const [m, e] of [...mods, ["marketplace", id(7)]]) expect(await count(`module='${m}' and entity_id='${e}'`)).toBeGreaterThanOrEqual(1);
});

it("H5.1: toggle not executable by browser roles; H5 SECURITY DEFINER functions pin search_path", async () => {
  for (const role of ["anon", "authenticated"]) {
    const r = (await db.query<{ ok: boolean }>(`select has_function_privilege('${role}','public.analytics_set_ingest_v1(boolean)','EXECUTE') ok`)).rows[0];
    expect(r.ok).toBe(false);
  }
  await db.exec("set role authenticated");
  await expect(db.query("select analytics_set_ingest_v1(true)")).rejects.toThrow();
  await db.exec("reset role");
  expect((await db.query<{ ok: boolean }>("select has_function_privilege('authenticated','public.analytics_settings_get_v1()','EXECUTE') ok")).rows[0].ok).toBe(true);
  const fns = ["analytics_is_internal_v1", "analytics_is_measurement_staff_v1", "discovery_track_v1", "discovery_weekly_leads_v1", "owner_weekly_leads_v1", "discovery_measurement_summary_v1", "analytics_settings_get_v1", "analytics_set_ingest_v1", "discovery_events_retention_v1"];
  const rows = (await db.query<{ proname: string; cfg: string[] | null; secdef: boolean }>(`select proname, proconfig cfg, prosecdef secdef from pg_proc where pronamespace='public'::regnamespace and proname = any($1)`, [fns])).rows;
  expect(rows.map((r) => r.proname).sort()).toEqual([...fns].sort());
  for (const r of rows) { expect(r.secdef).toBe(true); expect(r.cfg).toContain("search_path=public, pg_temp"); }
});

it("weekly qualified leads: staff only, authoritative tables, test supply excluded, no identities", async () => {
  const emp = "50000000-0000-0000-0000-000000000001", testEmp = "50000000-0000-0000-0000-000000000002";
  const job = "60000000-0000-0000-0000-000000000001", testJob = "60000000-0000-0000-0000-000000000002";
  const listing = "70000000-0000-0000-0000-000000000001", testListing = "70000000-0000-0000-0000-000000000002";
  await db.exec(`insert into leads(business_id,email) values('${biz}','a@x.com'),('${biz}','b@x.com');
    insert into employers(id,owner_id,is_test) values('${emp}','${owner}',false),('${testEmp}','${owner}',true);
    insert into jobs(id,slug,employer_id,is_test) values('${job}','j1','${emp}',false),('${testJob}','j2','${testEmp}',false);
    insert into job_applications(job_id,applicant_email) values('${job}','c@x.com'),('${testJob}','d@x.com');
    insert into classifieds_listings(id,is_test) values('${listing}',false),('${testListing}',true);
    insert into marketplace_inquiries(listing_id,seller_user_id,buyer_email) values('${listing}','${owner}','e@x.com'),('${testListing}','${owner}','f@x.com');
    insert into directory_events(event_type,environment,business_id) values('phone_clicked','production','${biz}'),('website_clicked','preview','${biz}');`);
  await db.exec(`set test.uid='${member}'`);
  await expect(db.query("select * from discovery_weekly_leads_v1(8)")).rejects.toThrow();
  await db.exec(`set test.uid='${staff}'`);
  const rows = (await db.query<{ module: string; qualified_leads: number; contact_intent: number }>("select module, sum(qualified_leads)::int qualified_leads, sum(contact_intent)::int contact_intent from discovery_weekly_leads_v1(8) group by module order by module")).rows;
  expect(rows).toEqual([{ module: "directory", qualified_leads: 2, contact_intent: 1 }, { module: "jobs", qualified_leads: 1, contact_intent: 0 }, { module: "marketplace", qualified_leads: 1, contact_intent: 0 }]);
  const cols = (await db.query<{ k: string }>("select jsonb_object_keys(to_jsonb(r)) k from discovery_weekly_leads_v1(8) r limit 6")).rows.map((r) => r.k);
  expect(cols.join(",")).not.toMatch(/email|name|phone|message|user/);
  await db.exec("set test.uid=''");
});

it("kill switch off again stops ingestion; 180-day retention deletes only old rows", async () => {
  await db.exec(`update discovery_events_v1 set received_at=now()-interval '181 days' where event_name='card_open'`);
  const before = await count();
  expect((await db.query<{ n: number }>("select discovery_events_retention_v1() n")).rows[0].n).toBe(1);
  expect(await count()).toBe(before - 1);
  expect((await db.query("select retention_days from analytics_settings")).rows).toEqual([{ retention_days: 180 }]);
  await db.exec("update analytics_settings set ingest_enabled=false");
  expect((await track([ev()])).disabled).toBe(true);
});

it("schema has no PII or free-text columns", async () => {
  const cols = (await db.query<{ c: string }>("select column_name c from information_schema.columns where table_name='discovery_events_v1'")).rows.map((r) => r.c);
  for (const banned of ["email", "phone", "address", "query", "title", "message", "ip", "token", "metadata", "city", "state"]) expect(cols).not.toContain(banned);
});
