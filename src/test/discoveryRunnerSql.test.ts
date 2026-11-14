import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
const db=new PGlite();
const staff='54000000-0000-4000-8000-000000000001',other='54000000-0000-4000-8000-000000000002',biz='54000000-0000-4000-8000-000000000003',biz2='54000000-0000-4000-8000-000000000004';
type Run={run_id:string;expires_at:string;anonymous:Record<string,unknown>;authenticated:Record<string,unknown>};
const prepare=async(uid:string|null=staff)=>(await db.query<{r:Run}>('select discovery_canary_runner_prepare_v1($1) r',[uid])).rows[0].r;
const finish=async(r:Run,uid=staff,abort=true)=>(await db.query<{r:Record<string,unknown>}>('select discovery_canary_runner_finish_v1($1,$2,$3) r',[uid,r.run_id,abort])).rows[0].r;
const migration=()=>readFileSync('drizzle/migrations/0026_discovery_one_time_runner_v1.sql','utf8');
beforeAll(async()=>{
 for(const name of ['discoveryCanonical','savesCanonical','h5Canonical','mediaCanonical'])await db.exec(readFileSync(`src/test/fixtures/${name}.sql`,'utf8'));
 const journal=JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json','utf8'));
 for(const e of journal.entries)await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`,'utf8'));
 await db.exec(migration());await db.exec(migration());
 await db.exec(`insert into user_roles(user_id,role) values('${staff}','admin');insert into businesses(id,name,slug,status) values('${biz}','Fixture','runner1','published'),('${biz2}','Fixture2','runner2','published');`);
},60000);
afterAll(()=>db.close());
it('full chain/rerun arms only singleton with no runs/events and blocked origins',async()=>{
 expect((await db.query('select enabled,prepared,run_id,used_at,disabled_at from discovery_canary_runner_v1')).rows).toEqual([{enabled:true,prepared:false,run_id:null,used_at:null,disabled_at:null}]);
 expect((await db.query('select count(*)::int n from discovery_canary_runs_v1')).rows[0]).toEqual({n:0});
 expect((await db.query('select collection_allowed,canary_run_id from discovery_ingestion_origins_v1')).rows).toEqual([{collection_allowed:false,canary_run_id:null},{collection_allowed:false,canary_run_id:null}]);
});
it('browser roles denied every runner function and table privilege; service definer paths pinned',async()=>{
 for(const role of ['anon','authenticated']){
  for(const fn of ['discovery_canary_runner_prepare_v1(uuid)','discovery_canary_runner_finish_v1(uuid,uuid,boolean)'])expect((await db.query<{ok:boolean}>(`select has_function_privilege('${role}','public.${fn}','execute') ok`)).rows[0].ok).toBe(false);
  for(const privilege of ['SELECT','INSERT','UPDATE','DELETE'])expect((await db.query<{ok:boolean}>(`select has_table_privilege('${role}','discovery_canary_runner_v1','${privilege}') ok`)).rows[0].ok).toBe(false);
 }
 const f=(await db.query<{prosecdef:boolean;proconfig:string[]}>('select prosecdef,proconfig from pg_proc where proname in (\'discovery_canary_runner_prepare_v1\',\'discovery_canary_runner_finish_v1\')')).rows;expect(f).toHaveLength(2);for(const x of f){expect(x.prosecdef).toBe(true);expect(x.proconfig).toContain('search_path=public, pg_temp');}
});
it('null/nonstaff identity, global enabled, production open and wrong preview config refuse',async()=>{
 await expect(prepare(null)).rejects.toThrow();await expect(prepare(other)).rejects.toThrow();
 for(const [change,restore] of [
 ['update analytics_settings set ingest_enabled=true','update analytics_settings set ingest_enabled=false'],
 ["update discovery_ingestion_origins_v1 set collection_allowed=true where environment='production'","update discovery_ingestion_origins_v1 set collection_allowed=false"],
 ["update discovery_ingestion_origins_v1 set enabled=false where environment='preview'","update discovery_ingestion_origins_v1 set enabled=true"],
 ["update discovery_ingestion_origins_v1 set origin='https://lookalike.invalid' where environment='preview'","update discovery_ingestion_origins_v1 set origin='https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app' where environment='preview'"]]){
 await db.exec(change);await expect(prepare()).rejects.toThrow();await db.exec(restore);
 }
});
it('missing eligible supply refuses without preparing; canonical fixtures restored locally only',async()=>{
 await db.exec("update businesses set status='draft'");await expect(prepare()).rejects.toThrow();await db.exec("update businesses set status='published'");
 expect((await db.query('select prepared from discovery_canary_runner_v1')).rows[0]).toEqual({prepared:false});
});
let run:Run;
it('prefers already-public News over Directory fallback and returns no titles or identifiers beyond strict envelopes',async()=>{
 await db.exec('begin');
 try{
  await db.query("insert into news_articles(id,title,status,editorial_state,published_at) values($1,'Private fixture title','published','published',now())",[other]);
  const r=await prepare();expect(r.authenticated.module).toBe('news');expect(r.authenticated.entity_id).toBe(other);expect(JSON.stringify(r)).not.toContain('Private fixture title');
 }finally{await db.exec('rollback');}
});
it('existing run/expectation/event history refuses preparation even after closure',async()=>{
 await db.exec('begin');
 try{
  const oid=(await db.query<{id:string}>("select id from discovery_ingestion_origins_v1 where environment='preview'")).rows[0].id;
  await db.query('select discovery_canary_begin_v1($1,\'directory\',$2,\'directory\',$3,$4,300)',[oid,biz,biz2,staff]);
  await expect(prepare()).rejects.toThrow();
 }finally{await db.exec('rollback');}
 // Refusal raises an exception, rolling back the transaction above; separately check closed history.
 await db.exec('begin');
 try{
  const oid=(await db.query<{id:string}>("select id from discovery_ingestion_origins_v1 where environment='preview'")).rows[0].id;
  const r=(await db.query<{r:{run_id:string;events:Record<string,unknown>[]}}>('select discovery_canary_begin_v1($1,\'directory\',$2,\'directory\',$3,$4,300) r',[oid,biz,biz2,staff])).rows[0].r;
  const e=r.events.find(x=>x.event_name==='card_impression');
  await db.query('select discovery_ingest_service_v1($1,null,false,$2::jsonb)',[oid,JSON.stringify([e])]);
  await db.query('select discovery_canary_close_v1($1,true)',[r.run_id]);
  await expect(prepare()).rejects.toThrow();
 }finally{await db.exec('rollback');}
});
it('explicit abort and incomplete non-abort finish close and permanently disable without completing',async()=>{
 for(const abort of [true,false]){
  await db.exec('begin');
  try{
   const r=await prepare();expect(await finish(r,staff,abort)).toEqual({status:'aborted',accepted:0,max:2,disabled:true});
   expect((await db.query('select enabled,disabled_at is not null disabled from discovery_canary_runner_v1')).rows[0]).toEqual({enabled:false,disabled:true});
   expect((await db.query('select count(*)::int n from discovery_ingestion_origins_v1 where canary_run_id is not null')).rows[0]).toEqual({n:0});
  }finally{await db.exec('rollback');}
 }
});
it('prepare chooses two existing canonical entities, 300 second TTL, strict envelopes and no PII',async()=>{
 run=await prepare();expect(Object.keys(run).sort()).toEqual(['anonymous','authenticated','expires_at','run_id']);
 expect(run.anonymous.entity_id).toBe(biz);expect(run.authenticated.entity_id).toBe(biz2);expect(run.anonymous.event_name).toBe('card_impression');expect(run.authenticated.event_name).toBe('card_open');
 expect(JSON.stringify(run)).not.toContain(staff);expect(JSON.stringify(run)).not.toContain('Fixture');
 expect((await db.query('select count(*)::int n from discovery_canary_expectations_v1')).rows[0]).toEqual({n:2});
 expect((await db.query<{ttl:number}>('select extract(epoch from expires_at-created_at)::float ttl from discovery_canary_runs_v1')).rows[0].ttl).toBeLessThanOrEqual(300);
 await expect(prepare()).rejects.toThrow();
});
it('finish refuses identity/run mismatch without altering valid run',async()=>{
 await expect(finish(run,other)).rejects.toThrow();await expect(finish({...run,run_id:other})).rejects.toThrow();
 expect((await db.query('select enabled from discovery_canary_runner_v1')).rows[0]).toEqual({enabled:true});
});
it('complete requires exactly two accepted expectations; close blocks pointers first and is idempotent',async()=>{
 const oid=(await db.query<{id:string}>("select id from discovery_ingestion_origins_v1 where environment='preview'")).rows[0].id;
 for(const [e,uid] of [[run.anonymous,null],[run.authenticated,staff]])await db.query('select discovery_ingest_service_v1($1,$2,false,$3::jsonb)',[oid,uid,JSON.stringify([e])]);
 // Trigger asserts pointer closure before runner gate audit is written, in the same transaction.
 await db.exec(`create function assert_closed_fixture() returns trigger language plpgsql as $$ begin if exists(select 1 from discovery_ingestion_origins_v1 where canary_run_id is not null) then raise exception 'not closed first';end if;return new;end $$;create trigger assert_closed_fixture before update on discovery_canary_runner_v1 for each row execute function assert_closed_fixture();`);
 const r=await finish(run,staff,false);expect(r).toEqual({status:'completed',accepted:2,max:2,disabled:true});expect(await finish(run,staff,false)).toEqual(r);
 expect((await db.query('select collection_allowed,canary_run_id from discovery_ingestion_origins_v1')).rows).toEqual([{collection_allowed:false,canary_run_id:null},{collection_allowed:false,canary_run_id:null}]);
 expect((await db.query('select count(*)::int n from discovery_events_v1 where canary_run_id is null')).rows[0]).toEqual({n:0});
});
it('permanent one-use refusal survives migration rerun; no rearm path',async()=>{
 await db.exec(migration());await expect(prepare()).rejects.toThrow();
 expect((await db.query('select enabled,prepared,used_at is not null used,disabled_at is not null disabled from discovery_canary_runner_v1')).rows).toEqual([{enabled:false,prepared:true,used:true,disabled:true}]);
});
