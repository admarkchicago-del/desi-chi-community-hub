import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronRight, Newspaper, RefreshCw } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import NotFound from "@/pages/NotFound";
import { Button } from "@/components/ui/button";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { newsBreadcrumbs, newsSectionIndexable } from "@/lib/seo/newsSeo";

import {
  newsPublic,
  newsCategoryPath,
  type NewsCard,
  type NewsCategoryDef,
} from "@/lib/news/public";
import { NewsGridCard, NewsLeadCard, NewsCardSkeleton } from "@/components/news/NewsCards";
import { trackNewsTaxonomyView } from "@/lib/analytics/newsTrack";


const PAGE_SIZE = 12;

/**
 * /news/:category — real, database-backed section page.
 * The category slug is validated against the canonical news_categories table;
 * unknown slugs render the standard not-found page rather than inventing one.
 */
const NewsCategory = () => {
  const { category: slug } = useParams<{ category: string }>();
  const [categories, setCategories] = useState<NewsCategoryDef[] | null>(null);
  const [rows, setRows] = useState<NewsCard[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const def = categories?.find((c) => c.slug === slug) ?? null;
  const unknown = categories !== null && !def;

  // N5: a section page earns indexation only once it holds real inventory,
  // using the same threshold the sitemap generator applies.
  const indexable = !!def && newsSectionIndexable({ known: true, articleCount: total });

  useDocumentMeta({
    title: def ? `${def.label} — DesiHerald News` : "DesiHerald News",
    description: def?.tagline || def?.description || undefined,
    canonicalPath: slug ? newsCategoryPath(slug) : "/news",
    noindex: unknown || !indexable,
    jsonLd:
      indexable && slug
        ? newsBreadcrumbs([
            { name: "Home", path: "/" },
            { name: "News", path: "/news" },
            { name: def!.label, path: newsCategoryPath(slug) },
          ])
        : null,
  });


  useEffect(() => {
    let cancelled = false;
    newsPublic.categories()
      .then((c) => !cancelled && setCategories(c || []))
      .catch(() => !cancelled && setCategories([]));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    newsPublic.cards({ category: slug, limit: PAGE_SIZE, offset: 0 })
      .then((r) => {
        if (cancelled) return;
        setRows(r || []);
        setTotal(r?.[0]?.total_count ?? 0);
        // N6: section landing exposure, deduped server-side per session.
        trackNewsTaxonomyView("category", slug, r?.[0]?.total_count ?? 0);
      })

      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Unable to load stories."))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [slug, reloadKey]);

  const loadMore = async () => {
    if (!slug) return;
    setLoadingMore(true);
    try {
      const more = await newsPublic.cards({ category: slug, limit: PAGE_SIZE, offset: rows.length });
      setRows((prev) => [...prev, ...(more || [])]);
    } catch { /* keep what we have */ } finally {
      setLoadingMore(false);
    }
  };

  if (unknown) return <NotFound />;

  const lead = rows[0] ?? null;
  const grid = rows.slice(1);
  const isEmpty = !loading && !error && rows.length === 0;

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <nav aria-label="Breadcrumb" className="container pt-6">
          <ol className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <li><Link to="/" className="hover:text-primary">Home</Link></li>
            <li aria-hidden="true"><ChevronRight className="h-3 w-3" /></li>
            <li><Link to="/news" className="hover:text-primary">News</Link></li>
            <li aria-hidden="true"><ChevronRight className="h-3 w-3" /></li>
            <li className="text-secondary font-medium">{def?.label ?? "…"}</li>
          </ol>
        </nav>

        <header className="container pt-5 pb-6 border-b border-border">
          {def?.kicker && <p className="text-xs font-bold uppercase tracking-widest text-primary">{def.kicker}</p>}
          <h1 className="text-3xl md:text-4xl font-extrabold text-secondary mt-1">{def?.label ?? ""}</h1>
          {def?.tagline && <p className="mt-2 text-muted-foreground max-w-2xl">{def.tagline}</p>}
        </header>

        {loading && (
          <section className="container py-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => <NewsCardSkeleton key={i} />)}
          </section>
        )}

        {error && (
          <section className="container py-16 text-center">
            <h2 className="text-lg font-bold text-secondary">These stories are temporarily unavailable</h2>
            <Button className="mt-5" onClick={() => setReloadKey((k) => k + 1)}>
              <RefreshCw className="h-4 w-4 mr-2" /> Try again
            </Button>
          </section>
        )}

        {isEmpty && (
          <section className="container py-20">
            <div className="max-w-lg mx-auto text-center">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-muted grid place-items-center text-muted-foreground">
                <Newspaper className="h-7 w-7" />
              </div>
              <h2 className="mt-5 text-xl font-bold text-secondary">No stories in {def?.label} yet.</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                This section has not published its first story. Browse the rest of DesiHerald News in the meantime.
              </p>
              <div className="mt-6 flex flex-wrap gap-3 justify-center">
                <Button asChild><Link to="/news">Latest News</Link></Button>
              </div>
            </div>
          </section>
        )}

        {!loading && !error && lead && (
          <section className="container py-8 space-y-8">
            <NewsLeadCard article={lead} surface="news_category" position={0} />
            {grid.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {grid.map((a, i) => <NewsGridCard key={a.id} article={a} surface="news_category" position={i + 1} />)}
              </div>
            )}
            {rows.length < total && (
              <div className="text-center">
                <Button variant="outline" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? "Loading…" : "Load more stories"}
                </Button>
              </div>
            )}
          </section>
        )}

        {categories && categories.length > 0 && (
          <section className="container py-8 border-t border-border">
            <h2 className="text-sm font-bold uppercase tracking-widest text-secondary mb-4">Other sections</h2>
            <div className="flex flex-wrap gap-2">
              {categories.filter((c) => c.slug !== slug).map((c) => (
                <Link
                  key={c.slug}
                  to={newsCategoryPath(c.slug)}
                  className="rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-secondary hover:border-primary hover:text-primary transition-smooth"
                >
                  {c.label}
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default NewsCategory;
