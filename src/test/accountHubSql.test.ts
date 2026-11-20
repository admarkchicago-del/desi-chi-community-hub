import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, it, expect } from "vitest";

const db = new PGlite();
const a = "10000000-0000-0000-0000-00000000000a", b = "10000000-0000-0000-0000-00000000000b", staff = "10000000-0000-0000-0000-00000000000c";
const biz = "30000000-0000-0000-0000-000000000001";

beforeAll(async () => {
  await db.exec(readFileSync("src/test/fixtures/discoveryCanonical.sql", "utf8"));
  await db.exec(readFileSync("src/test/fixtures/savesCanonical.sql", "utf8"));
  // Owner-side tables/columns not needed by earlier discovery fixtures.
  await db.exec(`
    alter table deals add column business_id uuid, add column status text;
    create table if not exists videos(id uuid, submitter_id uuid, status text);
    create table if not exists news_story_submissions(id uuid, submitter_id uuid, status text);
    create table if not exists job_applications(id uuid, candidate_user_id uuid, status text);
    create table if not exists marketplace_inquiries(id uuid, seller_user_id uuid, seller_read_at timestamptz);
    alter table news_articles add column if not exists created_by uuid, add column if not exists submitted_by uuid;
  `);
  await db.exec(readFileSync("src/test/fixtures/h5Canonical.sql", "utf8"));
  await db.exec(readFileSync("src/test/fixtures/mediaCanonical.sql", "utf8"));
  const journal = JSON.parse(readFileSync("src/test/fixtures/source-journal-91319945/meta/_journal.json", "utf8"));
  for (const e of journal.entries) await db.exec(readFileSync(`src/test/fixtures/source-journal-91319945/${e.tag}.sql`, "utf8"));
  await db.exec(`
    insert into user_roles(user_id,role) values('${staff}','admin');
    insert into businesses(id,owner_id,name,slug,status) values('${biz}','${a}','A biz','a-biz','published'),('30000000-0000-0000-0000-000000000002','${b}','B biz','b-biz','draft');
    insert into reels(id,user_id,status) values(gen_random_uuid(),'${a}','draft'),(gen_random_uuid(),'${a}','approved'),(gen_random_uuid(),'${b}','approved');
    insert into deals(id,business_id,status) values(gen_random_uuid(),'${biz}','pending'),(gen_random_uuid(),'30000000-0000-0000-0000-000000000002','draft');
    insert into classifieds_listings(id,seller_id,status) values(gen_random_uuid(),'${a}','active'),(gen_random_uuid(),'${b}','draft');
    insert into news_articles(id,created_by,submitted_by,status) values(gen_random_uuid(),'${a}','${a}','published'),(gen_random_uuid(),'${staff}','${a}','draft'),(gen_random_uuid(),'${b}',null,'draft');
    insert into news_story_submissions values(gen_random_uuid(),'${a}','submitted'),(gen_random_uuid(),'${b}','draft');
    insert into videos values(gen_random_uuid(),'${a}','published'),(gen_random_uuid(),'${b}','draft');
    insert into event_organizers(id,user_id) values('40000000-0000-0000-0000-000000000001','${a}'),('40000000-0000-0000-0000-000000000002','${b}');
    insert into events(id,organizer_id,status) values(gen_random_uuid(),'40000000-0000-0000-0000-000000000001','published'),(gen_random_uuid(),'40000000-0000-0000-0000-000000000002','draft');
    insert into employers(id,owner_id) values('50000000-0000-0000-0000-000000000001','${a}');
    insert into jobs(id,employer_id,status) values(gen_random_uuid(),'50000000-0000-0000-0000-000000000001','approved');
    insert into marketplace_inquiries values(gen_random_uuid(),'${a}',null),(gen_random_uuid(),'${a}',now()),(gen_random_uuid(),'${b}',null),(gen_random_uuid(),'${b}',null);
    insert into job_applications values(gen_random_uuid(),'${a}','submitted'),(gen_random_uuid(),'${b}','submitted'),(gen_random_uuid(),'${b}','submitted');
  `);
}, 60_000);
afterAll(() => db.close());

