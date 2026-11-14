import { useUserLocation } from "@/hooks/useUserLocation";
import { useDiscovery } from "@/hooks/useDiscovery";
import { composeHighlights } from "@/lib/discovery/ranking";
import DiscoveryCard from "@/components/search/DiscoveryCard";
import { Button } from "@/components/ui/button";
import { HOME_TITLES } from "@/lib/home/discovery";
export default function CommunityHighlights() {
  const {location}=useUserLocation();
  const sections=useDiscovery({query:"",location,pageSize:4});
  const items=composeHighlights(sections.flatMap(s=>s.query.data?.kind==="ready" ? s.query.data.items : []),10);
  return <section className="py-8" aria-labelledby="community-highlights"><div className="container min-w-0"><p className="text-xs text-primary font-semibold mb-2">{location.city==="all" && location.state==="all" ? "Across the community" : location.label}</p><h2 id="community-highlights" className="text-2xl md:text-3xl font-bold text-secondary mb-5">Community highlights</h2>
  {sections.some(s=>s.query.isPending) && <p role="status" className="text-muted-foreground mb-4">Loading community highlights…</p>}
  {sections.filter(s=>s.query.isError).map(s=><div key={s.module} role="alert" className="mb-3 text-sm">{HOME_TITLES[s.module]} is unavailable. <Button variant="outline" size="sm" onClick={()=>void s.query.refetch()}>Retry {HOME_TITLES[s.module]}</Button></div>)}
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">{items.map((item,i)=><DiscoveryCard key={`${item.module}:${item.id}`} item={item} position={i} requestId={sections.find(s=>s.module===item.module)?.query.data?.requestId || ""} surface="home_highlights" reason />)}</div>
  {!items.length && sections.every(s=>!s.query.isPending) && !sections.some(s=>s.query.isError) && <p role="status">No community highlights are available for this location right now.</p>}
  </div></section>;
}
