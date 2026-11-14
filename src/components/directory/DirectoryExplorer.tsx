import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search, Filter, X, Map as MapIcon, LayoutGrid, Navigation, Loader2, SlidersHorizontal, Star,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import BusinessMap, { type MapMarker } from "./BusinessMap";
import BusinessResultCard from "./BusinessResultCard";
import { useDirectorySearch, useDirectorySuggest, useDirectoryCategoryCounts, type DirectoryResult } from "@/hooks/useDirectorySearch";
import { useStates, useCities, useNeighborhoods } from "@/hooks/useGeo";
import {
  DIRECTORY_SORTS, PRICE_RANGES, RADIUS_OPTIONS, activeFilterCount, type DirectoryQuery,
} from "@/lib/directory/searchQuery";
import { track } from "@/lib/analytics/track";
import type { DirectorySurface } from "@/lib/analytics/events";

type LockedField = "category" | "city" | "state";

interface Props {
  query: DirectoryQuery;
  onQueryChange: (patch: Partial<DirectoryQuery>) => void;
  /** Fields owned by a landing page route — hidden from the filter UI. */
  locked?: LockedField[];
  /** Optional heading rendered above the toolbar. */
  title?: string;
  subtitle?: string;
  anchorId?: string;
  /** Analytics surface for search + impression events. */
  surface?: DirectorySurface;
}

const ResultsSkeleton = () => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
    {Array.from({ length: 8 }).map((_, i) => (
      <div key={i} className="rounded-2xl border border-border/60 overflow-hidden">
        <Skeleton className="aspect-[4/3] w-full rounded-none" />
        <div className="p-4 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-3 w-full" />
        </div>
      </div>
    ))}
  </div>
);