const keys = ["directory", "marketplace", "news", "news_submissions", "reels", "tv", "events", "jobs", "deals"];
const summary = async (uid: string, module: string) => {
  await db.exec(`reset role; set role authenticated; set test.uid='${uid}';`);
  return (await db.query<{ s: { version: string; module: string; counts: Record<string, number>; capabilities: Record<string, unknown> } }>("select account_hub_module_summary_v1($1) s", [module])).rows[0].s;
};
const expectedA = [{ published: 1 }, { active: 1 }, { published: 1, draft: 1 }, { submitted: 1 }, { approved: 1, draft: 1 }, { published: 1 }, { published: 1 }, { approved: 1 }, { pending: 1 }];
const expectedB = [{ draft: 1 }, { draft: 1 }, { draft: 1 }, { draft: 1 }, { approved: 1 }, { draft: 1 }, { draft: 1 }, {}, { draft: 1 }];
it.each(keys.map((m,i) => [m,i] as const))("isolates both owners for %s", async (module, i) => {
  const s = await summary(a,module), t = await summary(b,module);
  expect(s.version).toBe("account-hub-module-v1");
  expect(s.module).toBe(module);
  expect(s.counts).toEqual(expectedA[i]);
  expect(t.counts).toEqual(expectedB[i]);
});
it("caps capabilities to their authoritative module and caller", async () => {
  expect((await summary(a,"marketplace")).capabilities).toEqual({ unreadInquiries: 1 });
  expect((await summary(b,"marketplace")).capabilities).toEqual({ unreadInquiries: 2 });
  expect((await summary(a,"jobs")).capabilities).toEqual({ isEmployer: true, jobApplications: 1 });
  expect((await summary(b,"jobs")).capabilities).toEqual({ isEmployer: false, jobApplications: 2 });
  expect((await summary(a,"events")).capabilities).toEqual({ isOrganizer: true });
  for (const module of keys.filter(m => !["jobs","events","marketplace"].includes(m))) expect((await summary(a,module)).capabilities).toEqual({});
});
it("a staff role never bypasses ownership", async () => {
  // Staff-created article counts as their own, not every article; then remove only that fixture ownership.
  await db.exec(`reset role; update news_articles set created_by=null where created_by='${staff}';`);
  for (const module of keys) expect((await summary(staff,module)).counts).toEqual({});
  expect((await summary(staff,"jobs")).capabilities).toEqual({ isEmployer: false, jobApplications: 0 });
  expect((await summary(staff,"events")).capabilities).toEqual({ isOrganizer: false });
  expect((await summary(staff,"marketplace")).capabilities).toEqual({ unreadInquiries: 0 });
});
it("denies anon, signed-out authenticated callers, old aggregate, and invalid keys", async () => {
  await db.exec("reset role; set role anon; set test.uid='';");
  await expect(db.query("select account_hub_module_summary_v1('directory')")).rejects.toThrow();
  await db.exec("reset role; set role authenticated;");
  await expect(db.query("select account_hub_module_summary_v1('directory')")).rejects.toMatchObject({ code: "42501" });
  await expect(db.query("select account_hub_summary_v1()")).rejects.toThrow();
  for (const module of ["invalid", "DIRECTORY", "", null]) await expect(summary(a,module as string)).rejects.toMatchObject({ code: "22023" });
});
it("pins function security, grants, and submitted-by index", async () => {
  await db.exec("reset role");
  const r = (await db.query<{prosecdef: boolean; provolatile: string; proconfig: string[]}>("select prosecdef,provolatile,proconfig from pg_proc where oid='public.account_hub_module_summary_v1(text)'::regprocedure")).rows[0];
  expect(r.prosecdef).toBe(true); expect(r.provolatile).toBe("s"); expect(r.proconfig).toEqual(["search_path=public, pg_temp"]);
  const grants = (await db.query<{ok:boolean}>("select has_function_privilege('anon','public.account_hub_module_summary_v1(text)','EXECUTE') anon,has_function_privilege('authenticated','public.account_hub_module_summary_v1(text)','EXECUTE') member,has_function_privilege('authenticated','public.account_hub_summary_v1()','EXECUTE') old")).rows[0];
  expect(grants).toEqual({ anon: false, member: true, old: false });
  const index = (await db.query<{indexdef:string}>("select indexdef from pg_indexes where indexname='idx_news_submitted_by'")).rows[0];
  expect(index.indexdef).toContain("(submitted_by)");
});
it("a broken module does not break a neighbor", async () => {
  await db.exec("reset role; alter table videos rename column submitter_id to broken_fixture;");
  await expect(summary(a,"tv")).rejects.toThrow();
  expect((await summary(a,"directory")).counts).toEqual({ published: 1 });
  await db.exec("reset role; alter table videos rename column broken_fixture to submitter_id;");
});

