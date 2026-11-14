import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
const db = new PGlite();
const origin='52000000-0000-4000-8000-000000000001', prod='52000000-0000-4000-8000-000000000002';
const biz='20000000-0000-4000-8000-000000000001', owner='20000000-0000-4000-8000-000000000002', staff='20000000-0000-4000-8000-000000000003', session='20000000-0000-4000-8000-000000000004';
let seq=0;
const ev=(extra:Record<string,unknown>={})=>({schema_version:1,event_key:`50000000-0000-4000-8000-${String(++seq).padStart(12,'0')}`,event_name:'card_open',module:'directory',entity_id:biz,surface:'home_rail',slot:0,session_id:session,request_id:null,ranking_policy_version:null,location_scope:'none',query_present:false,query_len_bucket:'none',client_ts:Date.now(),...extra});
const ingest=async(events:unknown, uid:string|null=null, oid=origin, bot=false)=>(await db.query<{r:{accepted:number;rejected:number;duplicates:number;disabled:boolean}}>('select discovery_ingest_service_v1($1::uuid,$2::uuid,$3,$4::jsonb) r',[oid,uid,bot,JSON.stringify(events)])).rows[0].r;
const count=async()=>(await db.query<{n:number}>('select count(*)::int n from discovery_events_v1')).rows[0].n;
beforeAll(async()=>{
 for(const fixture of ['discoveryCanonical','savesCanonical','h5Canonical','mediaCanonical']) await db.exec(readFileSync(`src/test/fixtures/${fixture}.sql`,'utf8'));
 const journal=JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json','utf8'));
 for(const e of journal.entries) await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`,'utf8'));
 await db.exec(readFileSync('drizzle/migrations/0023_discovery_ingestion_gateway_v1.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0024_discovery_ingestion_schema_null_guard.sql','utf8'));
 await db.exec(`insert into businesses(id,owner_id,name,slug,status) values('${biz}','${owner}','Fixture','fixture','published'); insert into user_roles(user_id,role) values('${staff}','admin'); set test.uid='';`);
},60000);
afterAll(()=>db.close());
it('full chain plus 0023 rerun stays disabled and exact two origins are blocked',async()=>{
 expect(await ingest([ev()])).toEqual({disabled:true,accepted:0,rejected:0,duplicates:0}); expect(await count()).toBe(0);
 expect((await db.query('select origin,environment,enabled,collection_allowed from discovery_ingestion_origins_v1 order by environment')).rows).toEqual([
 {origin:'https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app',environment:'preview',enabled:true,collection_allowed:false},
 {origin:'https://desiheraldusa.lovable.app',environment:'production',enabled:true,collection_allowed:false}]);
 expect((await db.query('select convalidated from pg_constraint where conname=\'discovery_events_v1_event_name_check\'')).rows).toEqual([{convalidated:true}]);
});
it('anon/auth cannot execute either ingestion or read tables; service only with pinned search_path',async()=>{
 for(const role of ['anon','authenticated']) {
  for(const fn of ['discovery_track_v1(jsonb)','discovery_ingest_service_v1(uuid,uuid,boolean,jsonb)']) expect((await db.query<{ok:boolean}>(`select has_function_privilege('${role}','public.${fn}','EXECUTE') ok`)).rows[0].ok).toBe(false);
  await db.exec(`set role ${role}`); await expect(db.query('select discovery_track_v1(\'[]\')')).rejects.toThrow(); await expect(ingest([ev()])).rejects.toThrow();
  for(const table of ['discovery_ingestion_origins_v1','analytics_settings','discovery_events_v1']) await expect(db.query(`select * from ${table}`)).rejects.toThrow(); await db.exec('reset role');
 }
 expect((await db.query<{ok:boolean}>("select has_function_privilege('service_role','public.discovery_ingest_service_v1(uuid,uuid,boolean,jsonb)','EXECUTE') ok")).rows[0].ok).toBe(true);
 const rows=(await db.query<{prosecdef:boolean;proconfig:string[]}>('select prosecdef,proconfig from pg_proc where proname in (\'discovery_ingest_service_v1\',\'discovery_ingestion_readiness_v1\')')).rows; expect(rows).toHaveLength(2); for(const r of rows){expect(r.prosecdef).toBe(true);expect(r.proconfig).toContain('search_path=public, pg_temp');}
});
it('readiness is staff-only and read-only',async()=>{
 await expect(db.query('select discovery_ingestion_readiness_v1()')).rejects.toThrow(); await db.exec(`set test.uid='${owner}'`); await expect(db.query('select discovery_ingestion_readiness_v1()')).rejects.toThrow(); await db.exec(`set test.uid='${staff}'`);
 const r=(await db.query<{r:{ingest_enabled:boolean;gateway_ready:boolean;origins:unknown[]}}>('select discovery_ingestion_readiness_v1() r')).rows[0].r; expect(r).toMatchObject({ingest_enabled:false,gateway_ready:true});expect(r.origins).toHaveLength(2);expect(await count()).toBe(0);await db.exec("set test.uid=''");
});
it('synthetic activation only: strict database validation rejects unknown fields, batch 26, null enums and old timestamps',async()=>{
 await db.exec('update analytics_settings set ingest_enabled=true; update discovery_ingestion_origins_v1 set collection_allowed=true');
 for(const patch of [{schema_version:null},{user_id:staff},{query:'private'},{event_name:'save_set'},{event_name:null},{slot:200},{request_id:'bad'},{ranking_policy_version:'private text'},{client_ts:Date.now()-86400001}]) await expect(ingest([ev(patch)])).rejects.toThrow();
 await expect(ingest(Array.from({length:26},()=>ev()))).rejects.toThrow();await expect(ingest({})).rejects.toThrow();expect(await count()).toBe(0);
});
it('service role writes server-derived environment, verified user/staff, heuristic and stable provenance; duplicates exact',async()=>{
 await db.exec('set role service_role'); const e=ev(); expect(await ingest([e,e])).toEqual({disabled:false,accepted:1,rejected:0,duplicates:1}); expect(await ingest([e])).toMatchObject({accepted:0,duplicates:1});
 expect(await ingest([ev()],staff,prod,true)).toMatchObject({accepted:1}); expect(await ingest([ev()],null,prod,true)).toMatchObject({accepted:1});await db.exec('reset role');
 const rows=(await db.query('select environment,user_id,traffic_class,provenance_origin_id from discovery_events_v1 order by environment,traffic_class')).rows;
 expect(rows).toEqual([{environment:'preview',user_id:null,traffic_class:'public',provenance_origin_id:origin},{environment:'production',user_id:null,traffic_class:'bot',provenance_origin_id:prod},{environment:'production',user_id:staff,traffic_class:'internal',provenance_origin_id:prod}]);expect(await count()).toBe(3);
});
it('all eight canonical eligibility checks reject missing entities and origin/global switches stop writes',async()=>{
 const r=await ingest(['directory','marketplace','news','reels','tv','events','jobs','deals'].map(module=>ev({module,entity_id:owner})));expect(r).toMatchObject({accepted:0,rejected:8});
 expect((await ingest([ev()],null,owner)).disabled).toBe(true);
 await db.exec(`update discovery_ingestion_origins_v1 set collection_allowed=false where id='${origin}'`);expect((await ingest([ev()])).disabled).toBe(true); await db.exec(`update discovery_ingestion_origins_v1 set collection_allowed=true where id='${origin}'; update analytics_settings set ingest_enabled=false`);expect((await ingest([ev()])).disabled).toBe(true);expect(await count()).toBe(3);await db.exec('update analytics_settings set ingest_enabled=true');
});
// Bulk boundary fixtures are ONLY in this in-memory DB; no external client exists.
const fill=async(n:number,uid:string|null,sid=session)=>{await db.exec('delete from discovery_events_v1');await db.query(`insert into discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,session_id,environment,traffic_class,user_id,provenance_origin_id) select gen_random_uuid(),'card_open','directory',$1::uuid,'home_rail',0,$2::uuid,'preview','public',$3::uuid,$4::uuid from generate_series(1,$5::int)`,[biz,sid,uid,origin,n]);};
it('session hourly cap: 199 accepts one then refuses; duplicates do not consume quota',async()=>{
 await fill(199,null);const e=ev();expect((await ingest([e,ev()])).accepted).toBe(1);expect(await count()).toBe(200);expect(await ingest([e])).toMatchObject({accepted:0,duplicates:1});
});
it('verified-user hourly cap survives rotating sessions: 499 accepts one then refuses',async()=>{
 await fill(499,owner);expect(await ingest([ev({session_id:staff}),ev({session_id:prod})],owner)).toMatchObject({accepted:1,rejected:1});expect(await count()).toBe(500);
});
it('origin hourly cap survives rotating users/sessions: 9999 accepts one then refuses',async()=>{
 await fill(9999,null);expect(await ingest([ev({session_id:staff}),ev({session_id:prod})],owner)).toMatchObject({accepted:1,rejected:1});expect(await count()).toBe(10000);
 await db.exec('update analytics_settings set ingest_enabled=false; update discovery_ingestion_origins_v1 set collection_allowed=false');expect((await ingest([ev()])).disabled).toBe(true);
});
