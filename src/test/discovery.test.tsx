import { beforeEach,describe,it,expect,vi } from "vitest";
import { render,screen,fireEvent,waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { UserLocationProvider,ALL_LOCATIONS } from "@/hooks/useUserLocation";
import { MODULES,POLICY_VERSION,type DiscoveryItem } from "@/lib/discovery/types";
import { lexicalScore,rankItems,composeHighlights } from "@/lib/discovery/ranking";
import { mapDiscoveryItem,fetchDiscoveryModule,discover,discoveryBrowseHref } from "@/lib/discovery/service";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";
const api=vi.hoisted(()=>({rpc:vi.fn(),gate:vi.fn(),suggest:vi.fn()}));
vi.mock("@/integrations/supabase/client",()=>({supabase:{rpc:api.rpc}}));
vi.mock("@/lib/marketplace/launch",()=>({fetchMarketplaceLaunchStatus:api.gate}));
vi.mock("@/lib/search/suggest",()=>({suggest:api.suggest}));
const local={city:"Springfield",state:"IL",citySlug:"springfield-il",label:"Springfield, IL"};
const fixture=(module:typeof MODULES[number],id="1",paid=false):DiscoveryItem=>({...mapDiscoveryItem(module,{id,title:"Food",name:"Food",slug:`real-${id}`,category:"food",city:"Springfield",state:"IL",published_at:"2026-11-01",is_sponsored:paid},true),score:1});
beforeEach(()=>{vi.clearAllMocks();localStorage.clear();api.gate.mockResolvedValue({public_enabled:true});api.rpc.mockImplementation(()=>({abortSignal(){return this;},then(resolve:(r:unknown)=>unknown){return Promise.resolve({data:[],error:null}).then(resolve);}}));});
it("all eight map stable IDs and canonical URLs without provider/private identity",()=>{
 for(const module of MODULES){const item=fixture(module);expect(item.id).toBe("1");expect(item.policyVersion).toBe(POLICY_VERSION);expect(item.href).toBe(module==="marketplace" ? "/marketplace/listing/1" : module==="tv" ? "/videos/real-1" : module==="news" ? "/news/food/real-1" : `/${module}/real-1`);}
});
it("exact/prefix/title tokens/bag rank; freshness and locality cannot rescue nonsense",()=>{
 expect([lexicalScore("FOOD!","",null,[],"food"),lexicalScore("Food guide","",null,[],"food"),lexicalScore("Guide food","",null,[],"food"),lexicalScore("Guide","food",null,[],"food")]).toEqual([400,300,200,100]);
 expect(rankItems([fixture("news")],"zzzzunmatched8462")).toEqual([]);
});
it("balanced sparse slate caps modules, canonical duplicates and paid slots deterministically",()=>{
 const items=MODULES.flatMap(m=>[fixture(m,"1"),fixture(m,"2"),fixture(m,"3"),fixture(m,"4",true)]);
 const slate=composeHighlights(items);expect(composeHighlights(items)).toEqual(slate);
 for(const m of MODULES)expect(slate.filter(x=>x.module===m && x.sponsorship==="organic").length).toBeLessThanOrEqual(2);
 expect(slate.filter(x=>x.sponsorship!=="organic")).toHaveLength(1);
 expect(new Set(slate.map(x=>x.href)).size).toBe(slate.length);
 const sparse=composeHighlights([fixture("directory","1"),fixture("directory","2"),fixture("news","3")]);expect(sparse.map(x=>x.module)).toEqual(["directory","news","directory"]);
 expect(composeHighlights([])).toEqual([]);
});
it("Marketplace gate returns no public candidates or RPC even to staff",async()=>{
 api.gate.mockResolvedValue({public_enabled:false,viewer_is_staff:true});expect(await fetchDiscoveryModule("marketplace",{query:"Food",location:local})).toMatchObject({kind:"gated",total:0,items:[]});expect(api.rpc).not.toHaveBeenCalled();
});
it("final paid boundary avoids adjacent TV while preserving organic caps, disclosure and determinism",()=>{
 const items=[fixture("directory","d1"),fixture("directory","d2"),fixture("news","n1"),fixture("tv","t1"),fixture("tv","t2"),fixture("tv","paid",true)];
 const slate=composeHighlights(items);
 expect(slate).toHaveLength(6);
 expect(slate.at(-1)?.sponsorship).toBe("sponsored");
 expect(slate.at(-1)?.id).toBe("paid");
 expect(slate.slice(1).every((item,i)=>item.module!==slate[i].module)).toBe(true);
 expect(slate.filter(x=>x.module==="tv" && x.sponsorship==="organic")).toHaveLength(2);
 expect(composeHighlights([...items].reverse())).toEqual(slate);
});
it("single-module sparse supply keeps its two organic cards and one disclosed paid slot",()=>{
 const slate=composeHighlights([fixture("tv","1"),fixture("tv","2"),fixture("tv","3"),fixture("tv","paid",true)]);
 expect(slate.map(x=>x.module)).toEqual(["tv","tv","tv"]);
 expect(slate.filter(x=>x.sponsorship==="organic")).toHaveLength(2);
 expect(slate.filter(x=>x.sponsorship!=="organic")).toHaveLength(1);
 expect(slate.at(-1)?.id).toBe("paid");
});
it("sparse multi-module supply never forces adjacency just to fill an organic quota",()=>{
 const slate=composeHighlights([fixture("tv","1"),fixture("tv","2"),fixture("news","n"),fixture("tv","paid",true)]);
 expect(slate.slice(1).every((item,i)=>item.module!==slate[i].module)).toBe(true);
 expect(slate.map(x=>x.module)).toEqual(["tv","news","tv"]);
 expect(slate.at(-1)?.sponsorship).toBe("sponsored");
});
it("structured pair, keywords and pagination reach server before limiting",async()=>{
 await fetchDiscoveryModule("jobs",{query:"Chef",location:local,page:2,pageSize:5});expect(api.rpc).toHaveBeenCalledWith("jobs_search_geo_discovery_v2",{_q:"Chef",_city:"Springfield",_state:"IL",_offset:5,_limit:5});
 await fetchDiscoveryModule("tv",{query:"Food",location:local});expect(api.rpc).toHaveBeenLastCalledWith("videos_public_discovery_v2",{_q:"Food",_offset:0,_limit:12});
});
it("exact server totals are not replaced by sample length",async()=>{
 api.rpc.mockResolvedValue({data:[{id:"1",title:"Food",total_count:25}],error:null});const page=await fetchDiscoveryModule("jobs",{query:"Food",location:local,pageSize:5});expect(page).toMatchObject({total:25,hasMore:true});
});
it("partial failure preserves others and a retry recovers",async()=>{
 api.rpc.mockImplementation((name:string)=>Promise.resolve(name.includes("events") ? {error:{message:"offline"},data:null} : {data:[{id:"1",title:"Food",name:"Food",total_count:1}],error:null}));
 const result=await discover({query:"Food",location:local});expect(result.find(r=>r.module==="events")?.error).toBeDefined();expect(result.find(r=>r.module==="jobs")?.page?.items).toHaveLength(1);
 api.rpc.mockResolvedValue({data:[],error:null});expect(await fetchDiscoveryModule("events",{query:"Food",location:local})).toMatchObject({kind:"ready",total:0});
});
it("module handoffs preserve supported q and geography including registered News slug",()=>{
 const jobs=new URL(discoveryBrowseHref("jobs",local,"Chef"),"https://local.invalid");expect(jobs.searchParams.get("q")).toBe("Chef");expect(jobs.searchParams.get("city")).toBe("Springfield");expect(jobs.searchParams.get("state")).toBe("IL");
 expect(discoveryBrowseHref("news",local,"Food")).toContain("city=springfield-il");expect(discoveryBrowseHref("tv",local,"Food")).toBe("/videos?q=Food");
});
it("async suggestions arrive without second keystroke; stale requests cannot win",async()=>{
 let oldResolve:(v:unknown)=>void=()=>{};
 api.suggest.mockImplementation((q:{q:string})=>q.q==="old" ? new Promise(resolve=>{oldResolve=resolve;}) : Promise.resolve([{id:"new",title:"New item",section:"jobs",href:"/jobs/new"}]));
 function Harness(){const [value,setValue]=useState("");return <SearchAutocomplete value={value} onChange={setValue} renderInput={({onChange,...props})=><input {...props} aria-label="query" onChange={e=>onChange(e.target.value)}/>}/>;}
 render(<MemoryRouter><UserLocationProvider><Harness/></UserLocationProvider></MemoryRouter>);const input=screen.getByRole("textbox");fireEvent.focus(input);fireEvent.change(input,{target:{value:"old"}});await waitFor(()=>expect(api.suggest).toHaveBeenCalled());fireEvent.change(input,{target:{value:"new"}});expect(await screen.findByText("New item")).toBeInTheDocument();oldResolve([{id:"old",title:"Old item",section:"jobs",href:"/jobs/old"}]);await new Promise(r=>setTimeout(r,20));expect(screen.queryByText("Old item")).toBeNull();
});
import { useState } from "react";
