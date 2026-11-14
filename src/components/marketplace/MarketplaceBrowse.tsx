import { useMemo } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import MarketplaceCard, { type MarketplaceListing } from "./MarketplaceCard";
import MarketplaceLaunchNotice from "./MarketplaceLaunchNotice";
import MarketplaceSearchBar, { MarketplaceFiltersSheet } from "./MarketplaceSearchBar";
import { useSavedListings } from "@/hooks/useSavedListings";
import { useMarketplaceTaxonomy } from "@/hooks/useMarketplaceTaxonomy";
import { useMarketplaceSearch } from "@/hooks/useMarketplaceSearch";
import { useMarketplaceSearchState } from "@/hooks/useMarketplaceSearchState";
import type { MarketplaceSort } from "@/lib/marketplace/search";

const SORTS: { v: MarketplaceSort; l: string }[] = [
  { v: "relevance", l: "Relevance" },
  { v: "newest", l: "Newest" },
  { v: "oldest", l: "Oldest" },
  { v: "price_asc", l: "Price: low to high" },
  { v: "price_desc", l: "Price: high to low" },
];

export default function MarketplaceBrowse({
  lockedCategory,
  lockedSubcategory,
  lockedCity,
  lockedState,
  heading,
  /** "auto" hides the compact toolbar until the buyer expresses search intent
   *  (used on the Marketplace landing page, which already renders hero mode). */
  searchBar = "always",
}: {
  lockedCategory?: string;
  lockedSubcategory?: string;
  /** Canonical city name locked by a geographic SEO landing page (M8). */
  lockedCity?: string;
  lockedState?: string;
  heading?: string;
  searchBar?: "always" | "auto";
} = {}) {
  const { savedIds, toggle } = useSavedListings();
  const { bySlug } = useMarketplaceTaxonomy();
  const {
    params, update, clearAll, locationLabel, filterCount, hasSearchIntent,
  } = useMarketplaceSearchState({ lockedCategory, lockedSubcategory, lockedCity, lockedState });

  const { rows, total, pageCount, isLoading, isError, error, refetch, isFetching } =
    useMarketplaceSearch(params);

  const showToolbar = searchBar === "always" || hasSearchIntent;

  /** Live results context derived strictly from canonical search state. */
  const contextHeading = useMemo(() => {
    if (heading) return heading;
    const near = locationLabel ? ` near ${locationLabel}` : "";
    if (params.q) return `Results for “${params.q}”${near}`;
    const cat = params.subcategory
      ? bySlug.get(params.subcategory)?.name
      : params.category ? bySlug.get(params.category)?.name : null;
    if (cat) return `${cat}${near}`;
    return "Browse Marketplace";
  }, [heading, params.q, params.category, params.subcategory, locationLabel, bySlug]);

  const toListing = (r: typeof rows[number]): MarketplaceListing => ({
    id: r.id,
    title: r.title,
    price_cents: r.price_cents,
    currency: r.currency,
    city: r.city,
    neighborhood: r.neighborhood,
    created_at: r.created_at,
    images: r.images,
    is_featured: r.is_featured,
    is_urgent: r.is_urgent,
    is_negotiable: r.is_negotiable,
    status: "active",
    category: r.category_name,
  });

  return (
    <section className="container py-8" id="browse">
      <MarketplaceLaunchNotice />

      {showToolbar && (
        <div className="mb-4">
          <MarketplaceSearchBar
            mode="results"
            params={params}
            update={update}
            clearAll={clearAll}
            locationLabel={locationLabel}
            filterCount={filterCount}
            lockedCategory={lockedCategory}
            lockedSubcategory={lockedSubcategory}
          />
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold text-secondary">{contextHeading}</h2>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {isLoading
              ? "Searching…"
              : `${total} listing${total === 1 ? "" : "s"}${locationLabel ? ` · ${locationLabel}` : " · all locations"}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!showToolbar && (
            <MarketplaceFiltersSheet
              params={params} update={update} clearAll={clearAll}
              filterCount={filterCount} lockedSubcategory={lockedSubcategory}
            />
          )}
          <Select value={params.sort || "relevance"} onValueChange={(v) => update({ sort: v as MarketplaceSort })}>
            <SelectTrigger className="w-[170px]" aria-label="Sort results"><SelectValue /></SelectTrigger>
            <SelectContent>{SORTS.map((s) => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      {/* Results */}
      <div className="mt-6">
        {isError ? (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-center space-y-3">
            <AlertCircle className="h-6 w-6 mx-auto text-destructive" />
            <div className="font-semibold text-secondary">We couldn't load listings</div>
            <p className="text-sm text-muted-foreground">
              {(error as any)?.message?.includes("Failed to fetch")
                ? "Check your connection and try again."
                : "Something went wrong on our side. Please retry."}
            </p>
            <Button variant="outline" onClick={() => refetch()}>Try again</Button>
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="rounded-2xl border border-border/60 overflow-hidden">
                <Skeleton className="aspect-[4/3] w-full" />
                <div className="p-3 space-y-2">
                  <Skeleton className="h-4 w-1/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-3 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-border/60 bg-card p-8 text-center space-y-3">
            <div className="text-lg font-semibold text-secondary">No listings found for this search.</div>
            <p className="text-sm text-muted-foreground">Try a broader location, another category, or clear your filters.</p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {(params.city || params.state || params.zip || params.neighborhood) && (
                <Button variant="outline" onClick={() => update({ city: "", state: "", zip: "", neighborhood: "" })}>Search everywhere</Button>
              )}
              {filterCount > 0 && <Button variant="outline" onClick={clearAll}>Clear filters</Button>}
              {params.q && <Button variant="ghost" onClick={() => update({ q: "" })}>Clear keyword</Button>}
            </div>
          </div>
        ) : (
          <>
            <div className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 ${isFetching ? "opacity-70" : ""}`}>
              {rows.map((r) => (
                <MarketplaceCard
                  key={r.id}
                  listing={toListing(r)}
                  isSaved={savedIds.has(r.id)}
                  onToggleSave={toggle}
                />
              ))}
            </div>
            {pageCount > 1 && (
              <div className="flex items-center justify-center gap-3 mt-8">
                <Button variant="outline" disabled={(params.page ?? 1) <= 1}
                  onClick={() => update({ page: (params.page ?? 1) - 1 }, false)}>Previous</Button>
                <span className="text-sm text-muted-foreground">Page {params.page ?? 1} of {pageCount}</span>
                <Button variant="outline" disabled={(params.page ?? 1) >= pageCount}
                  onClick={() => update({ page: (params.page ?? 1) + 1 }, false)}>Next</Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