const DirectoryExplorer = ({ query, onQueryChange, locked = [], title, subtitle, anchorId = "listings", surface = "search_results" }: Props) => {
  const [keyword, setKeyword] = useState(query.q);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [view, setView] = useState<"grid" | "map">("grid");
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => setKeyword(query.q), [query.q]);

  // Debounce typing into the shared query object (URL + server).
  useEffect(() => {
    const t = setTimeout(() => {
      if (keyword.trim() !== query.q) onQueryChange({ q: keyword.trim() });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword]);

  const { data: suggestions = [] } = useDirectorySuggest(suggestOpen ? keyword : "");
  const { data: states = [] } = useStates();
  const { data: cities = [] } = useCities(query.state !== "all" ? query.state : undefined);
  const cityId = useMemo(() => cities.find((c) => c.name === query.city)?.id, [cities, query.city]);
  const { data: neighborhoods = [] } = useNeighborhoods(cityId);
  const { data: categoryCounts = [] } = useDirectoryCategoryCounts(query.state, query.city);

  const {
    data, isLoading, isError, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage,
  } = useDirectorySearch(query);

  const items: DirectoryResult[] = useMemo(() => (data?.pages ?? []).flat(), [data]);
  const total = data?.pages?.[0]?.[0]?.total_count ?? 0;

  /**
   * One `search_performed` per settled, meaningful query — never per keystroke.
   * `result_count` powers the zero-result / demand-gap reports.
   */
  const lastLoggedSearch = useRef<string | null>(null);
  useEffect(() => {
    if (isLoading || isError) return;
    const meaningful = query.q.trim().length > 0 || activeFilterCount(query) > 0;
    if (!meaningful) return;
    const signature = JSON.stringify([
      query.q.trim().toLowerCase(), query.category, query.state, query.city, query.neighborhood,
      query.verifiedOnly, query.featuredOnly, query.openNow, query.minRating,
      query.priceRanges, query.radiusMi, query.sort,
    ]);
    if (lastLoggedSearch.current === signature) return;
    lastLoggedSearch.current = signature;
    track({
      type: "search_performed",
      surface,
      query: query.q,
      category: query.category !== "All" ? query.category : null,
      city: query.city !== "all" ? query.city : null,
      state: query.state !== "all" ? query.state : null,
      result_count: total,
      metadata: {
        sort: query.sort,
        filters: activeFilterCount(query),
        verified_only: query.verifiedOnly,
        open_now: query.openNow,
        radius_mi: query.radiusMi,
      },
    });
  }, [isLoading, isError, query, total, surface]);


  const markers: MapMarker[] = useMemo(
    () =>
      items
        .filter((b) => b.latitude != null && b.longitude != null)
        .map((b) => ({ id: b.id, name: b.name, slug: b.slug, lat: Number(b.latitude), lng: Number(b.longitude), category: b.category, city: b.city })),
    [items],
  );

  const useMyLocation = () => {
    if (!("geolocation" in navigator)) return setLocError("Location is not supported by your browser");
    setLocating(true);
    setLocError(null);
    track({ type: "current_location_requested", surface });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        track({ type: "current_location_success", surface });
        onQueryChange({ lat: pos.coords.latitude, lng: pos.coords.longitude, radiusMi: query.radiusMi ?? 25, sort: "distance" });
      },
      (err) => {
        setLocating(false);
        track({ type: "current_location_denied", surface });
        setLocError(
          err.code === err.PERMISSION_DENIED
            ? "Location access wasn't available. Search by city or ZIP instead."
            : "Couldn't get your location. Search by city or ZIP instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };

  const clearAll = () =>
    onQueryChange({
      q: "", category: locked.includes("category") ? query.category : "All",
      state: locked.includes("state") ? query.state : "all",
      city: locked.includes("city") ? query.city : "all",
      neighborhood: "all", verifiedOnly: false, featuredOnly: false, openNow: false,
      minRating: null, priceRanges: [], lat: null, lng: null, radiusMi: null, sort: "relevance",
    });

  const chips = [
    query.q && { label: `“${query.q}”`, clear: () => { setKeyword(""); onQueryChange({ q: "" }); } },
    !locked.includes("category") && query.category !== "All" && { label: query.category, clear: () => onQueryChange({ category: "All" }) },
    !locked.includes("state") && query.state !== "all" && { label: states.find((s) => s.code === query.state)?.name ?? query.state, clear: () => onQueryChange({ state: "all", city: "all", neighborhood: "all" }) },
    !locked.includes("city") && query.city !== "all" && { label: query.city, clear: () => onQueryChange({ city: "all", neighborhood: "all" }) },
    query.neighborhood !== "all" && { label: query.neighborhood, clear: () => onQueryChange({ neighborhood: "all" }) },
    query.verifiedOnly && { label: "Verified", clear: () => onQueryChange({ verifiedOnly: false }) },
    query.featuredOnly && { label: "Featured", clear: () => onQueryChange({ featuredOnly: false }) },
    query.openNow && { label: "Open now", clear: () => onQueryChange({ openNow: false }) },
    query.minRating != null && { label: `${query.minRating}+ stars`, clear: () => onQueryChange({ minRating: null }) },
    query.priceRanges.length > 0 && { label: query.priceRanges.join(" / "), clear: () => onQueryChange({ priceRanges: [] }) },
    query.lat != null && query.radiusMi != null && { label: `Within ${query.radiusMi} mi`, clear: () => onQueryChange({ lat: null, lng: null, radiusMi: null, sort: "relevance" }) },
  ].filter(Boolean) as { label: string; clear: () => void }[];

  const FiltersBody = (
    <div className="space-y-5">
      {!locked.includes("category") && (
        <div>
          <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Category</Label>
          <Select value={query.category} onValueChange={(v) => onQueryChange({ category: v })}>
            <SelectTrigger className="mt-2"><SelectValue placeholder="All categories" /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="All">All categories</SelectItem>
              {categoryCounts.map((c) => (
                <SelectItem key={c.category} value={c.category}>{c.category} ({c.listing_count})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {!locked.includes("state") && (
        <div>
          <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">State</Label>
          <Select value={query.state} onValueChange={(v) => onQueryChange({ state: v, city: "all", neighborhood: "all" })}>
            <SelectTrigger className="mt-2"><SelectValue placeholder="All states" /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">All states</SelectItem>
              {states.map((s) => <SelectItem key={s.code} value={s.code}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      {!locked.includes("city") && (
        <div>
          <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">City</Label>
          <Select value={query.city} onValueChange={(v) => onQueryChange({ city: v, neighborhood: "all" })} disabled={query.state === "all"}>
            <SelectTrigger className="mt-2"><SelectValue placeholder={query.state === "all" ? "Select a state first" : "All cities"} /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="all">All cities</SelectItem>
              {cities.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      <div>
        <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Neighborhood</Label>
        <Select value={query.neighborhood} onValueChange={(v) => onQueryChange({ neighborhood: v })} disabled={neighborhoods.length === 0}>
          <SelectTrigger className="mt-2"><SelectValue placeholder={neighborhoods.length === 0 ? "No neighborhoods" : "All neighborhoods"} /></SelectTrigger>
          <SelectContent className="max-h-72">
            <SelectItem value="all">All neighborhoods</SelectItem>
            {neighborhoods.map((n) => <SelectItem key={n.id} value={n.name}>{n.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Minimum rating</Label>
        <div className="mt-2 flex gap-2">
          {[3, 4, 4.5].map((r) => (
            <Button
              key={r}
              type="button"
              size="sm"
              variant={query.minRating === r ? "default" : "outline"}
              onClick={() => onQueryChange({ minRating: query.minRating === r ? null : r })}
              className="gap-1"
            >
              <Star className="h-3.5 w-3.5" /> {r}+
            </Button>
          ))}
        </div>
      </div>

      <div>
        <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Price</Label>
        <div className="mt-2 flex gap-2">
          {PRICE_RANGES.map((p) => {
            const on = query.priceRanges.includes(p);
            return (
              <Button
                key={p}
                type="button"
                size="sm"
                variant={on ? "default" : "outline"}
                onClick={() => onQueryChange({ priceRanges: on ? query.priceRanges.filter((x) => x !== p) : [...query.priceRanges, p] })}
              >
                {p}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <div className="flex items-center gap-2">
          <Checkbox id="f-open" checked={query.openNow} onCheckedChange={(v) => onQueryChange({ openNow: Boolean(v) })} />
          <Label htmlFor="f-open" className="cursor-pointer">Open now</Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="f-verified" checked={query.verifiedOnly} onCheckedChange={(v) => onQueryChange({ verifiedOnly: Boolean(v) })} />
          <Label htmlFor="f-verified" className="cursor-pointer">Verified listings only</Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="f-featured" checked={query.featuredOnly} onCheckedChange={(v) => onQueryChange({ featuredOnly: Boolean(v) })} />
          <Label htmlFor="f-featured" className="cursor-pointer">Featured only</Label>
        </div>
      </div>

      <div>
        <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Distance</Label>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={useMyLocation} disabled={locating} className="gap-1">
            {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Navigation className="h-3.5 w-3.5" />} Use my location
          </Button>
          {RADIUS_OPTIONS.map((r) => (
            <Button
              key={r}
              type="button"
              size="sm"
              variant={query.radiusMi === r ? "default" : "outline"}
              disabled={query.lat == null}
              onClick={() => {
                track({ type: "radius_filter_applied", surface, metadata: { radius_mi: r } });
                onQueryChange({ radiusMi: r, sort: "distance" });
              }}
            >
              {r} mi
            </Button>
          ))}
        </div>
        {locError && <p className="mt-2 text-xs text-destructive">{locError}</p>}
      </div>

      <Button variant="outline" size="sm" onClick={clearAll} className="w-full gap-2">
        <X className="h-4 w-4" /> Clear all filters
      </Button>
    </div>
  );

  return (
    <section id={anchorId} className="container py-8 md:py-12 scroll-mt-24">
      {(title || subtitle) && (
        <header className="mb-5">
          {title && <h2 className="text-2xl md:text-3xl font-bold text-secondary">{title}</h2>}
          {subtitle && <p className="text-sm md:text-base text-muted-foreground mt-1.5 max-w-3xl">{subtitle}</p>}
        </header>
      )}

      {/* Toolbar */}
      <div className="bg-card rounded-2xl shadow-soft border border-border/60 p-3 md:p-4 flex flex-col md:flex-row gap-2">
        <div ref={boxRef} className="relative flex items-center gap-2 flex-1 px-3">
          <Search className="h-5 w-5 text-muted-foreground shrink-0" />
          <Input
            value={keyword}
            onChange={(e) => { setKeyword(e.target.value); setSuggestOpen(true); }}
            onFocus={() => setSuggestOpen(true)}
            onBlur={() => setTimeout(() => setSuggestOpen(false), 150)}
            onKeyDown={(e) => { if (e.key === "Enter") { onQueryChange({ q: keyword.trim() }); setSuggestOpen(false); } }}
            placeholder="Search businesses, services, dishes, cities…"
            aria-label="Search the directory"
            className="border-0 focus-visible:ring-0 shadow-none px-0 h-11"
          />
          {suggestOpen && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-border bg-popover shadow-elevated">
              {suggestions.map((s, i) => (
                <button
                  key={`${s.kind}-${s.label}-${i}`}
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSuggestOpen(false);
                    if (s.kind === "category") onQueryChange({ category: s.label, q: "" });
                    else if (s.kind === "city") onQueryChange({ city: s.label, state: s.state ?? query.state, q: "" });
                    else { setKeyword(s.label); onQueryChange({ q: s.label }); }
                  }}
                >
                  <span className="truncate font-medium text-foreground">{s.label}</span>
                  <span className="shrink-0 text-[11px] uppercase tracking-wide text-muted-foreground">{s.sublabel || s.kind}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="hidden md:block w-px bg-border" />

        <div className="md:w-44">
          <Select value={query.sort} onValueChange={(v) => onQueryChange({ sort: v as DirectoryQuery["sort"] })}>
            <SelectTrigger className="h-11 border-0 shadow-none" aria-label="Sort results"><SelectValue /></SelectTrigger>
            <SelectContent>
              {DIRECTORY_SORTS.map((s) => (
                <SelectItem key={s.value} value={s.value} disabled={s.value === "distance" && query.lat == null}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" className="h-11 gap-2">
              <SlidersHorizontal className="h-4 w-4" /> Filters
              {activeFilterCount(query) > 0 && (
                <span className="ml-1 rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                  {activeFilterCount(query)}
                </span>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
            <SheetHeader><SheetTitle>Refine results</SheetTitle></SheetHeader>
            <div className="mt-5">{FiltersBody}</div>
          </SheetContent>
        </Sheet>

        <div className="hidden md:flex rounded-xl border border-border overflow-hidden">
          <button
            onClick={() => setView("grid")}
            aria-label="Grid view"
            className={`px-3 h-11 ${view === "grid" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"}`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setView("map")}
            aria-label="Map view"
            className={`px-3 h-11 ${view === "map" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"}`}
          >
            <MapIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Chips + count */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">
          {isLoading ? "Searching…" : <><span className="font-semibold text-foreground">{total}</span> {total === 1 ? "listing" : "listings"}</>}
        </span>
        {chips.map((c) => (
          <button
            key={c.label}
            onClick={c.clear}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium hover:border-primary/60"
          >
            {c.label} <X className="h-3 w-3" />
          </button>
        ))}
        {chips.length > 1 && (
          <button onClick={clearAll} className="text-xs font-semibold text-primary hover:underline">Clear all</button>
        )}
      </div>

      {/* Results */}
      <div className="mt-6">
        {isLoading ? (
          <ResultsSkeleton />
        ) : isError ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-10 text-center">
            <h3 className="font-semibold text-secondary">We couldn't load listings</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {(error as Error)?.message || "Something went wrong while searching."}
            </p>
            <Button className="mt-4" onClick={() => refetch()}>Try again</Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-border/60 bg-card p-10 text-center">
            <Filter className="mx-auto h-8 w-8 text-muted-foreground" />
            <h3 className="mt-3 font-semibold text-secondary">No listings match this search</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Try a broader keyword, remove a filter, or explore a nearby city.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={clearAll}>Clear filters</Button>
              <Button asChild variant="outline"><Link to="/directory/near-me">Browse near me</Link></Button>
              <Button asChild variant="hero"><Link to="/directory/new">List your business</Link></Button>
            </div>
          </div>
        ) : view === "map" ? (
          <div className="rounded-2xl overflow-hidden border border-border/60">
            <BusinessMap markers={markers} />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {items.map((b, i) => (
                <BusinessResultCard key={b.id} b={b} surface={surface} query={query.q} position={i} />
              ))}
            </div>
            {hasNextPage && (
              <div className="mt-8 text-center">
                <Button variant="outline" size="lg" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className="gap-2">
                  {isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" />}
                  Load more listings
                </Button>
                <p className="mt-2 text-xs text-muted-foreground">Showing {items.length} of {total}</p>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default DirectoryExplorer;