it('versioned Directory media denies cross-owner attachment and preserves originals',async()=>{
 const asset='70000000-0000-0000-0000-000000000001';
 await db.exec(`reset role;set test.uid='${a}';insert into media_assets(id,url,storage_path,uploaded_by,contract_version,source_module,media_role,mime_type,file_size,processing_state,moderation_state) values('${asset}','media-asset:${asset}','${a}/contract-v1/${asset}/original.png','${a}',1,'directory','logo','image/png',100,'uploaded','pending');set role authenticated;`);
 await expect(db.query('select media_attach_v1($1,$2)',[asset,'30000000-0000-0000-0000-000000000002'])).rejects.toThrow('Not authorized');
 await db.exec(`set test.uid='${b}'`);await expect(db.query('select media_attach_v1($1,$2)',[asset,biz])).rejects.toThrow('Not authorized');
 await db.exec(`set test.uid='${a}'`);await db.query('select media_attach_v1($1,$2)',[asset,biz]);await db.query('select media_attach_v1($1,$2)',[asset,biz]);
 await expect(db.query('select media_manual_v1($1,1,$2)',[asset,JSON.stringify({mode:'crop',x:.5,y:.5})])).rejects.toThrow('Unsafe crop');
 await db.query('select media_manual_v1($1,1,$2)',[asset,JSON.stringify({mode:'contain',x:.5,y:.5})]);
 await expect(db.query('select media_manual_v1($1,1,$2)',[asset,JSON.stringify({mode:'contain',x:.5,y:.5})])).rejects.toThrow('Stale');
 await db.exec('reset role');expect((await db.query('select storage_path,asset_version from media_assets where id=$1',[asset])).rows[0]).toEqual({storage_path:`${a}/contract-v1/${asset}/original.png`,asset_version:2});
 expect((await db.query<{ok:boolean}>("select has_function_privilege('anon','public.media_attach_v1(uuid,uuid)','EXECUTE') ok")).rows[0].ok).toBe(false);
});
it('pending versioned originals are owner-only; browser mutation and anonymous reads are denied',async()=>{
 const id='70000000-0000-0000-0000-000000000001';await db.exec(`reset role;set role authenticated;set test.uid='${b}';`);
 expect((await db.query('select id from media_assets where id=$1',[id])).rows).toEqual([]);
 expect((await db.query('update media_assets set caption=$2 where id=$1 returning id',[id,'attack'])).rows).toEqual([]);
 expect((await db.query('delete from media_assets where id=$1 returning id',[id])).rows).toEqual([]);
 await db.exec(`set test.uid='${a}';`);expect((await db.query('select storage_path from media_assets where id=$1',[id])).rows).toHaveLength(1);
 await db.exec("reset role;set role anon;set test.uid='';");expect((await db.query('select id from media_assets where id=$1',[id])).rows).toEqual([]);
 await db.exec('reset role');await expect(db.exec(`insert into media_assets(url,storage_path,uploaded_by,contract_version,source_module,media_role,mime_type,file_size) values('legacy','x','${a}',1,'news','cover','image/webp',100)`)).rejects.toThrow('PNG or JPEG');
});
it('recommendation acceptance never approves media, stale decisions fail, cleanup is service-only and dry by default',async()=>{
 const id='70000000-0000-0000-0000-000000000001';await db.exec(`reset role;set role authenticated;set test.uid='${a}';`);
 await db.query('select media_recommendation_decide_v1($1,2,$2,null)',[id,'accept']);expect((await db.query<{moderation_state:string}>('select moderation_state from media_assets where id=$1',[id])).rows[0].moderation_state).toBe('pending');
 await expect(db.query('select media_recommendation_decide_v1($1,1,$2,null)',[id,'reject'])).rejects.toThrow('Stale');
 await expect(db.query('select media_cleanup_orphans_v1()')).rejects.toThrow('permission denied');await db.exec('reset role');
});
it('publication guard rejects pending media references and public resolver retains prior approved replacement',async()=>{
 const pending='70000000-0000-0000-0000-000000000001';await db.exec(`reset role;set test.uid='${a}';`);
 await expect(db.query('update businesses set logo=$1 where id=$2',[`media-asset:${pending}`,biz])).rejects.toThrow('Approved media');
 const approved='70000000-0000-0000-0000-000000000002';await db.exec(`insert into media_assets(id,url,storage_path,uploaded_by,contract_version,source_module,source_record_id,media_role,mime_type,file_size,processing_state,moderation_state) values('${approved}','media-asset:${approved}','${a}/contract-v1/${approved}/original.png','${a}',1,'directory','${biz}','cover','image/png',100,'ready','approved');`);
 expect((await db.query<{id:string}>('select media_public_asset_v1($1,$2,$3) id',['directory',biz,'cover'])).rows[0].id).toBe(approved);
 await db.exec(`update media_assets set moderation_state='rejected' where id='${pending}';`);
 expect((await db.query<{id:string}>('select media_public_asset_v1($1,$2,$3) id',['directory',biz,'cover'])).rows[0].id).toBe(approved);
});
