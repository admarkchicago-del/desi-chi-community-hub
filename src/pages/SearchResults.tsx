import { useEffect,useRef,useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link,useSearchParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import LocationPicker from "@/components/directory/LocationPicker";
import { Button } from "@/components/ui/button";
import { Tabs,TabsList,TabsTrigger } from "@/components/ui/tabs";
import { useUserLocation,type UserLocation } from "@/hooks/useUserLocation";
import { useDiscovery,useDiscoveryPages } from "@/hooks/useDiscovery";
import { MODULES,type DiscoveryRequest } from "@/lib/discovery/types";
import { HOME_TITLES,type HomeModule } from "@/lib/home/discovery";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";
import DiscoveryCard from "@/components/search/DiscoveryCard";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import { useSearchLocationHydration } from "@/hooks/useSearchLocationHydration";
function ModuleResults({module,request}:{module:HomeModule;request:DiscoveryRequest}) {
  const queryClient=useQueryClient();
  const query=useDiscoveryPages(module,request);
  const pages=query.data?.pages || [], first=pages[0], items=pages.flatMap(p=>p.kind==="ready" ? p.items : []);
  const seen=new Set<string>(); const unique=items.filter(x=>{if(seen.has(x.id))return false;seen.add(x.id);return true;});
  const total=first?.total;
  return <section aria-labelledby={`search-${module}`} data-search-module={module} data-state={query.isPending ? "loading" : query.isError ? "error" : first?.kind || "empty"} className="py-6 border-b border-border">
    <div className="flex justify-between flex-wrap gap-3 mb-4"><h2 id={`search-${module}`} className="text-xl font-semibold">{HOME_TITLES[module]}{total!=null ? ` (${total})` : ""}</h2>{first && <Link to={first.browseHref} className="text-sm text-primary">View all →</Link>}</div>
    {module==="tv" && <p className="text-xs text-muted-foreground mb-3">Across the community</p>}
    {query.isPending ? <div role="status" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"><span className="sr-only">Loading {HOME_TITLES[module]}</span>{[0,1,2,3].map(i=><div key={i} className="h-52 bg-muted rounded-lg motion-safe:animate-pulse"/>)}</div> : null}
    {query.isError && <div role="alert"><p>We couldn’t load {HOME_TITLES[module]}. Other results remain available.</p><Button className="mt-3" variant="outline" disabled={query.isFetching} onClick={()=>void queryClient.invalidateQueries({predicate:q=>q.queryKey[0]==="discovery" && q.queryKey[2]===module})}>Retry {HOME_TITLES[module]}</Button></div>}
    {first && first.kind!=="ready" && <p role="status">{first.message}</p>}
    {first?.kind==="ready" && !unique.length && <p role="status">No matches in {HOME_TITLES[module]}{module==="tv" ? " across the community" : request.location.label!=="All locations" ? ` in ${request.location.label}` : ""}.</p>}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">{unique.map((item,i)=><DiscoveryCard key={item.id} item={item} position={i} requestId={pages.find(p=>p.kind==="ready" && p.items.some(x=>x.id===item.id))?.requestId || ""} query={request.query} reason />)}</div>
    {query.hasNextPage && <Button variant="outline" className="mt-4" disabled={query.isFetchingNextPage} onClick={()=>void query.fetchNextPage()}>{query.isFetchingNextPage ? "Loading…" : "Load more"}</Button>}
  </section>;
}
export default function SearchResults() {
  useDocumentMeta({title:"Search DesiHerald",description:"Search public businesses, Marketplace, News, Reels, TV, Events, Jobs and Deals.",canonicalPath:"/search"});
  const [params,setParams]=useSearchParams();const {location}=useUserLocation();
  const [initialPlace]=useState<UserLocation | null>(()=>{const city=params.get("city"),state=params.get("state");return city || state ? {city:city || "all",state:state || "all",label:[city,state].filter(Boolean).join(", "),source:"user"} : null;});
  const {activeLocation,initializing,locationMessage}=useSearchLocationHydration(initialPlace);
  const previousPlace=useRef(initialPlace || location);
  useEffect(()=>{
    if(initializing)return;
    if(previousPlace.current.city===location.city && previousPlace.current.state===location.state)return;
    previousPlace.current=location;
    const next=new URLSearchParams(params);
    for(const field of ["city","state"] as const) {if(location[field]!=="all")next.set(field,location[field]);else next.delete(field);}
    setParams(next,{replace:true});
  },[initializing,location,params,setParams]);
  const q=params.get("q") || "";const [keyword,setKeyword]=useState(q);useEffect(()=>setKeyword(q),[q]);
  const raw=params.get("module");const tab:HomeModule | "all"=MODULES.includes(raw as HomeModule) ? raw as HomeModule : "all";
  const request={query:q,location:activeLocation,pageSize:8};
  const summaries=useDiscovery({...request,pageSize:1});
  const complete=summaries.every(s=>s.query.data!=null || s.query.isError);
  const errors=summaries.filter(s=>s.query.isError).length;
  const total=summaries.reduce((n,s)=>n+(s.query.data?.total || 0),0);
  const exact=complete && !errors && summaries.every(s=>s.query.data?.total!=null);
  const update=(term:string,module=tab)=>{const next=new URLSearchParams();if(term.trim())next.set("q",term.trim());if(module!=="all")next.set("module",module);if(location.city!=="all")next.set("city",location.city);if(location.state!=="all")next.set("state",location.state);setParams(next);};
  return <div className="min-h-screen flex flex-col bg-background"><Header/><main className="container flex-1 py-8 min-w-0">
    <form onSubmit={e=>{e.preventDefault();update(keyword);}} className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] gap-3"><LocationPicker/><SearchAutocomplete value={keyword} onChange={setKeyword} onSubmit={term=>update(term)} scope={tab==="tv" ? "videos" : tab} renderInput={({onChange,...api})=><input {...api} onChange={e=>onChange(e.target.value)} aria-label="Search across DesiHerald" className="w-full h-12 border border-border rounded-lg bg-card text-foreground px-4" placeholder="Search across DesiHerald"/>}/><Button type="submit" className="h-12">Search</Button></form>
    {locationMessage && <p role="alert" className="mt-3 text-sm text-destructive">{locationMessage}</p>}
    <p role="status" aria-live="polite" className="mt-4 text-sm text-muted-foreground">{!complete ? "Searching all sections…" : errors===MODULES.length ? "Search is currently unavailable. Retry a section below." : errors ? `Partial results · ${errors} sections unavailable` : exact ? `${total} results${q ? ` for “${q}”` : ""}` : "Results available · more may be available"} · {location.label}</p>
    <Tabs value={tab} onValueChange={v=>update(q,v as HomeModule | "all")} className="mt-6"><TabsList className="h-auto flex flex-wrap justify-start gap-1 bg-transparent"><TabsTrigger value="all">All{exact ? ` (${total})` : ""}</TabsTrigger>{MODULES.map(module=><TabsTrigger key={module} value={module}>{module==="tv" ? "TV" : module==="directory" ? "Directory" : module.charAt(0).toUpperCase()+module.slice(1)}{summaries.find(s=>s.module===module)?.query.data?.total!=null ? ` (${summaries.find(s=>s.module===module)?.query.data?.total})` : ""}</TabsTrigger>)}</TabsList></Tabs>
    {(tab==="all" ? MODULES : [tab]).map(module=><ModuleResults key={module} module={module} request={request}/>)}
  </main><Footer/></div>;
}
