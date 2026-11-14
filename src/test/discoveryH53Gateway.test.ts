import { it,expect,vi } from 'vitest';
import { canaryOpen,createGateway,type OriginConfig } from '../../supabase/functions/ingest-discovery-events/gateway';
const id='53000000-0000-4000-8000-000000000001';
const config:OriginConfig={id,origin:'https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app',environment:'preview',enabled:true,collection_allowed:false,canary_run_id:id,canary_expires_at:new Date(Date.now()+300000).toISOString()};
const e={schema_version:1,event_key:id,event_name:'card_impression',module:'directory',entity_id:id,surface:'home_rail',slot:0,request_id:id,ranking_policy_version:'discovery-h2.1',session_id:id,location_scope:'none',query_present:false,query_len_bucket:'none',client_ts:Date.now()};
const req=(origin=config.origin,auth=false)=>new Request('https://fixture.invalid',{method:'POST',headers:{Origin:origin,...(auth?{Authorization:'Bearer fixture-token'}:{})},body:JSON.stringify({events:[e]})});
it('Edge allows only unexpired exact preview canary while live remains false; identity derived',async()=>{
 const ingest=vi.fn(async()=>({accepted:1}));const h=createGateway({origin:async()=>config,user:async()=>({id}),ingest});
 await h(req());await h(req(config.origin,true));expect(ingest.mock.calls).toEqual([[id,null,false,[e]],[id,id,false,[e]]]);expect(config.collection_allowed).toBe(false);
});
it.each([
 {...config,canary_expires_at:new Date(Date.now()-1).toISOString()},
 {...config,canary_expires_at:null},
 {...config,canary_expires_at:'invalid'},
 {...config,environment:'production',origin:'https://desiheraldusa.lovable.app'},
 {...config,origin:'https://desiheraldusa.lovable.app.evil.invalid'},
])('stale/production/lookalike canary cannot invoke ingestion even stale live flag',async c=>{
 expect(canaryOpen(c)).toBe(false);const ingest=vi.fn();const h=createGateway({origin:async()=>({...c,collection_allowed:true}),user:async()=>null,ingest});
 const r=await h(req(c.origin));expect(await r.json()).toMatchObject({disabled:true,accepted:0});expect(ingest).not.toHaveBeenCalled();
});
it('short canary has bounded per-isolate origin friction at 60/min, not DDoS protection',async()=>{
 const ingest=vi.fn(async()=>({accepted:0,rejected:1}));const h=createGateway({origin:async()=>config,user:async()=>null,ingest});
 for(let i=0;i<60;i++)expect((await h(req())).status).toBe(200);expect((await h(req())).status).toBe(429);expect(ingest).toHaveBeenCalledTimes(60);
});
