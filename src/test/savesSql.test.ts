import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, it, expect } from "vitest";
const db = new PGlite();
const user = "10000000-0000-0000-0000-000000000001", other = "10000000-0000-0000-0000-000000000002";
const id = "20000000-0000-0000-0000-000000000001", second = "20000000-0000-0000-0000-000000000002";
beforeAll(async () => {
  await db.exec(readFileSync("src/test/fixtures/discoveryCanonical.sql", "utf8"));
  await db.exec(readFileSync("src/test/fixtures/savesCanonical.sql", "utf8"));
  await db.exec(readFileSync("src/test/fixtures/h5Canonical.sql", "utf8"));
  await db.exec(readFileSync("src/test/fixtures/mediaCanonical.sql", "utf8"));
  const journal = JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8"));
  for (const entry of journal.entries) await db.exec(readFileSync(`drizzle/migrations/${entry.tag}.sql`, "utf8"));
  await db.exec(`set test.uid='${user}'; insert into businesses(id,name,slug,status) values('${id}','Public business','public-business','published');`);
}, 60_000);
afterAll(() => db.close());
it("new store accepts only missing-source modules, owns rows and is idempotent", async () => {
  await expect(db.exec(`insert into content_saves_v1(user_id,module,entity_id) values('${user}','jobs','${id}')`)).rejects.toThrow();
  await db.exec(`select saved_set_v1('directory','${id}',true); select saved_set_v1('directory','${id}',true);`);
  expect((await db.query("select count(*)::int n from content_saves_v1")).rows).toEqual([{n: 1}]);
  await expect(db.exec(`insert into content_saves_v1(user_id,module,entity_id) values('${user}','directory','${id}')`)).rejects.toThrow();
});
it("anon denied and authenticated cannot read/remove another user's saves or insert directly", async () => {
  await db.exec(`set role anon; set test.uid='';`);
  await expect(db.query("select * from content_saves_v1")).rejects.toThrow();
  await expect(db.query("select saved_list_v1('directory')")).rejects.toThrow();
  await db.exec(`reset role; set role authenticated; set test.uid='${other}';`);
  expect((await db.query("select * from content_saves_v1")).rows).toEqual([]);
  await db.exec("delete from content_saves_v1");
  await expect(db.exec(`insert into content_saves_v1(user_id,module,entity_id) values('${user}','directory','${second}')`)).rejects.toThrow();
  await db.exec(`reset role; set test.uid='${user}';`);
  expect((await db.query("select count(*)::int n from content_saves_v1")).rows).toEqual([{n: 1}]);
});
it("save validates Directory public status and unavailable rows reveal no snapshots; unsave always works", async () => {
  await db.exec(`update businesses set status='draft', name='PRIVATE SECRET' where id='${id}'`);
  await expect(db.query(`select saved_set_v1('directory','${id}',true)`)).rejects.toThrow();
  const row = (await db.query<{page: {items: {details: unknown; availability: string}[]}}>("select saved_list_v1('directory') page")).rows[0]?.page.items[0];
  expect(row?.details).toBeNull(); expect(row?.availability).toBe("unavailable");
  await db.exec(`select saved_set_v1('directory','${id}',false)`);
  expect((await db.query("select count(*)::int n from content_saves_v1")).rows).toEqual([{n: 0}]);
});
it("News requires editorial publication and current published date", async () => {
  await db.exec(`insert into news_articles(id,title,status,editorial_state,published_at) values('${id}','News','published','draft',now())`);
  await expect(db.query(`select saved_set_v1('news','${id}',true)`)).rejects.toThrow();
  await db.exec(`update news_articles set editorial_state='published',published_at=now()+interval '1 day'`);
  await expect(db.query(`select saved_set_v1('news','${id}',true)`)).rejects.toThrow();
  await db.exec(`update news_articles set published_at=now(); select saved_set_v1('news','${id}',true)`);
  expect((await db.query("select count(*)::int n from content_saves_v1 where module='news'")).rows).toEqual([{n: 1}]);
});
it("Events allow published historical events but reject test/cancelled/unapproved/future publication", async () => {
  await db.exec(`insert into events(id,title,status,moderation_status,is_test,starts_at) values('${id}','History','published','approved',false,now()-interval '1 year'); select saved_set_v1('events','${id}',true);`);
  for (const change of ["is_test=true", "is_test=false,cancelled_at=now()", "cancelled_at=null,moderation_status='pending'", "moderation_status='approved',publish_at=now()+interval '1 day'"]) {
    await db.exec(`update events set ${change} where id='${id}'`);
    await expect(db.query(`select saved_set_v1('events','${id}',true)`)).rejects.toThrow();
  }
  await db.exec(`select saved_set_v1('events','${id}',false)`);
});
it("TV accepts only canonical public-view presence", async () => {
  await expect(db.query(`select saved_set_v1('tv','${id}',true)`)).rejects.toThrow();
  await db.exec(`insert into videos_public_v(id,title,slug) values('${id}','TV','tv'); select saved_set_v1('tv','${id}',true); delete from videos_public_v; select saved_set_v1('tv','${id}',false);`);
});
it("Marketplace closed gate masks even staff-viewer saved records and permits own removal", async () => {
  await db.exec(`insert into saved_listings(user_id,listing_id) values('${user}','${id}'),('${other}','${second}'); insert into classifieds_listings(id,title,status,is_test) values('${id}','INTERNAL SECRET','active',true)`);
  const page = (await db.query<{p: {gated: boolean; total: number; items: {details: unknown; availability: string}[]}}>("select saved_list_v1('marketplace') p")).rows[0]?.p;
  expect(page?.gated).toBe(true); expect(page?.total).toBe(1); expect(page?.items[0]?.details).toBeNull();
  await expect(db.query(`select saved_set_v1('marketplace','${id}',true)`)).rejects.toThrow();
  await db.exec(`select saved_set_v1('marketplace','${id}',false)`);
  expect((await db.query("select count(*)::int n from saved_listings")).rows).toEqual([{n: 1}]);
});
it("native sources stay native; batch reads caller only with 200 hard cap", async () => {
  await db.exec(`insert into saved_jobs(user_id,job_id) values('${user}','${id}'),('${other}','${second}'); insert into reel_saves(user_id,reel_id) values('${user}','${id}'); insert into deal_saves(user_id,deal_id) values('${user}','${id}');`);
  const targets = [{module: "jobs", entity_id: id}, {module: "jobs", entity_id: second}, {module: "reels", entity_id: id}, {module: "deals", entity_id: id}];
  const {rows} = await db.query<{entity_id: string; saved: boolean}>("select * from saved_state_v1($1::jsonb)", [JSON.stringify(targets)]);
  expect(rows.filter(r => r.saved)).toHaveLength(3); expect(rows.find(r => r.entity_id === second)?.saved).toBe(false);
  expect((await db.query("select count(*)::int n from content_saves_v1 where module in ('jobs','marketplace','reels','deals')")).rows).toEqual([{n: 0}]);
  await expect(db.query("select * from saved_state_v1($1::jsonb)", [JSON.stringify(Array.from({length: 201}, () => targets[0]))])).rejects.toThrow();
});
it("saved pagination uses exact totals, newest then stable id and generic missing-source placeholders", async () => {
  await db.exec(`update saved_jobs set created_at='2026-01-01'; insert into saved_jobs(user_id,job_id,created_at) values('${user}','${second}','2026-01-01');`);
  const first = (await db.query<{p: {total: number; unavailableCount: number; items: {id: string; details: unknown}[]}}>("select saved_list_v1('jobs',1,0) p")).rows[0]?.p;
  const next = (await db.query<{p: {items: {id: string}[]}}>("select saved_list_v1('jobs',1,1) p")).rows[0]?.p;
  expect(first?.total).toBe(2); expect(first?.unavailableCount).toBe(2); expect(first?.items[0]?.id).toBe(id); expect(next?.items[0]?.id).toBe(second); expect(first?.items[0]?.details).toBeNull();
});
it("authenticated RPCs work for caller only; cross-user state and removal never leak or alter rows", async () => {
  await db.exec(`set role authenticated; set test.uid='${other}';`);
  const page = (await db.query<{p: {total: number; items: {id: string}[]}}>("select saved_list_v1('jobs') p")).rows[0]?.p;
  expect(page?.total).toBe(1); expect(page?.items.map(x => x.id)).toEqual([second]);
  const rows = (await db.query<{saved: boolean}>("select saved from saved_state_v1($1::jsonb)", [JSON.stringify([{module: "jobs", entity_id: id}])])).rows;
  expect(rows).toEqual([{saved: false}]);
  await db.exec(`select saved_set_v1('jobs','${id}',false); reset role; set test.uid='${user}';`);
  expect((await db.query("select count(*)::int n from saved_jobs where user_id=$1 and job_id=$2", [user, id])).rows).toEqual([{n: 1}]);
});
it("native Reels and Deals explicit set preserves idempotent counts and removes unavailable saves", async () => {
  await db.exec(`insert into reels(id,title,status) values('${id}','Reel','approved'); insert into deals(id,save_count) values('${id}',0); insert into deals_public_v(id,title) values('${id}','Deal'); delete from reel_saves where user_id='${user}'; delete from deal_saves where user_id='${user}';`);
  await db.exec(`select saved_set_v1('reels','${id}',true); select saved_set_v1('reels','${id}',true); select saved_set_v1('deals','${id}',true); select saved_set_v1('deals','${id}',true);`);
  expect((await db.query("select count(*)::int n from reel_saves where user_id=$1", [user])).rows).toEqual([{n: 1}]);
  expect((await db.query("select save_count from deals")).rows).toEqual([{save_count: 1}]);
  await db.exec(`update reels set status='draft'; delete from deals_public_v; select saved_set_v1('reels','${id}',false); select saved_set_v1('deals','${id}',false); select saved_set_v1('deals','${id}',false);`);
  expect((await db.query("select save_count from deals")).rows).toEqual([{save_count: 0}]);
});
it("when Marketplace opens, public saved projection still enforces test, expiry, taxonomy and pilot scope", async () => {
  await db.exec(`create or replace function marketplace_public_enabled() returns boolean language sql as $$select true$$;
  create or replace function marketplace_in_pilot_scope(text,text) returns boolean language sql as $$select coalesce($1='allowed',false)$$;
  insert into marketplace_categories(id,slug,is_active) values('${second}','allowed',true);
  update classifieds_listings set is_test=false,category_id='${second}',title='Public listing' where id='${id}';
  select saved_set_v1('marketplace','${id}',true);`);
  const page = (await db.query<{p: {items: {details: {title: string}}[]}}>("select saved_list_v1('marketplace') p")).rows[0]?.p;
  expect(page?.items[0]?.details.title).toBe('Public listing');
  for (const change of ["is_test=true", "is_test=false,expires_at=now()-interval '1 day'"]) {
    await db.exec(`update classifieds_listings set ${change} where id='${id}'`);
    await expect(db.query(`select saved_set_v1('marketplace','${id}',true)`)).rejects.toThrow();
  }
  await db.exec(`update classifieds_listings set expires_at=null; update marketplace_categories set is_active=false;`);
  await expect(db.query(`select saved_set_v1('marketplace','${id}',true)`)).rejects.toThrow();
  await db.exec(`update marketplace_categories set is_active=true,slug='out-of-pilot';`);
  await expect(db.query(`select saved_set_v1('marketplace','${id}',true)`)).rejects.toThrow();
  await db.exec(`select saved_set_v1('marketplace','${id}',false); create or replace function marketplace_public_enabled() returns boolean language sql as $$select false$$;`);
});
