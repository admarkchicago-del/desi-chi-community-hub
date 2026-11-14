import { PGlite } from '@electric-sql/pglite';
import { existsSync, readFileSync } from 'node:fs';
import { beforeAll,afterAll,it,expect } from 'vitest';
const db=new PGlite();
const staff='55000000-0000-4000-8000-000000000001',other='55000000-0000-4000-8000-000000000002',biz='55000000-0000-4000-8000-000000000003',biz2='55000000-0000-4000-8000-000000000004';
type Run={run_id:string;expires_at:string;anonymous:Record<string,unknown>;authenticated:Record<string,unknown>};
const migration=()=>readFileSync('drizzle/migrations/0027_discovery_one_time_runner_v2.sql','utf8');
const prepare=async(uid:string|null=staff)=>(await db.query<{r:Run}>('select discovery_canary_runner_prepare_v2($1) r',[uid])).rows[0].r;
const finish=async(r:Run,abort=false,uid=staff)=>(await db.query<{r:Record<string,unknown>}>('select discovery_canary_runner_finish_v2($1,$2,$3) r',[uid,r.run_id,abort])).rows[0].r;
const historical=async()=>(await db.query("select jsonb_build_object('runner',(select to_jsonb(v) from discovery_canary_runner_v1 v where id),'run',(select to_jsonb(r) from discovery_canary_runs_v1 r where id=(select run_id from discovery_canary_runner_v1 where id)),'expectations',(select jsonb_agg(to_jsonb(x) order by event_key) from discovery_canary_expectations_v1 x where run_id=(select run_id from discovery_canary_runner_v1 where id))) audit")).rows[0];
let audit:unknown;let v1:Run;
beforeAll(async()=>{
 for(const name of ['discoveryCanonical','savesCanonical','h5Canonical','mediaCanonical'])await db.exec(readFileSync(`src/test/fixtures/${name}.sql`,'utf8'));
 const journal=JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json','utf8'));for(const e of journal.entries)await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`,'utf8'));
 await db.exec(migration());await db.exec(`insert into user_roles(user_id,role) values('${staff}','admin');insert into businesses(id,name,slug,status) values('${biz}','Fixture','v2a','published'),('${biz2}','Fixture2','v2b','published');`);
},60000);
afterAll(()=>db.close());
it('full chain 0000–0027/rerun is dormant; v2 refuses missing consumed v1 history',async()=>{
 await db.exec(migration());expect((await db.query('select enabled,prepared,run_id,used_at,disabled_at from discovery_canary_runner_v2')).rows).toEqual([{enabled:true,prepared:false,run_id:null,used_at:null,disabled_at:null}]);await expect(prepare()).rejects.toThrow();
 v1=(await db.query<{r:Run}>('select discovery_canary_runner_prepare_v1($1) r',[staff])).rows[0].r;
 await db.query('select discovery_canary_runner_finish_v1($1,$2,true)',[staff,v1.run_id]);audit=await historical();
});
it('browser denied v2 table/functions; service execute and definer paths pinned',async()=>{
 for(const role of ['anon','authenticated']){
  expect((await db.query<{ok:boolean}>(`select has_table_privilege('${role}','discovery_canary_runner_v2','SELECT,INSERT,UPDATE,DELETE') ok`)).rows[0].ok).toBe(false);
  for(const fn of ['discovery_canary_runner_prepare_v2(uuid)','discovery_canary_runner_finish_v2(uuid,uuid,boolean)'])expect((await db.query<{ok:boolean}>(`select has_function_privilege('${role}','public.${fn}','execute') ok`)).rows[0].ok).toBe(false);
 }
 const rows=(await db.query<{prosecdef:boolean;proconfig:string[]}>('select prosecdef,proconfig from pg_proc where proname in (\'discovery_canary_runner_prepare_v2\',\'discovery_canary_runner_finish_v2\')')).rows;expect(rows).toHaveLength(2);for(const r of rows){expect(r.prosecdef).toBe(true);expect(r.proconfig).toContain('search_path=public, pg_temp');}
});
it.each([
 'update discovery_canary_runner_v1 set enabled=true',
 'update discovery_canary_runner_v1 set used_at=null',
 'update discovery_canary_runner_v1 set disabled_at=null,enabled=true',
 'update discovery_canary_runner_v1 set prepared=false,run_id=null',
 "update discovery_canary_runs_v1 set status='completed'",
 'update discovery_canary_runs_v1 set accepted_count=1',
 'update discovery_canary_runs_v1 set closed_at=null',
 "update discovery_canary_runs_v1 set status='active',closed_at=null",
 'delete from discovery_canary_expectations_v1 where identity_class=\'anonymous\'',
 "update discovery_canary_expectations_v1 set accepted_at=now() where identity_class='anonymous'",
 'update analytics_settings set ingest_enabled=true',
 "update discovery_ingestion_origins_v1 set collection_allowed=true where environment='production'",
 "update discovery_ingestion_origins_v1 set canary_run_id=(select run_id from discovery_canary_runner_v1 where id) where environment='preview'",
 "update discovery_ingestion_origins_v1 set canary_expires_at=now() where environment='preview'",
 "update discovery_ingestion_origins_v1 set enabled=false where environment='preview'",
 'update discovery_canary_runner_v2 set enabled=false,disabled_at=now()',
 'update discovery_canary_runner_v2 set used_at=now()',
])('exact historical/config precondition refuses deviation: %s',async sql=>{
 await db.exec('begin');try{await db.exec(sql);await expect(prepare()).rejects.toThrow();}finally{await db.exec('rollback');}expect(await historical()).toEqual(audit);
});
it('null/nonstaff identity, extra historical run and any discovery event refuse',async()=>{
 await expect(prepare(null)).rejects.toThrow();await expect(prepare(other)).rejects.toThrow();
 for(const sql of [
 "insert into discovery_canary_runs_v1(origin_id,expires_at,status,closed_at) select origin_id,clock_timestamp()+interval '5 minutes','aborted',clock_timestamp() from discovery_canary_runs_v1 limit 1",
 `insert into discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,session_id,environment,traffic_class) values(gen_random_uuid(),'card_open','directory','${biz}','home_rail',0,gen_random_uuid(),'preview','public')`
 ]){await db.exec('begin');try{await db.exec(sql);await expect(prepare()).rejects.toThrow();}finally{await db.exec('rollback');}}
});
it.each([true,false])('explicit abort/incomplete finish %s permanently disables v2 and preserves v1',async abort=>{
 await db.exec('begin');try{const r=await prepare();expect(await finish(r,abort)).toEqual({status:'aborted',accepted:0,max:2,disabled:true});expect(await finish(r,abort)).toMatchObject({status:'aborted'});expect(await historical()).toEqual(audit);await db.exec(migration());expect((await db.query('select enabled from discovery_canary_runner_v2')).rows[0]).toEqual({enabled:false});}finally{await db.exec('rollback');}
});
let run:Run;
it.each([null,'v1'])('two v2 accepts plus normal/other-canary %s row forces abort',async extra=>{
 await db.exec('begin');
 try{
  const r=await prepare();const oid=(await db.query<{id:string}>("select id from discovery_ingestion_origins_v1 where environment='preview'")).rows[0].id;
  for(const [e,uid] of [[r.anonymous,null],[r.authenticated,staff]])await db.query('select discovery_ingest_service_v1($1,$2,false,$3::jsonb)',[oid,uid,JSON.stringify([e])]);
  await db.query("insert into discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,session_id,environment,traffic_class,canary_run_id) values(gen_random_uuid(),'card_open','directory',$1,'home_rail',0,gen_random_uuid(),'preview','public',$2)",[biz,extra?v1.run_id:null]);
  expect(await finish(r)).toMatchObject({status:'aborted',accepted:2,disabled:true});expect(await historical()).toEqual(audit);
 }finally{await db.exec('rollback');}
});
it('v2 creates exactly one new 300s run/two expectations, canonical selection and v1 unchanged',async()=>{
 run=await prepare();expect(Object.keys(run).sort()).toEqual(['anonymous','authenticated','expires_at','run_id']);expect(run.run_id).not.toBe(v1.run_id);expect(run.anonymous.event_key).not.toBe(v1.anonymous.event_key);expect(run.authenticated.event_key).not.toBe(v1.authenticated.event_key);expect(run.anonymous.entity_id).toBe(biz);expect(run.authenticated.entity_id).toBe(biz2);expect(JSON.stringify(run)).not.toContain(staff);
 expect((await db.query('select count(*)::int n from discovery_canary_runs_v1')).rows[0]).toEqual({n:2});expect((await db.query('select count(*)::int n from discovery_canary_expectations_v1')).rows[0]).toEqual({n:4});expect((await db.query<{ttl:number}>('select extract(epoch from expires_at-created_at)::float ttl from discovery_canary_runs_v1 where id=$1',[run.run_id])).rows[0].ttl).toBeLessThanOrEqual(300);expect(await historical()).toEqual(audit);await expect(prepare()).rejects.toThrow();
});
it('same-user/run required; completion clears pointers first, preserves v1 and idempotently disables',async()=>{
 await expect(finish(run,false,other)).rejects.toThrow();await expect(finish({...run,run_id:v1.run_id})).rejects.toThrow();
 const oid=(await db.query<{id:string}>("select id from discovery_ingestion_origins_v1 where environment='preview'")).rows[0].id;
 for(const [e,uid] of [[run.anonymous,null],[run.authenticated,staff]])await db.query('select discovery_ingest_service_v1($1,$2,false,$3::jsonb)',[oid,uid,JSON.stringify([e])]);
 await db.exec(`create function assert_v2_closed_fixture() returns trigger language plpgsql as $$ begin if exists(select 1 from discovery_ingestion_origins_v1 where canary_run_id is not null) then raise exception 'not closed first';end if;return new;end $$;create trigger assert_v2_closed_fixture before update on discovery_canary_runner_v2 for each row execute function assert_v2_closed_fixture();`);
 const result=await finish(run);expect(result).toEqual({status:'completed',accepted:2,max:2,disabled:true});expect(await finish(run)).toEqual(result);expect(await historical()).toEqual(audit);await db.exec(migration());await expect(prepare()).rejects.toThrow();expect((await db.query('select count(*)::int n from discovery_events_v1 where canary_run_id is null')).rows[0]).toEqual({n:0});
});
it('temporary edge adapter retired; retained v2 SQL never writes v1 runner/audit',()=>{
 expect(existsSync('supabase/functions/_shared/canaryRunnerService.ts')).toBe(false);
 expect(migration()).not.toMatch(/(?:UPDATE|DELETE FROM|INSERT INTO) public\.discovery_canary_runner_v1/i);
});
