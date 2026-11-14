import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, Tag, Ticket, ChevronLeft, ChevronRight, ArrowLeft } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";
import WhereField from "@/components/directory/WhereField";
import DealResultCard from "@/components/deals/DealResultCard";
import { useDealCategories, useDealsSearch } from "@/hooks/useDealsSearch";
import { dealParamsFromSearch } from "@/lib/deals/search";
import { trackDealSearch } from "@/lib/analytics/dealsTrack";
import { DEAL_SORTS, DEAL_TYPES } from "@/lib/deals/taxonomy";
import { useUserLocation } from "@/hooks/useUserLocation";

const DealsSearch = () => {
  const [params, setParams] = useSearchParams();
  const { location } = useUserLocation();
  const { data: categories = [] } = useDealCategories();

  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (!v) next.delete(k);
    else next.set(k, v);
    next.delete("page");
    setParams(next, { replace: true });
  };
  const goPage = (p: number) => {
    const next = new URLSearchParams(params);
    if (p <= 1) next.delete("page");
    else next.set("page", String(p));
    setParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const parsed = useMemo(() => dealParamsFromSearch(params), [params]);
  const hasNearMe = location.latitude != null && location.longitude != null;
  const { data, isLoading, isError, refetch, effectiveParams } = useDealsSearch({
    ...parsed,
    pageSize: 24,
  });

  const total = data?.total ?? 0;
  const page = parsed.page ?? 1;
  const pages = Math.max(1, Math.ceil(total / 24));
  const placeLabel = location.label !== "All locations" ? location.label : "all locations";

  // One search event per settled result set (zero-result searches included).
  useEffect(() => {
    if (isLoading || !data) return;
    trackDealSearch(parsed.q ?? null, total, "deals_search");
  }, [isLoading, data, parsed.q, total]);


  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />

      <section className="border-b border-border/60 bg-muted/30">
        <div className="container py-6">
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
            <Link to="/deals">
              <ArrowLeft className="h-4 w-4" /> Deals home
            </Link>
          </Button>
          <h1 className="text-2xl font-bold md:text-3xl">Search deals</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live, reviewed offers from South Asian businesses in {placeLabel}.
          </p>

          <div className="mt-4 grid gap-2 rounded-2xl border border-border/60 bg-card p-2 md:grid-cols-[1.4fr_1fr_auto]">
            <div className="flex items-center gap-2 px-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <SearchAutocomplete
                value={parsed.q || ""}
                onChange={(v) => set("q", v)}
                scope="deals"
                onSubmit={(v) => set("q", v)}
                className="flex-1"
                renderInput={({ value, onChange, onFocus, onKeyDown, ...aria }) => (
                  <Input
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onFocus={onFocus}
                    onKeyDown={onKeyDown}
                    placeholder="Search deals or businesses"
                    className="border-0 focus-visible:ring-0"
                    {...aria}
                  />
                )}
              />
            </div>
            <div className="md:border-l md:border-border">
              <WhereField surface="search_results" label="" />
            </div>
            <Button variant="hero" className="h-11" onClick={() => refetch()}>
              <Search className="h-4 w-4" /> Search
            </Button>
          </div>
        </div>
      </section>

      <section className="container grid gap-6 py-8 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-5">
          <div className="rounded-2xl border border-border/60 bg-card p-4">
            <h2 className="mb-3 flex items-center gap-2 font-semibold">
              <Tag className="h-4 w-4 text-primary" /> Category
            </h2>
            <Select value={parsed.category || "all"} onValueChange={(v) => set("category", v === "all" ? null : v)}>
              <SelectTrigger>
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4">
            <h2 className="font-semibold">Deal type</h2>
            <Select value={parsed.dealType || "all"} onValueChange={(v) => set("type", v === "all" ? null : v)}>
              <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any</SelectItem>
                {DEAL_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4">
            <h2 className="font-semibold">Refine</h2>
            <Label className="flex cursor-pointer items-center gap-2">
              <Checkbox
                checked={!!parsed.endingSoon}
                onCheckedChange={(v) => set("endingSoon", v ? "1" : null)}
              />
              <span className="text-sm">Ending within 3 days</span>
            </Label>
            {hasNearMe && (
              <p className="text-xs text-muted-foreground">
                Using your current location to measure distance.
              </p>
            )}
          </div>

          <Button variant="outline" className="w-full" onClick={() => setParams(new URLSearchParams())}>
            Reset filters
          </Button>
        </aside>

        <div>
          <div className="mb-5 flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {isLoading ? "Searching…" : `${total} deal${total === 1 ? "" : "s"}`}
            </p>
            <Select value={parsed.sort || "relevance"} onValueChange={(v) => set("sort", v === "relevance" ? null : v)}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                {DEAL_SORTS.filter((s) => s.value !== "distance" || hasNearMe).map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="overflow-hidden rounded-2xl border border-border/60">
                  <Skeleton className="h-44 w-full" />
                  <div className="space-y-2 p-4">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-5 w-4/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-12 text-center">
              <p className="font-medium">Search is unavailable right now.</p>
              <Button variant="outline" className="mt-4" onClick={() => refetch()}>Try again</Button>
            </div>
          ) : total === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-12 text-center">
              <Ticket className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 font-medium">No deals match this search</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try removing a filter{effectiveParams.city ? `, or widen beyond ${effectiveParams.city}` : ""}.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button variant="outline" onClick={() => setParams(new URLSearchParams())}>Clear filters</Button>
                <Button asChild variant="hero"><Link to="/deals/submit">Submit a Deal</Link></Button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data!.results.map((d) => (
                  <DealResultCard key={d.id} deal={d} />
                ))}
              </div>
              {pages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => goPage(page - 1)}>
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
                  <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => goPage(page + 1)}>
                    Next <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default DealsSearch;
