import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, Tag, Megaphone, ArrowRight, Timer, Sparkles, Ticket } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import WhereField from "@/components/directory/WhereField";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";
import DealResultCard from "@/components/deals/DealResultCard";
import { useDealCategories, useDealsSearch } from "@/hooks/useDealsSearch";
import { dealSearchHref } from "@/lib/deals/search";
import { useUserLocation } from "@/hooks/useUserLocation";
import heroDeal from "@/assets/deal-biryani.jpg";

const GridSkeleton = ({ n = 6 }: { n?: number }) => (
  <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
    {Array.from({ length: n }).map((_, i) => (
      <div key={i} className="overflow-hidden rounded-2xl border border-border/60">
        <Skeleton className="h-44 w-full" />
        <div className="space-y-2 p-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      </div>
    ))}
  </div>
);

const Deals = () => {
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const { location } = useUserLocation();
  const { data: categories = [] } = useDealCategories();

  const live = useDealsSearch({ sort: "relevance", pageSize: 9 });
  const ending = useDealsSearch({ endingSoon: true, sort: "ending_soon", pageSize: 6 });

  const goSearch = (term = q) => nav(dealSearchHref({ q: term.trim() || undefined }));
  const placeLabel = location.label && location.label !== "All locations" ? location.label : "your area";

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />

      <section className="relative overflow-hidden bg-secondary text-secondary-foreground">
        <div className="absolute inset-y-0 right-0 hidden w-1/2 lg:block">
          <img src={heroDeal} alt="" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-secondary via-secondary/85 to-transparent" />
        </div>
        <div className="container relative grid items-center gap-10 py-12 md:py-16 lg:grid-cols-2 lg:py-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold backdrop-blur">
              <Tag className="h-3.5 w-3.5 text-primary" />
              {live.isLoading ? "Loading live deals" : `${live.data?.total ?? 0} live deals in ${placeLabel}`}
            </span>
            <h1 className="mt-5 text-secondary-foreground text-3xl font-bold leading-[1.05] tracking-tight md:text-5xl">
              Deals from South Asian <span className="text-primary">businesses near you</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed opacity-80">
              Every offer here is submitted by a verified DesiHerald business and reviewed before it goes live.
            </p>

            <div className="mt-7 max-w-2xl rounded-2xl bg-card p-3 text-foreground shadow-2xl">
              <div className="grid gap-2 md:grid-cols-[1.4fr_1fr_auto]">
                <label className="flex items-center gap-2 rounded-xl bg-muted/50 px-4 py-3 md:bg-transparent">
                  <Search className="h-4 w-4 text-muted-foreground" />
                  <SearchAutocomplete
                    value={q}
                    onChange={setQ}
                    scope="deals"
                    onSubmit={(v) => goSearch(v)}
                    className="flex-1"
                    renderInput={({ value, onChange, onFocus, onKeyDown, ...aria }) => (
                      <Input
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        onFocus={onFocus}
                        onKeyDown={onKeyDown}
                        placeholder="Search deals or businesses"
                        className="h-auto border-0 bg-transparent px-0 focus-visible:ring-0"
                        {...aria}
                      />
                    )}
                  />
                </label>
                <div className="rounded-xl bg-muted/50 px-2 md:bg-transparent">
                  <WhereField surface="home" label="" />
                </div>
                <Button variant="hero" size="lg" className="h-12 rounded-xl px-6" onClick={() => goSearch()}>
                  <Search className="h-4 w-4" /> Search
                </Button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link
                to="/deals/submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-smooth hover:opacity-90"
              >
                <Megaphone className="h-3.5 w-3.5" /> Submit a Deal
              </Link>
              <Link
                to={dealSearchHref({ endingSoon: true, sort: "ending_soon" })}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-medium transition-smooth hover:bg-primary hover:text-primary-foreground"
              >
                <Timer className="h-3.5 w-3.5" /> Ending soon
              </Link>
            </div>
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="border-b border-border/60 py-6">
          <div className="container flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {categories.map((c) => (
              <Link
                key={c.slug}
                to={dealSearchHref({ category: c.slug })}
                className="shrink-0 rounded-full border border-border/60 bg-card px-4 py-2 text-sm font-medium transition-smooth hover:border-primary/40 hover:text-primary"
              >
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="container py-10">
        <header className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold md:text-2xl">
              <Sparkles className="h-5 w-5 text-primary" /> Live deals
            </h2>
            <p className="text-sm text-muted-foreground">
              {location.label && location.label !== "All locations"
                ? `Showing offers for ${location.label}.`
                : "Showing offers from across the DesiHerald network."}
            </p>
          </div>
          <Button asChild variant="ghost" className="hidden sm:inline-flex">
            <Link to={dealSearchHref({})}>
              See all <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </header>

        {live.isLoading ? (
          <GridSkeleton />
        ) : live.isError ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center">
            <p className="font-medium">We couldn't load deals right now.</p>
            <Button variant="outline" className="mt-4" onClick={() => live.refetch()}>
              Try again
            </Button>
          </div>
        ) : (live.data?.results.length ?? 0) === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center">
            <Ticket className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-medium">No live deals here yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Be the first business to publish an offer for this area.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button asChild variant="hero">
                <Link to="/deals/submit">Submit a Deal</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to={dealSearchHref({})}>Browse everywhere</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {live.data!.results.map((d) => (
              <DealResultCard key={d.id} deal={d} />
            ))}
          </div>
        )}
      </section>

      {(ending.data?.results.length ?? 0) > 0 && (
        <section className="border-t border-border/60 bg-muted/30 py-10">
          <div className="container">
            <header className="mb-5 flex items-end justify-between gap-4">
              <h2 className="flex items-center gap-2 text-xl font-bold md:text-2xl">
                <Timer className="h-5 w-5 text-rose-600" /> Ending soon
              </h2>
              <Button asChild variant="ghost">
                <Link to={dealSearchHref({ endingSoon: true, sort: "ending_soon" })}>
                  See all <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </header>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {ending.data!.results.map((d) => (
                <DealResultCard key={d.id} deal={d} compact />
              ))}
            </div>
          </div>
        </section>
      )}

      <Footer />
      <MobileNav />
    </div>
  );
};

export default Deals;
