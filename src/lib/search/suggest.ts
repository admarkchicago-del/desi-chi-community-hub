import { discover } from "@/lib/discovery/service";
import { composeHighlights } from "@/lib/discovery/ranking";
import type { SearchQuery,SectionValue } from "./grammar";
import type { UserLocation } from "@/hooks/useUserLocation";
export interface Suggestion {id:string;title:string;subtitle?:string;section:SectionValue;href:string;requestId?:string;policyVersion?:string}
export async function suggest(q:SearchQuery,scope:SectionValue="all",limit=8,location?:UserLocation,signal?:AbortSignal):Promise<Suggestion[]> {
  if(q.q.trim().length<2) return [];
  const response=await discover({query:q.q,scope:scope==="videos" ? "tv" : scope,location:location || {city:q.city || "all",state:q.state || "all",label:[q.city,q.state].filter(Boolean).join(", ") || "All locations"},pageSize:scope==="all" ? 2 : limit},signal);
  const items=response.flatMap(r=>r.page?.kind==="ready" ? r.page.items : []);
  return composeHighlights(items,limit).map(item=>({id:`${item.module}:${item.id}`,title:item.title,subtitle:[item.category,item.scope==="national" ? "Across the community" : [item.city,item.state].filter(Boolean).join(", "),item.sponsorship!=="organic" ? item.sponsorship : null].filter(Boolean).join(" · "),section:item.module==="tv" ? "videos" : item.module,href:item.href,requestId:response.find(r=>r.module===item.module)?.page?.requestId,policyVersion:item.policyVersion}));
}
