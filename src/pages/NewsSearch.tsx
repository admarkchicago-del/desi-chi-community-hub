import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Filter, MapPin, Newspaper, RefreshCw, Search, X } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import {
  newsBreadcrumbs,
  newsHasFilterParams,
  newsPlaceIndexable,
  newsSearchIndexable,
  newsTopicIndexable,
} from "@/lib/seo/newsSeo";

import { NewsGridCard, NewsCardSkeleton } from "@/components/news/NewsCards";
import {
  trackNewsResultClick,
  trackNewsSearch,
  trackNewsTaxonomyView,
} from "@/lib/analytics/newsTrack";

import {
  newsDiscovery,
  newsCategoryPath,
  newsPlacePath,
  newsTopicPath,
  NEWS_SCOPE_LABEL,
  NEWS_SINCE_OPTIONS,
  type NewsCategoryDef,
  type NewsGeoScope,
  type NewsLocationDef,
  type NewsSearchRow,
  type NewsTopicDef,
} from "@/lib/news/public";

const PAGE = 12;

type Mode = "search" | "topic" | "place";

/**
 * /news/search, /news/topic/:slug and /news/place/:slug.
 *
 * One canonical discovery surface. Every result comes from the server-side
 * `news_public_search` engine, which only ever returns published stories.
 */
