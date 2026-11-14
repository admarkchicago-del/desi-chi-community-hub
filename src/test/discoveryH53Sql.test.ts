import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, it, expect } from 'vitest';
const db=new PGlite();
const origin='52000000-0000-4000-8000-000000000001',prod='52000000-0000-4000-8000-000000000002';
const biz='53000000-0000-4000-8000-000000000001',other='53000000-0000-4000-8000-000000000002',staff='53000000-0000-4000-8000-000000000003';
type Event=Record<string,unknown>;
type Run={run_id:string;events:Event[]};
const sqlPath='drizzle/migrations/0025_discovery_preview_canary_v1.sql';
const begin=async(oid=origin,ttl=300,uid:string|null=staff,entity=biz)=>(await db.query<{r:Run}>('select discovery_canary_begin_v1($1,$2,$3,$2,$4,$5,$6) r',[oid,'directory',entity,other,uid,ttl])).rows[0].r;
const ingest=async(events:Event[],uid:string|null=null,oid=origin)=>(await db.query<{r:{accepted:number;duplicates:number;rejected:number;disabled:boolean}}>('select discovery_ingest_service_v1($1,$2,false,$3::jsonb) r',[oid,uid,JSON.stringify(events)])).rows[0].r;
const close=async(id:string,abort=false)=>(await db.query<{r:{status:string;accepted:number}}>('select discovery_canary_close_v1($1,$2) r',[id,abort])).rows[0].r;
const legs=(r:Run)=>{
 const anon=r.events.find(e=>e.event_name==='card_impression'),auth=r.events.find(e=>e.event_name==='card_open');
 if(!anon||!auth)throw new Error('Missing declared canary legs');
 return {anon,auth};
};
beforeAll(async()=>{
 for(const name of ['discoveryCanonical','savesCanonical','h5Canonical','mediaCanonical']) await db.exec(readFileSync(`src/test/fixtures/${name}.sql`,'utf8'));
 const journal=JSON.parse(readFileSync('drizzle/migrations/meta/_journal.json','utf8'));
 for(const e of journal.entries) await db.exec(readFileSync(`drizzle/migrations/${e.tag}.sql`,'utf8'));
 await db.exec(readFileSync(sqlPath,'utf8'));
 await db.exec(`insert into businesses(id,name,slug,status) values('${biz}','Fixture','fixture53','published'),('${other}','Fixture2','fixture532','published'); insert into user_roles(user_id,role) values('${staff}','admin'); set test.uid='${staff}';`);
},60000);
afterAll(()=>db.close());
it('full 0000–0025 chain and rerun leave global false, no run and both origins blocked',async()=>{
 expect((await db.query('select ingest_enabled from analytics_settings')).rows).toEqual([{ingest_enabled:false}]);
 expect((await db.query('select collection_allowed,canary_run_id from discovery_ingestion_origins_v1')).rows).toEqual([{collection_allowed:false,canary_run_id:null},{collection_allowed:false,canary_run_id:null}]);
 expect((await db.query('select count(*)::int n from discovery_canary_runs_v1')).rows[0]).toEqual({n:0});
});
it('browser denied all control/ingestion and private table grants; service paths pinned',async()=>{
 const fns=['discovery_canary_begin_v1(uuid,text,uuid,text,uuid,uuid,integer)','discovery_canary_close_v1(uuid,boolean)','discovery_canary_abort_v1(uuid)','discovery_ingest_service_v1(uuid,uuid,boolean,jsonb)','discovery_track_v1(jsonb)'];
 for(const role of ['anon','authenticated']) for(const fn of fns) expect((await db.query<{ok:boolean}>(`select has_function_privilege('${role}','public.${fn}','execute') ok`)).rows[0].ok).toBe(false);
 for(const role of ['anon','authenticated']) for(const table of ['discovery_canary_runs_v1','discovery_canary_expectations_v1']) expect((await db.query<{ok:boolean}>(`select has_table_privilege('${role}','${table}','select') ok`)).rows[0].ok).toBe(false);
 for(const fn of fns.slice(0,4)) expect((await db.query<{ok:boolean}>(`select has_function_privilege('service_role','public.${fn}','execute') ok`)).rows[0].ok).toBe(true);
 const rows=(await db.query<{prosecdef:boolean;proconfig:string[]}>('select prosecdef,proconfig from pg_proc where proname in (\'discovery_canary_begin_v1\',\'discovery_canary_close_v1\',\'discovery_canary_abort_v1\',\'discovery_ingest_service_v1\')')).rows;
 expect(rows).toHaveLength(4);for(const r of rows){expect(r.prosecdef).toBe(true);expect(r.proconfig).toContain('search_path=public, pg_temp');}
});
it('begin refuses production, invalid TTL, identity, eligibility and enabled live switch',async()=>{
 for(const args of [[prod,300,staff,biz],[origin,601,staff,biz],[origin,0,staff,biz],[origin,300,null,biz],[origin,300,other,biz],[origin,300,staff,staff]] as const) await expect(begin(...args)).rejects.toThrow();
 await db.exec('update analytics_settings set ingest_enabled=true');await expect(begin()).rejects.toThrow();await db.exec('update analytics_settings set ingest_enabled=false');
});
it('server generates exactly anonymous impression/authenticated open; overlap refused; global stays false',async()=>{
 const r=await begin();const {anon,auth}=legs(r);expect(r.events).toHaveLength(2);expect(anon.event_name).toBe('card_impression');expect(auth.event_name).toBe('card_open');expect(anon.event_key).not.toBe(auth.event_key);
 await expect(begin()).rejects.toThrow();expect((await db.query('select ingest_enabled from analytics_settings')).rows[0]).toEqual({ingest_enabled:false});await close(r.run_id);
});
it('every changed fingerprint/identity/random event rejected without consuming expectations; production blocked',async()=>{
 const r=await begin();const {anon,auth}=legs(r);
 for(const [key,value] of Object.entries({...anon,event_key:staff,event_name:'card_open',entity_id:other,surface:'search_results',slot:3,session_id:staff,request_id:staff,ranking_policy_version:null,location_scope:'city',query_present:true,query_len_bucket:'short',client_ts:Number(anon.client_ts)+1,module:'news'})) {
  if(value===anon[key])continue;
  const patch={...anon,[key]:value};if(key==='query_present')patch.query_len_bucket='short';if(key==='query_len_bucket')patch.query_present=true;
  expect(await ingest([patch])).toMatchObject({accepted:0,rejected:1});
 }
 expect(await ingest([anon],staff)).toMatchObject({accepted:0,rejected:1});expect(await ingest([auth])).toMatchObject({accepted:0,rejected:1});expect(await ingest([anon],null,prod)).toMatchObject({disabled:true,accepted:0});
 expect((await db.query('select accepted_count from discovery_canary_runs_v1 where id=$1',[r.run_id])).rows[0]).toEqual({accepted_count:0});await close(r.run_id,true);
});
it('concurrent submissions serialize to max two; exact duplicates idempotent; summary excludes canary',async()=>{
 const r=await begin();const {anon,auth}=legs(r);
 const results=await Promise.all([ingest([anon]),ingest([auth],staff),ingest([anon]),ingest([auth],staff)]);
 expect(results.reduce((n,x)=>n+x.accepted,0)).toBe(2);expect(results.reduce((n,x)=>n+x.duplicates,0)).toBe(2);
 expect((await db.query('select count(*)::int n from discovery_events_v1 where canary_run_id=$1',[r.run_id])).rows[0]).toEqual({n:2});
 expect((await db.query('select * from discovery_measurement_summary_v1(7)')).rows).toEqual([]);
 expect((await db.query('select environment,traffic_class,user_id from discovery_events_v1 order by slot')).rows).toEqual([{environment:'preview',traffic_class:'public',user_id:null},{environment:'preview',traffic_class:'internal',user_id:staff}]);
 expect(await close(r.run_id)).toMatchObject({status:'completed',accepted:2});expect(await ingest([anon])).toMatchObject({disabled:true,accepted:0});
});
it('DB expiry fails closed even stale origin flags; abort clears origin; close is idempotent',async()=>{
 const r=await begin(origin,1);await db.exec('select pg_sleep(1.1)');expect(await ingest([legs(r).anon])).toMatchObject({disabled:true,accepted:0});
 await db.query('select discovery_canary_abort_v1($1)',[r.run_id]);expect(await close(r.run_id)).toMatchObject({status:'aborted'});expect((await db.query('select canary_run_id,canary_expires_at,collection_allowed from discovery_ingestion_origins_v1 where id=$1',[origin])).rows[0]).toEqual({canary_run_id:null,canary_expires_at:null,collection_allowed:false});
});
it('retention preserves audit rows and staff readiness separates canary and normal totals without identity output',async()=>{
 await db.exec('select discovery_events_retention_v1()');
 const r=(await db.query<{r:Record<string,unknown>}>('select discovery_ingestion_readiness_v1() r')).rows[0].r;expect(r.normal_events).toBe(0);expect(r.canary_events).toBe(2);expect(JSON.stringify(r)).not.toContain(staff);
});
it('strict event validation still rejects extra PII and schema mutation inside canary mode',async()=>{
 const r=await begin();const {anon}=legs(r);
 for(const patch of [{schema_version:null},{schema_version:2},{title:'fixture private'},{user_id:staff},{event_name:'save_set'}]) await expect(ingest([{...anon,...patch}])).rejects.toThrow();
 await expect(ingest(Array.from({length:26},()=>anon))).rejects.toThrow();
 expect((await db.query('select accepted_count from discovery_canary_runs_v1 where id=$1',[r.run_id])).rows[0]).toEqual({accepted_count:0});await close(r.run_id,true);
});
it('canonical eligibility is rechecked after declaration; changing inventory only in fixture rejects both legs',async()=>{
 const r=await begin();const {anon,auth}=legs(r);await db.exec(`update businesses set status='draft' where id in ('${biz}','${other}')`);
 expect(await ingest([anon])).toMatchObject({accepted:0,rejected:1});expect(await ingest([auth],staff)).toMatchObject({accepted:0,rejected:1});
 await close(r.run_id,true);await db.exec(`update businesses set status='published' where id in ('${biz}','${other}')`);
});
it('unexpected traffic cannot consume max; normal quota counts ignore retained canary rows',async()=>{
 const r=await begin();const {anon}=legs(r);
 expect(await ingest(Array.from({length:25},()=>({...anon,event_key:staff})))).toMatchObject({accepted:0,rejected:25});
 expect(await close(r.run_id)).toMatchObject({status:'closed',accepted:0});
 const definition=(await db.query<{d:string}>("select pg_get_functiondef('discovery_ingest_live_service_v1(uuid,uuid,boolean,jsonb)'::regprocedure) d")).rows[0].d;
 expect(definition.match(/WHERE canary_run_id IS NULL AND/g)).toHaveLength(3);
});
