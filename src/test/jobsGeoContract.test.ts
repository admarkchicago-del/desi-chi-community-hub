// Executes the shipped SQL against isolated fixtures; never writes to the project database.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";
const db = new PGlite();
beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create type job_type as enum ('full_time'); create type job_work_mode as enum ('onsite'); create type job_experience as enum ('entry');
    create table employers(id uuid, name text, logo text,is_test bool);
    insert into employers values ('00000000-0000-0000-0000-000000000001','Real employer',null,false),('00000000-0000-0000-0000-000000000002','Test employer',null,true);
    create table jobs(id uuid default gen_random_uuid(),slug text,title text,employer_id uuid default '00000000-0000-0000-0000-000000000001',category_slug text,type job_type,work_mode job_work_mode,experience_level job_experience,salary_min_cents int,salary_max_cents int,salary_period text,currency text,location text,city text,state text,zip text,languages text[],visa_friendly bool,halal_employer bool,urgent bool,is_featured bool,is_sponsored bool,description text,posted_at timestamptz,created_at timestamptz default now(),expires_at timestamptz,status text,is_test bool,featured_start_at timestamptz,featured_end_at timestamptz);
    create function jobs_featured_active(bool,timestamptz,timestamptz) returns bool language sql as 'select false';
    insert into jobs(title,city,state,status,is_test,expires_at) values
      ('Chicago approved','Chicago','IL','approved',false,null),
      ('California approved','San Diego','CA','approved',false,null),
      ('Springfield IL','Springfield','IL','approved',false,null),
      ('Springfield MA','Springfield','MA','approved',false,null),
      ('California draft','San Diego','CA','draft',false,null),
      ('California expired','San Diego','CA','approved',false,now()-interval '1 day'),
      ('California test','San Diego','CA','approved',true,null);
    insert into jobs(title,city,state,status,is_test,employer_id) values
      ('Test employer job','San Diego','CA','approved',false,'00000000-0000-0000-0000-000000000002'),
      ('Missing employer job','San Diego','CA','approved',false,'00000000-0000-0000-0000-000000000003'),
      ('Null employer job','San Diego','CA','approved',false,null);
    insert into jobs(id,title,city,state,status,is_test,posted_at,urgent,is_sponsored) values
      ('00000000-0000-0000-0000-000000000012','Equal second','Austin','TX','approved',false,'2026-01-01',false,false),
      ('00000000-0000-0000-0000-000000000011','Equal first','Austin','TX','approved',false,'2026-01-01',false,false);
  `);
  // These source migrations are pinned as fixtures in the staging checkout.
  const sourceJournal = new URL("./fixtures/source-journal-91319945/", import.meta.url);
  await db.exec(readFileSync(new URL("0000_jobs_structured_public_search.sql", sourceJournal), "utf8"));
  await db.exec(readFileSync(new URL("0001_jobs_geo_employer_eligibility_v2.sql", sourceJournal), "utf8"));
}, 30_000);
afterAll(async () => { await db.close(); });
it("exact state CA excludes Chicago, draft, expired and test supply before limit and count", async () => {
  const { rows } = await db.query<{ title: string; total_count: number }>("select title,total_count from jobs_search_geo(_state=>'CA',_limit=>1)");
  expect(rows.map(r => r.title)).toEqual(["California approved"]);
  expect(Number(rows[0]?.total_count)).toBe(1);
});
it("same city in IL and MA stays separate before count/pagination", async () => {
  const il = await db.query<{ title: string }>("select title from jobs_search_geo(_city=>'Springfield',_state=>'IL',_limit=>1)");
  const ma = await db.query<{ title: string }>("select title from jobs_search_geo(_city=>'Springfield',_state=>'MA',_limit=>1)");
  expect(il.rows.map(r => r.title)).toEqual(["Springfield IL"]);
  expect(ma.rows.map(r => r.title)).toEqual(["Springfield MA"]);
});
it("city is exact rather than substring and case/outer whitespace are normalized", async () => {
  expect((await db.query("select id from jobs_search_geo(_city=>'Spring',_state=>'IL')")).rows).toEqual([]);
  expect((await db.query<{ title: string }>("select title from jobs_search_geo(_city=>' springfield ',_state=>' il ')")).rows.map(r => r.title)).toEqual(["Springfield IL"]);
});
it("approved jobs of test or missing employers are excluded from all pages and total count", async () => {
  const { rows } = await db.query<{ title: string; total_count: number }>("select title,total_count from jobs_search_geo(_state=>'CA',_limit=>100)");
  expect(rows.map(r => r.title)).toEqual(["California approved"]);
  expect(Number(rows[0]?.total_count)).toBe(1);
});
it("equal ranking and posted dates paginate deterministically by stable id", async () => {
  for (let repeat = 0; repeat < 3; repeat++) {
    const first = await db.query<{ id: string }>("select id from jobs_search_geo(_state=>'TX',_limit=>1,_offset=>0)");
    const second = await db.query<{ id: string }>("select id from jobs_search_geo(_state=>'TX',_limit=>1,_offset=>1)");
    expect(first.rows.map(r => r.id)).toEqual(["00000000-0000-0000-0000-000000000011"]);
    expect(second.rows.map(r => r.id)).toEqual(["00000000-0000-0000-0000-000000000012"]);
  }
});
