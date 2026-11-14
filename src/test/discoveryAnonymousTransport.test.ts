import { it, expect, vi } from 'vitest';
import { SupabaseClient } from '@supabase/supabase-js';
import { createIngestionIdentity } from '../../supabase/functions/ingest-discovery-events/identity';
import { createGateway } from '../../supabase/functions/ingest-discovery-events/gateway';
const legacy='fixture-project-anon-jwt',modern='sb_publishable_fixture_project';
const id='54000000-0000-4000-8000-000000000001';
const origin='https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app';
const event={schema_version:1,event_key:id,event_name:'card_impression',module:'directory',entity_id:id,surface:'home_rail',slot:0,session_id:id,request_id:id,ranking_policy_version:'discovery-h2.1',location_scope:'none',query_present:false,query_len_bucket:'none',client_ts:Date.now()};
const config={id,origin,environment:'preview',enabled:true,collection_allowed:false,canary_run_id:id,canary_expires_at:new Date(Date.now()+300000).toISOString()};
it.each([legacy,modern])('actual ephemeral SDK public transport matches trusted key even absent managed key variables: %s',async key=>{
 const verify=vi.fn(async()=>null),ingest=vi.fn(async()=>({accepted:1,rejected:0,duplicates:0,disabled:false}));
 const h=createGateway({origin:async()=>config,user:createIngestionIdentity([undefined,undefined,key],verify),ingest});
 const transport=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{
  const headers=new Headers(init?.headers);expect(headers.get('Authorization')).toBe(`Bearer ${key}`);expect(headers.get('apikey')).toBe(key);headers.set('Origin',origin);
  return h(new Request(input,{...init,headers}));
 });
 const client=new SupabaseClient('https://fixture.invalid',key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:transport}});
 const {data,error}=await client.functions.invoke('ingest-discovery-events',{body:{events:[event]}});
 expect(error).toBeNull();expect(data.accepted).toBe(1);expect(verify).not.toHaveBeenCalled();expect(ingest).toHaveBeenCalledWith(id,null,false,[event]);client.auth.stopAutoRefresh();
});
it('reproduces historical missing public-key environment rejection at first anonymous HTTP 401',async()=>{
 const ingest=vi.fn();const h=createGateway({origin:async()=>config,user:createIngestionIdentity([undefined,undefined],async()=>null),ingest});
 const r=await h(new Request('https://fixture.invalid',{method:'POST',headers:{Origin:origin,Authorization:`Bearer ${legacy}`,apikey:legacy},body:JSON.stringify({events:[event]})}));
 expect(r.status).toBe(401);expect(ingest).not.toHaveBeenCalled();
});
it.each(['arbitrary-token','sb_publishable_attacker','fixture-role-anon-forgery'])('invalid arbitrary bearer remains rejected even matching supplied apikey: %s',async token=>{
 const verify=vi.fn(async()=>null),ingest=vi.fn();const h=createGateway({origin:async()=>config,user:createIngestionIdentity([legacy,modern],verify),ingest});
 const r=await h(new Request('https://fixture.invalid',{method:'POST',headers:{Origin:origin,Authorization:`Bearer ${token}`,apikey:token},body:JSON.stringify({events:[event]})}));
 expect(r.status).toBe(401);expect(verify).toHaveBeenCalledWith(token);expect(ingest).not.toHaveBeenCalled();
});
it('real verified user retains identity, invalid bearer is not downgraded to anonymous',async()=>{
 const verify=vi.fn(async token=>token==='verified-user'?{id}:null);const identify=createIngestionIdentity([legacy],verify);
 expect(await identify('verified-user')).toEqual({id});expect(await identify('invalid')).toBeNull();expect(await identify(legacy)).toEqual({id:null});
});
it('recognized public transport never opens blocked origin collection',async()=>{
 const ingest=vi.fn();const h=createGateway({origin:async()=>({...config,canary_run_id:null,canary_expires_at:null}),user:createIngestionIdentity([legacy],async()=>null),ingest});
 const r=await h(new Request('https://fixture.invalid',{method:'POST',headers:{Origin:origin,Authorization:`Bearer ${legacy}`},body:JSON.stringify({events:[event]})}));
 expect(await r.json()).toMatchObject({disabled:true,accepted:0});expect(ingest).not.toHaveBeenCalled();
});