const NewsSearch = ({ mode = "search" }: { mode?: Mode }) => {
  const params = useParams();
  const [sp, setSp] = useSearchParams();

  const routeSlug = params.slug || null;
  const [rows, setRows] = useState<NewsSearchRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const [categories, setCategories] = useState<NewsCategoryDef[]>([]);
  const [topics, setTopics] = useState<NewsTopicDef[]>([]);
  const [locations, setLocations] = useState<NewsLocationDef[]>([]);
  const [place, setPlace] = useState<{ kind: "city" | "state"; name: string; state_code: string | null } | null>(null);

  const q = sp.get("q") || "";
  const category = sp.get("category");
  const topic = mode === "topic" ? routeSlug : sp.get("topic");
  const scope = sp.get("scope");
  const since = sp.get("since");
  const sort = (sp.get("sort") as "relevance" | "latest") || (q ? "relevance" : "latest");
  const cityParam = sp.get("city");
  const stateParam = sp.get("state");

  const placeIsState = mode === "place" && place?.kind === "state";
  const city = mode === "place" ? (placeIsState ? null : routeSlug) : cityParam;
  const state = mode === "place" ? (placeIsState ? place?.state_code ?? routeSlug : null) : stateParam;

  const [draft, setDraft] = useState(q);
  useEffect(() => setDraft(q), [q]);

  const activeTopic = topics.find((t) => t.slug === topic) || null;

  const heading =
    mode === "topic"
      ? activeTopic?.name || "Topic"
      : mode === "place"
        ? place?.name || "Location"
        : q
          ? `Results for “${q}”`
          : "Search News";

  // N5: a discovery surface is indexable only when it is a canonical
  // taxonomy/location landing page with real inventory and no filters applied.
  const filtered =
    newsHasFilterParams(sp) &&
    !(mode === "topic" && Array.from(sp.keys()).every((k) => k === "topic")) &&
    !(mode === "place" && Array.from(sp.keys()).every((k) => k === "city" || k === "state"));

  const indexable =
    mode === "topic"
      ? newsTopicIndexable({ known: !!activeTopic, articleCount: total, filtered })
      : mode === "place"
        ? newsPlaceIndexable({ known: !!place, articleCount: total, filtered })
        : newsSearchIndexable();

  const canonicalPath =
    mode === "topic" && routeSlug
      ? newsTopicPath(routeSlug)
      : mode === "place" && routeSlug
        ? newsPlacePath(routeSlug)
        : "/news/search";

  useDocumentMeta({
    title:
      mode === "topic"
        ? `${heading} news — DesiHerald`
        : mode === "place"
          ? `${heading} news — DesiHerald`
          : q
            ? `${q} — News search — DesiHerald`
            : "Search DesiHerald News",
    description:
      mode === "topic"
        ? activeTopic?.description || `Published DesiHerald stories on ${heading}.`
        : mode === "place"
          ? `Published DesiHerald stories from ${heading}.`
          : "Search published DesiHerald stories by keyword, section, topic, location and date.",
    canonicalPath,
    noindex: !indexable,
    jsonLd:
      indexable && mode !== "search"
        ? newsBreadcrumbs([
            { name: "Home", path: "/" },
            { name: "News", path: "/news" },
            { name: heading, path: canonicalPath },
          ])
        : null,
  });


  // Facets
  useEffect(() => {
    let cancelled = false;
    Promise.all([newsDiscovery.categories(), newsDiscovery.topics(), newsDiscovery.locations()])
      .then(([c, t, l]) => {
        if (cancelled) return;
        setCategories(c || []);
        setTopics(t || []);
        setLocations(l || []);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  // Resolve the place for /news/place/:slug
  useEffect(() => {
    if (mode !== "place" || !routeSlug) return;
    let cancelled = false;
    newsDiscovery
      .location(routeSlug)
      .then((p) => !cancelled && setPlace(p))
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [mode, routeSlug]);

  const key = [q, category, topic, city, state, scope, since, sort].join("|");
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) firstRender.current = false;
    setPage(0);
  }, [key]);

  // N6: a stable signature of the applied filters, used server-side to dedupe
  // repeated identical queries from the same session.
  const filterKey = [category, topic, city, state, scope, since, sort].map((v) => v ?? "").join("|");
  const analyticsSurface = mode === "topic" ? "news_topic" : mode === "place" ? "news_place" : "news_search";

  const load = useCallback(
    (pageIndex: number, append: boolean) => {
      if (mode === "place" && !place && routeSlug) return;
      setLoading(true);
      setError(null);
      newsDiscovery
        .search({
          q: q || null,
          category,
          topic,
          city,
          state,
          scope,
          since,
          sort,
          limit: PAGE,
          offset: pageIndex * PAGE,
        })
        .then((data) => {
          const list = data || [];
          const count = list[0]?.total_count ?? 0;
          setTotal(count);
          setRows((prev) => (append ? [...prev, ...list] : list));
          if (pageIndex === 0) {
            trackNewsSearch({
              query: q || null,
              resultCount: count,
              surface: analyticsSurface,
              filterKey,
              category,
            });
            if (mode === "topic" && routeSlug) trackNewsTaxonomyView("topic", routeSlug, count);
            if (mode === "place" && routeSlug) trackNewsTaxonomyView("place", routeSlug, count);
          }
        })
        .catch((e) => setError(e instanceof Error ? e.message : "Unable to search News."))
        .finally(() => setLoading(false));
    },
    [mode, place, routeSlug, q, category, topic, city, state, scope, since, sort, analyticsSurface, filterKey],
  );

  useEffect(() => { load(page, page > 0); }, [load, page]);


  const setParam = (name: string, value: string | null) => {
    const next = new URLSearchParams(sp);
    if (value) next.set(name, value); else next.delete(name);
    setSp(next, { replace: true });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setParam("q", draft.trim() || null);
  };

  const chips = useMemo(() => {
    const out: Array<{ label: string; clear: () => void }> = [];
    if (category) {
      const c = categories.find((x) => x.slug === category);
      out.push({ label: c?.label || category, clear: () => setParam("category", null) });
    }
    if (mode !== "topic" && topic) {
      const t = topics.find((x) => x.slug === topic);
      out.push({ label: t?.name || topic, clear: () => setParam("topic", null) });
    }
    if (mode !== "place" && cityParam) {
      const l = locations.find((x) => x.kind === "city" && x.slug === cityParam);
      out.push({ label: l?.name || cityParam, clear: () => setParam("city", null) });
    }
    if (mode !== "place" && stateParam) {
      out.push({ label: stateParam, clear: () => setParam("state", null) });
    }
    if (scope) out.push({ label: NEWS_SCOPE_LABEL[scope as NewsGeoScope] || scope, clear: () => setParam("scope", null) });
    if (since) {
      const s = NEWS_SINCE_OPTIONS.find((x) => x.value === since);
      out.push({ label: s?.label || since, clear: () => setParam("since", null) });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, topic, cityParam, stateParam, scope, since, categories, topics, locations, mode, sp]);

  const cityFacets = locations.filter((l) => l.kind === "city").slice(0, 12);
  const stateFacets = locations.filter((l) => l.kind === "state").slice(0, 12);
  const hasMore = rows.length < total;
  const showEmpty = !loading && !error && rows.length === 0;

  const FilterSelect = ({
    label, value, onChange, options,
  }: {
    label: string;
    value: string | null;
    onChange: (v: string | null) => void;
    options: Array<{ value: string; label: string }>;
  }) => (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="mt-1.5 w-full h-10 rounded-lg border border-border bg-background px-3 text-sm text-foreground"
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />

      <main>
        <section className="container pt-8 pb-4">
          <nav className="text-xs text-muted-foreground mb-2">
            <Link to="/news" className="hover:text-primary">News</Link>
            <span className="mx-1.5">/</span>
            <span className="text-secondary font-medium">
              {mode === "topic" ? "Topics" : mode === "place" ? "Locations" : "Search"}
            </span>
          </nav>
          <h1 className="text-2xl md:text-3xl font-extrabold text-secondary flex items-center gap-2">
            {mode === "place" && <MapPin className="h-6 w-6 text-primary" />}
            {heading}
          </h1>
          {mode === "topic" && activeTopic?.description && (
            <p className="text-muted-foreground mt-2 max-w-2xl">{activeTopic.description}</p>
          )}
          {mode === "place" && (
            <p className="text-muted-foreground mt-2 max-w-2xl">
              Published DesiHerald reporting connected to this location.
            </p>
          )}

          <form onSubmit={submit} className="mt-5 flex gap-2 max-w-2xl">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Search published stories…"
                className="pl-9"
                aria-label="Search News"
              />
            </div>
            <Button type="submit">Search</Button>
            <Button type="button" variant="outline" onClick={() => setShowFilters((s) => !s)} className="lg:hidden">
              <Filter className="h-4 w-4" />
            </Button>
          </form>

          {chips.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {chips.map((c, i) => (
                <button
                  key={`${c.label}-${i}`}
                  onClick={c.clear}
                  className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-semibold hover:bg-primary/20"
                >
                  {c.label} <X className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="container pb-16 grid lg:grid-cols-[260px_1fr] gap-8">
          {/* Filters */}
          <aside className={`${showFilters ? "block" : "hidden"} lg:block space-y-4`}>
            <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
              <FilterSelect
                label="Section"
                value={category}
                onChange={(v) => setParam("category", v)}
                options={categories.map((c) => ({ value: c.slug, label: c.label }))}
              />
              {mode !== "topic" && (
                <FilterSelect
                  label="Topic"
                  value={topic}
                  onChange={(v) => setParam("topic", v)}
                  options={topics.map((t) => ({ value: t.slug, label: t.name }))}
                />
              )}
              {mode !== "place" && (
                <>
                  <FilterSelect
                    label="City"
                    value={cityParam}
                    onChange={(v) => setParam("city", v)}
                    options={cityFacets.map((l) => ({ value: l.slug, label: `${l.name} (${l.article_count})` }))}
                  />
                  <FilterSelect
                    label="State"
                    value={stateParam}
                    onChange={(v) => setParam("state", v)}
                    options={stateFacets.map((l) => ({ value: l.state_code || l.slug, label: `${l.name} (${l.article_count})` }))}
                  />
                </>
              )}
              <FilterSelect
                label="Coverage"
                value={scope}
                onChange={(v) => setParam("scope", v)}
                options={Object.entries(NEWS_SCOPE_LABEL).map(([value, label]) => ({ value, label }))}
              />
              <FilterSelect
                label="Published"
                value={since}
                onChange={(v) => setParam("since", v)}
                options={NEWS_SINCE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
              />
              <FilterSelect
                label="Sort"
                value={sort}
                onChange={(v) => setParam("sort", v)}
                options={[
                  { value: "relevance", label: "Most relevant" },
                  { value: "latest", label: "Most recent" },
                ]}
              />
            </div>

            {topics.some((t) => t.article_count > 0) && (
              <div className="rounded-2xl border border-border bg-card p-4">
                <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Topics</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {topics.filter((t) => t.article_count > 0).slice(0, 14).map((t) => (
                    <Link key={t.slug} to={newsTopicPath(t.slug)}>
                      <Badge variant="secondary" className="text-[11px]">{t.name}</Badge>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {locations.length > 0 && (
              <div className="rounded-2xl border border-border bg-card p-4">
                <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Locations</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {locations.slice(0, 14).map((l) => (
                    <Link key={`${l.kind}-${l.slug}`} to={newsPlacePath(l.slug)}>
                      <Badge variant="outline" className="text-[11px]">
                        {l.name} · {l.article_count}
                      </Badge>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Results */}
          <div>
            {!loading && !error && (
              <p className="text-sm text-muted-foreground mb-4">
                {total} {total === 1 ? "story" : "stories"}
              </p>
            )}

            {error && (
              <div className="rounded-2xl border border-border bg-card p-8 text-center">
                <h2 className="text-lg font-bold text-secondary">Search is temporarily unavailable</h2>
                <p className="text-sm text-muted-foreground mt-2">{error}</p>
                <Button className="mt-5" onClick={() => load(0, false)}>
                  <RefreshCw className="h-4 w-4 mr-2" /> Try again
                </Button>
              </div>
            )}

            {loading && rows.length === 0 && (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {Array.from({ length: 6 }).map((_, i) => <NewsCardSkeleton key={i} />)}
              </div>
            )}

            {showEmpty && (
              <div className="rounded-2xl border border-border bg-card p-10 text-center">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-muted grid place-items-center text-muted-foreground">
                  <Newspaper className="h-7 w-7" />
                </div>
                <h2 className="mt-5 text-lg font-bold text-secondary">No published stories match this yet.</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Try a broader search, or clear a filter. We never show unpublished drafts.
                </p>
                <div className="mt-6 flex flex-wrap gap-3 justify-center">
                  <Button variant="outline" onClick={() => setSp(new URLSearchParams(), { replace: true })}>
                    Clear filters
                  </Button>
                  <Button asChild><Link to="/news">Back to News</Link></Button>
                </div>
              </div>
            )}

            {rows.length > 0 && (
              <>
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {rows.map((a, i) => (
                    <div key={a.id} className="flex flex-col">
                      <NewsGridCard
                        article={a}
                        surface={analyticsSurface}
                        position={i}
                        onOpen={() => trackNewsResultClick(a.id, analyticsSurface, i, q || null)}
                      />

                      {(a.place_label || (a.topics && a.topics.length > 0)) && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          {a.place_label && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3" /> {a.place_label}
                            </span>
                          )}
                          {(a.topics || []).slice(0, 2).map((t) => (
                            <Link key={t.slug} to={newsTopicPath(t.slug)} className="hover:text-primary">
                              #{t.name}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {hasMore && (
                  <div className="mt-8 text-center">
                    <Button variant="outline" disabled={loading} onClick={() => setPage((p) => p + 1)}>
                      {loading ? "Loading…" : "Load more stories"}
                    </Button>
                  </div>
                )}
              </>
            )}

            {categories.some((c) => c.article_count > 0) && (
              <div className="mt-10 pt-6 border-t border-border">
                <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-3">Browse sections</h2>
                <div className="flex flex-wrap gap-2">
                  {categories.filter((c) => c.article_count > 0).map((c) => (
                    <Link
                      key={c.slug}
                      to={newsCategoryPath(c.slug)}
                      className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-secondary hover:border-primary hover:text-primary"
                    >
                      {c.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default NewsSearch;
