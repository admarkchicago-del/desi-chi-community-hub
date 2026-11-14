import { supabase } from "@/integrations/supabase/client";
import { fetchMarketplaceLaunchStatus } from "@/lib/marketplace/launch";
import { homeBrowseHref, homeGeo, type HomeModule } from "@/lib/home/discovery";
import { resolveHomeNewsLocation } from "@/lib/home/newsLocation";
import { newsArticlePath } from "@/lib/news/public";
import { reelHref } from "@/lib/reels/api";
import { videoHref } from "@/lib/videos/api";
import { MODULES, POLICY_VERSION, type DiscoveryItem, type DiscoveryPage, type DiscoveryRequest } from "./types";
import { rankItems } from "./ranking";
export type PublicRow = Record<string, unknown>;
const text = (r: PublicRow,k:string): string | null => typeof r[k] === "string" ? r[k] as string : null;
const strings = (v:unknown): string[] => Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
const safe = (s:string | null) => (s || "").replace(/<[^>]*>/g," ").trim();
export function mapDiscoveryItem(module:HomeModule,r:PublicRow,local=false): DiscoveryItem {
  const id=text(r,"id") || "", slug=text(r,"slug"), title=text(r,module==="directory" ? "name" : "title") || "Untitled";
  const summary=safe(text(r,"summary") || text(r,"short_description") || text(r,"description") || text(r,"excerpt") || text(r,"caption") || text(r,"subheadline"));
  const category=text(r,"category_name") || text(r,"category") || text(r,"category_slug");
  const city=text(r,"city") || text(r,"city_name"), state=text(r,"state") || text(r,"state_code");
  const remote=r.location_mode==="remote" || r.is_virtual===true || r.work_mode==="remote";
  const scope=module==="tv" ? "national" : remote ? "remote" : city || state ? "local" : "national";
  const href=module==="news" ? newsArticlePath({category:text(r,"category"),slug:slug || id}) : module==="reels" ? reelHref({id,slug}) : module==="tv" ? videoHref({id,slug}) : module==="marketplace" ? `/marketplace/listing/${id}` : `/${module}/${slug || id}`;
  const paid=r.content_class==="sponsored" || r.is_sponsored===true;
  const promoted=r.is_promoted===true || r.placement==="promoted";
  const rawDate=text(r,module==="events" ? "starts_at" : module==="jobs" ? "posted_at" : "published_at") || (module==="marketplace" ? text(r,"created_at") : null);
  return {module,id,href,title,summary,category,tags:strings(r.tags || r.hashtags),city,state,scope,date:rawDate && Number.isFinite(Date.parse(rawDate)) ? rawDate : null,
    image:text(r,"cover_image") || text(r,"image") || text(r,"thumbnail") || text(r,"logo") || text(r,"employer_logo") || strings(r.images)[0] || null,imagePath:text(r,"thumbnail_path"),
    sponsorship:paid ? "sponsored" : promoted ? "promoted" : "organic",sponsorLabel:text(r,"sponsor_label"),editorial:r.editorial_pick===true || (module==="news" && r.is_featured===true && !paid),
    moduleScore:typeof r.relevance==="number" ? r.relevance : 0,score:0,evidence:local && scope!=="national" && !remote ? ["Selected locality"] : scope==="remote" ? ["Remote opportunity"] : ["Across the community"],policyVersion:POLICY_VERSION};
}
export function discoveryBrowseHref(module:HomeModule,location:DiscoveryRequest["location"],query:string) {
  // The native reel feed supports geography but not keyword URL search.
  if(module==="reels" && query.trim()) {
    const params=new URLSearchParams({q:query.trim(),module:"reels"});
    const geo=homeGeo(location);if(geo.city)params.set("city",geo.city);if(geo.state)params.set("state",geo.state);
    return `/search?${params}`;
  }
  const url=new URL(homeBrowseHref(module,location),"https://local.invalid");
  if(query.trim()) url.searchParams.set("q",query.trim());
  return url.pathname+url.search;
}
const names:Record<HomeModule,string>={directory:"search_businesses_discovery_v2",marketplace:"marketplace_search_discovery_v2",news:"news_public_search_discovery_v2",reels:"reels_public_search_discovery_v2",tv:"videos_public_discovery_v2",events:"events_search_discovery_v2",jobs:"jobs_search_geo_discovery_v2",deals:"deals_search_discovery_v2"};
export async function fetchDiscoveryModule(module:HomeModule,request:DiscoveryRequest,signal?:AbortSignal):Promise<DiscoveryPage> {
  const page=Math.max(1,request.page || 1), size=Math.min(50,Math.max(1,request.pageSize || 12));
  const requestId=crypto.randomUUID();
  let location=request.location;
  if(module==="news") { const resolved=await resolveHomeNewsLocation(location); if(!resolved) return {kind:"location",message:"Choose a registered city to search News.",items:[],total:0,hasMore:false,browseHref:"/news/search",requestId,policyVersion:POLICY_VERSION}; location=resolved; }
  const browseHref=discoveryBrowseHref(module,location,request.query);
  if(module==="marketplace") { const gate=await fetchMarketplaceLaunchStatus({throwOnError:true}); if(!gate.public_enabled) return {kind:"gated",message:gate.state==="paused" ? "Marketplace is temporarily unavailable." : "Marketplace is opening soon.",items:[],total:0,hasMore:false,browseHref,requestId,policyVersion:POLICY_VERSION}; }
  const geo=homeGeo(location);
  const args:Record<string,unknown>={_q:request.query.trim() || null};
  if(module!=="tv") { args._city=module==="news" ? location.citySlug || null : geo.city || null; args._state=geo.state || null; }
  if(["marketplace","events","deals"].includes(module)) { args._page=page; args._page_size=size; } else {args._limit=size;args._offset=(page-1)*size;}
  if(module==="events") {args._when="upcoming";args._include_virtual=!geo.city && !geo.state;}
  // Only versioned public RPCs, never inventory or workspace tables.
  const client=supabase as unknown as {rpc:(name:string,args:Record<string,unknown>)=> import("@/lib/rpcCall").RpcCall};
  let call=client.rpc(names[module],args);
  if(signal) call=call.abortSignal(signal);
  const {data,error}=await call;
  if(error) throw new Error(error.message || `Unable to load ${module}`);
  const rows=(data || []) as unknown as PublicRow[];
  const rawTotal=rows[0]?.total_count;
  // Empty later pages cannot establish an exact total; never substitute sample length.
  const total=rawTotal!=null && Number.isFinite(Number(rawTotal)) ? Number(rawTotal) : rows.length===0 && page===1 ? 0 : null;
  const items=rankItems(rows.map(r=>mapDiscoveryItem(module,r,Boolean(geo.city || geo.state))),request.query);
  return {kind:"ready",items,total,hasMore:total!==null ? page*size<total : rows.length===size,page,browseHref,requestId,policyVersion:POLICY_VERSION};
}
export async function discover(request:DiscoveryRequest,signal?:AbortSignal) {
  const modules=request.scope && request.scope!=="all" ? [request.scope] : MODULES;
  return Promise.all(modules.map(async module => {try{return {module,page:await fetchDiscoveryModule(module,request,signal)};}catch(error){return {module,error:error instanceof Error ? error : new Error("Request failed")};}}));
}
