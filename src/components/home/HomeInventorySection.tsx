import ResolvedMedia from "@/components/media/ResolvedMedia";
import { useRef } from "react";
import { trackDiscovery } from "@/lib/discovery/measurement";
import { useCardImpression } from "@/hooks/useCardImpression";
import { Link } from "react-router-dom";
import { ArrowRight, ImageIcon, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useHomeDiscovery } from "@/hooks/useHomeDiscovery";
import { useUserLocation } from "@/hooks/useUserLocation";
import { HOME_TITLES, homeBrowseHref, homeScope, type HomeItem, type HomeModule } from "@/lib/home/discovery";
import ReelThumb from "@/components/reels/ReelThumb";
import LocationPicker from "@/components/directory/LocationPicker";

const emptyNouns: Record<HomeModule, string> = { directory: "businesses", marketplace: "listings", news: "news stories", reels: "reels", tv: "videos", events: "upcoming events", jobs: "job openings", deals: "current deals" };

function InventoryCard({ item, module, slot }: { item: HomeItem; module: HomeModule; slot: number }) {
  const ref = useRef<HTMLElement>(null);
  const measured = { module, entityId: item.id, surface: "home_rail" as const, slot };
  useCardImpression(ref, measured);
  return <article ref={ref} className="min-w-0 overflow-hidden rounded-lg border border-border bg-card shadow-soft">
    <Link to={item.href} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={item.title} onClick={() => trackDiscovery({ ...measured, name: "card_open" })}>
      <div className="relative aspect-video bg-muted overflow-hidden">
        <ResolvedMedia module={module} recordId={item.id} role={module==="jobs"?"logo":module==="tv"?"thumbnail":module==="events"?"poster":module==="marketplace"?"primary":"cover"} src={item.image} variant={module==="jobs"?"logo_square":"card_landscape"} className="h-full w-full"/>
        {item.badge && <span className="absolute top-2 left-2 max-w-[90%] rounded bg-background px-2 py-1 text-xs font-semibold text-foreground break-words">{item.badge}</span>}
      </div>
      <div className="p-4 space-y-1">
        <h3 className="text-base font-semibold text-secondary leading-snug line-clamp-2 break-words">{item.title}</h3>
        {item.detail && <p className="text-sm text-muted-foreground line-clamp-1">{item.detail}</p>}
        {item.location && <p className="public-meta text-xs text-muted-foreground break-words">{item.location}</p>}
        {item.date && <p className="public-meta text-xs text-muted-foreground">{item.date}</p>}
      </div>
    </Link>
  </article>;
}

export default function HomeInventorySection({ module }: { module: HomeModule }) {
  const { location } = useUserLocation();
  const query = useHomeDiscovery(module);
  const title = HOME_TITLES[module];
  const href = query.data?.kind === "ready" ? query.data.browseHref ?? homeBrowseHref(module, location) : homeBrowseHref(module, location);
  const browseAvailable = module !== "news" || location.city === "all" || Boolean(location.citySlug) || (query.data?.kind === "ready" && Boolean(query.data.browseHref));
  const scope = homeScope(module, location);
  const result = query.data;
  const state = query.isPending ? "loading" : query.isError ? "error" : result?.kind === "gated" || result?.kind === "location" ? result.kind : result?.kind === "ready" && result.items.length ? "success" : "empty";
  return <section aria-labelledby={`home-${module}`} data-home-module={module} data-state={state} className={module === "reels" || module === "jobs" ? "bg-secondary text-secondary-foreground py-8" : module === "directory" || module === "events" ? "bg-muted/40 py-8" : "py-8"}>
    <div className="container min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div className="min-w-0"><p className="public-eyebrow text-xs font-bold text-primary uppercase mb-2">{scope}</p><h2 id={`home-${module}`} className={`public-section-title text-2xl md:text-3xl font-bold ${module === "reels" || module === "jobs" ? "text-secondary-foreground" : "text-secondary"}`}>{title}</h2></div>
        {browseAvailable && <Button asChild variant="outline" size="sm" className="text-foreground"><Link to={href} aria-label={`Browse ${title}`} >View all <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>}
      </div>
      {state === "loading" ? <div role="status" aria-label={`Loading ${title}`} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"><span className="sr-only">Loading {title}</span>{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-56 rounded-lg bg-muted motion-safe:animate-pulse" />)}</div>
      : state === "error" ? <div role="alert" className="py-5"><p>We couldn’t load {title.toLowerCase()}. Please try again; other sections are still available.</p><Button onClick={() => void query.refetch()} disabled={query.isFetching} variant="outline" className="mt-3 text-foreground" aria-label={`Retry ${title}`}><RefreshCw className="mr-2 h-4 w-4" />{query.isFetching ? "Retrying…" : "Retry"}</Button></div>
      : result?.kind === "gated" ? <p role="status" className="py-5">{result.message}</p>
      : result?.kind === "location" ? <div className="py-5"><p role="status" className="mb-3">{result.message}</p><LocationPicker /></div>
      : result?.kind === "ready" && result.items.length ? <div className={module === "reels" ? "grid grid-flow-col auto-cols-[42%] sm:auto-cols-[28%] lg:auto-cols-[16%] gap-3 overflow-x-auto pb-2 snap-x" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"}>{result.items.map((item, slot) => item.reel ? <div key={item.id} className="min-w-0 snap-start"><ReelThumb reel={item.reel} measure={{ module: "reels", entityId: item.reel.id, surface: "home_rail", slot }} /></div> : <InventoryCard key={item.id} item={item} module={module} slot={slot} />)}</div>
      : <div className="py-5"><p>No {emptyNouns[module]} are available {scope === "Across the community" ? "across the community" : `in ${location.label}`} right now.</p><Button asChild variant="outline" size="sm" className="mt-3 text-foreground"><Link to={href}>Browse {title}</Link></Button></div>}
    </div>
  </section>;
}