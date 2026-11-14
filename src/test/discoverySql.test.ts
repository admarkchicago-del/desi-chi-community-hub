import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll,afterAll,it,expect } from "vitest";
const db=new PGlite();
beforeAll(async()=>{
  await db.exec(readFileSync("src/test/fixtures/discoveryCanonical.sql","utf8"));
  await db.exec(readFileSync("src/test/fixtures/savesCanonical.sql","utf8"));
  await db.exec(readFileSync("src/test/fixtures/h5Canonical.sql", "utf8"));
  await db.exec(readFileSync("src/test/fixtures/mediaCanonical.sql", "utf8"));
  const journal=JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json","utf8"));
  for(const entry of journal.entries) await db.exec(readFileSync(`drizzle/migrations/${entry.tag}.sql`,"utf8"));
},60_000);
afterAll(async()=>{await db.close();});
it("all eight public extensions reject nonsense before pagination",async()=>{
 for(const name of ["search_businesses_discovery_v2","marketplace_search_discovery_v2","news_public_search_discovery_v2","reels_public_search_discovery_v2","videos_public_discovery_v2","events_search_discovery_v2","jobs_search_geo_discovery_v2","deals_search_discovery_v2"]){
  expect((await db.query(`select id from ${name}(_q=>'zzzzunmatched8462')`)).rows).toEqual([]);
 }
});
it("SQL lexical rules require all tokens and honor exact/prefix/title/bag tiers",async()=>{
 const {rows}=await db.query<{score:number}>("select discovery_lexical_v2(t,s,'','{}','  FOOD! ') score from (values ('Food',''),('Food guide',''),('Guide food',''),('Guide','food'),('Fresh','')) v(t,s)");
 expect(rows.map(x=>x.score)).toEqual([400,300,200,100,0]);
});
it("Jobs preserves canonical non-test employer eligibility and exact city/state before count and paging",async()=>{
 await db.exec(`insert into employers(id,name,is_test) values ('00000000-0000-0000-0000-000000000001','Real',false),('00000000-0000-0000-0000-000000000002','Test',true);
 insert into jobs(id,title,city,state,status,is_test,employer_id,posted_at) values
 ('00000000-0000-0000-0000-000000000011','Chef','Springfield','IL','approved',false,'00000000-0000-0000-0000-000000000001','2026-01-01'),
 ('00000000-0000-0000-0000-000000000012','Chef','Springfield','MA','approved',false,'00000000-0000-0000-0000-000000000001','2026-01-01'),
 ('00000000-0000-0000-0000-000000000013','Chef','Springfield','IL','approved',false,'00000000-0000-0000-0000-000000000002','2026-01-01');`);
 const {rows}=await db.query<{id:string;total_count:number}>("select id,total_count from jobs_search_geo_discovery_v2(_q=>'chef',_city=>'Springfield',_state=>'IL',_limit=>1)");
 expect(rows.map(x=>x.id)).toEqual(['00000000-0000-0000-0000-000000000011']);expect(Number(rows[0]?.total_count)).toBe(1);
});
it("Marketplace remains gated even with staff fixture identity",async()=>{
 expect((await db.query("select id from marketplace_search_discovery_v2() ")).rows).toEqual([]);
});
it("structured discovery Jobs excludes CA-vs-Chicago, missing employers and expired/test rows",async()=>{
 await db.exec(`insert into jobs(title,city,state,status,is_test,employer_id,expires_at) values
 ('California chef','San Diego','CA','approved',false,'00000000-0000-0000-0000-000000000001',null),
 ('Chicago chef','Chicago','IL','approved',false,'00000000-0000-0000-0000-000000000001',null),
 ('Missing chef','San Diego','CA','approved',false,null,null),
 ('Expired chef','San Diego','CA','approved',false,'00000000-0000-0000-0000-000000000001',now()-interval '1 day'),
 ('Test chef','San Diego','CA','approved',true,'00000000-0000-0000-0000-000000000001',null);`);
 const rows=(await db.query<{title:string;total_count:number}>("select title,total_count from jobs_search_geo_discovery_v2(_q=>'chef',_state=>'CA',_limit=>1)")).rows;
 expect(rows.map(x=>x.title)).toEqual(['California chef']);expect(Number(rows[0]?.total_count)).toBe(1);
});
it("new discovery Jobs paginates equal dates by stable id",async()=>{
 for(let repeat=0;repeat<3;repeat++) {
 const first=(await db.query<{id:string}>("select id from jobs_search_geo_discovery_v2(_q=>'Chef',_city=>'Springfield',_limit=>1,_offset=>0)")).rows;
 const second=(await db.query<{id:string}>("select id from jobs_search_geo_discovery_v2(_q=>'Chef',_city=>'Springfield',_limit=>1,_offset=>1)")).rows;
 expect(first[0]?.id).toBe('00000000-0000-0000-0000-000000000011');expect(second[0]?.id).toBe('00000000-0000-0000-0000-000000000012');
 }
});
it("Events excludes expired, cancelled, unapproved and test records before count",async()=>{
 await db.exec(`insert into events(id,title,city,state,status,moderation_status,is_test,starts_at,ends_at,cancelled_at) values
 ('00000000-0000-0000-0000-000000000101','Festival','Springfield','IL','published','approved',false,now()+interval '1 day',now()+interval '2 days',null),
 ('00000000-0000-0000-0000-000000000102','Festival','Springfield','MA','published','approved',false,now()+interval '1 day',now()+interval '2 days',null),
 ('00000000-0000-0000-0000-000000000103','Festival','Springfield','IL','published','approved',true,now()+interval '1 day',now()+interval '2 days',null),
 ('00000000-0000-0000-0000-000000000104','Festival','Springfield','IL','published','approved',false,now()-interval '2 days',now()-interval '1 day',null),
 ('00000000-0000-0000-0000-000000000105','Festival','Springfield','IL','published','approved',false,now()+interval '1 day',now()+interval '2 days',now());`);
 const rows=(await db.query<{id:string;total_count:number}>("select id,total_count from events_search_discovery_v2(_q=>'Festival',_city=>'Springfield',_state=>'IL',_page_size=>1)")).rows;
 expect(rows.map(x=>x.id)).toEqual(['00000000-0000-0000-0000-000000000101']);expect(Number(rows[0]?.total_count)).toBe(1);
});
