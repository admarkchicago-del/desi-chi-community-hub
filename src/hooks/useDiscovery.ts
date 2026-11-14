import { useQueries, useInfiniteQuery } from "@tanstack/react-query";
import { fetchDiscoveryModule } from "@/lib/discovery/service";
import { MODULES, POLICY_VERSION, type DiscoveryRequest } from "@/lib/discovery/types";
import type { HomeModule } from "@/lib/home/discovery";
const key=(module:HomeModule,r:DiscoveryRequest)=>["discovery",POLICY_VERSION,module,r.query,r.location.city,r.location.state,r.location.citySlug ?? null,r.pageSize ?? 12];
export function useDiscovery(request:DiscoveryRequest) {
  const modules=request.scope && request.scope!=="all" ? [request.scope] : MODULES;
  const queries=useQueries({queries:modules.map(module=>({queryKey:[...key(module,request),request.page || 1],queryFn:({signal}:{signal:AbortSignal})=>fetchDiscoveryModule(module,request,signal),retry:false,staleTime:30_000,placeholderData:()=>undefined}))});
  return modules.map((module,i)=>({module,query:queries[i]}));
}
export function useDiscoveryPages(module:HomeModule,request:DiscoveryRequest) {
  return useInfiniteQuery({queryKey:[...key(module,request),"pages"],initialPageParam:1,queryFn:({signal,pageParam})=>fetchDiscoveryModule(module,{...request,page:pageParam},signal),getNextPageParam:page=>page.kind==="ready" && page.hasMore ? page.page+1 : undefined,retry:false,staleTime:30_000,placeholderData:()=>undefined});
}
