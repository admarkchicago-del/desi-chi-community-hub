import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, MapPin, Newspaper, RefreshCw, Search } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { NEWS_PUBLISHER, newsAbsolute } from "@/lib/seo/newsSeo";

import {
  newsPublic,
  newsArticlePath,
  newsCategoryPath,
  type NewsCard,
  type NewsCategoryDef,
} from "@/lib/news/public";
import NewsSubscribeForm from "@/components/news/NewsSubscribeForm";
import { NewsGridCard, NewsLeadCard, NewsRowCard, NewsCardSkeleton } from "@/components/news/NewsCards";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { newsDiscovery, newsPlacePath, newsTopicPath, type NewsLocationDef, type NewsTopicDef } from "@/lib/news/public";

/**
 * /news — DesiHerald News landing.
 *
 * Every story on this page comes from the server-side public News query layer,
 * which returns published articles only. When the newsroom has published
 * nothing, this page truthfully shows nothing.
 */
const News = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [featured, setFeatured] = useState<NewsCard[]>([]);
  const [latest, setLatest] = useState<NewsCard[]>([]);
  const [breaking, setBreaking] = useState<NewsCard[]>([]);
  const [categories, setCategories] = useState<NewsCategoryDef[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [topics, setTopics] = useState<NewsTopicDef[]>([]);
  const [locations, setLocations] = useState<NewsLocationDef[]>([]);
  const [term, setTerm] = useState("");
  const navigate = useNavigate();

  useDocumentMeta({
    title: "DesiHerald News — South Asian America, reported daily",
    description:
      "Original reporting on the people, businesses, politics and culture of South Asian America — from DesiHerald's newsroom.",
    canonicalPath: "/news",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "DesiHerald News",
      url: newsAbsolute("/news"),
      isPartOf: NEWS_PUBLISHER,
      publisher: NEWS_PUBLISHER,
    },
  });


  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      newsPublic.cards({ featured: true, limit: 1 }),
      newsPublic.cards({ limit: 25 }),
      newsPublic.cards({ breaking: true, limit: 3 }),
      newsPublic.categories(),
    ])
      .then(([f, l, b, c]) => {
        if (cancelled) return;
        setFeatured(f || []);
        setLatest(l || []);
        setBreaking(b || []);
        setCategories(c || []);
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Unable to load News."))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [reloadKey]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([newsDiscovery.topics(), newsDiscovery.locations()])
      .then(([t, l]) => {
        if (cancelled) return;
        setTopics((t || []).filter((x) => x.article_count > 0));
        setLocations((l || []).filter((x) => x.article_count > 0));
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const lead = featured[0] ?? latest[0] ?? null;
  const rest = latest.filter((a) => a.id !== lead?.id);
  const secondary = rest.slice(0, 3);
  const grid = rest.slice(3, 12);
  const activeCategories = categories.filter((c) => c.article_count > 0);
  const isEmpty = !loading && !error && latest.length === 0;

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />

      {/* Breaking — only real, editorially flagged published stories */}
      {breaking.length > 0 && (
        <div className="bg-destructive text-destructive-foreground">
          <div className="container flex items-center gap-3 py-2 overflow-x-auto">
            <span className="inline-flex items-center gap-1.5 shrink-0 text-[11px] font-bold uppercase tracking-wider">
              <AlertTriangle className="h-3.5 w-3.5" /> Breaking
            </span>
            <div className="flex items-center gap-6 min-w-0">
              {breaking.map((b) => (
                <Link key={b.id} to={newsArticlePath(b)} className="text-xs md:text-sm hover:underline whitespace-nowrap">
                  {b.title}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      <main>
        <section className="container pt-8 pb-4">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">DesiHerald</p>
          <h1 className="text-3xl md:text-4xl font-extrabold text-secondary mt-1">News</h1>
          <p className="text-muted-foreground mt-2 max-w-2xl">
            Reporting on the people, businesses, politics and culture of South Asian America.
          </p>

          <form
            onSubmit={(e) => { e.preventDefault(); navigate(`/news/search?q=${encodeURIComponent(term.trim())}`); }}
            className="mt-5 flex gap-2 max-w-xl"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search News by keyword, topic or city…"
                className="pl-9"
                aria-label="Search News"
              />
            </div>
            <Button type="submit">Search</Button>
          </form>

          {(topics.length > 0 || locations.length > 0) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {topics.slice(0, 8).map((t) => (
                <Link key={t.slug} to={newsTopicPath(t.slug)}>
                  <Badge variant="secondary" className="text-[11px]">{t.name}</Badge>
                </Link>
              ))}
              {locations.slice(0, 6).map((l) => (
                <Link key={`${l.kind}-${l.slug}`} to={newsPlacePath(l.slug)}>
                  <Badge variant="outline" className="text-[11px] gap-1">
                    <MapPin className="h-3 w-3" /> {l.name}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Category rail */}
        {activeCategories.length > 0 && (
          <nav aria-label="News categories" className="container pb-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {activeCategories.map((c) => (
                <Link
                  key={c.slug}
                  to={newsCategoryPath(c.slug)}
                  className="shrink-0 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-secondary hover:border-primary hover:text-primary transition-smooth"
                >
                  {c.label}
                </Link>
              ))}
            </div>
          </nav>
        )}

        {loading && (
          <section className="container py-4 grid lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2"><NewsCardSkeleton /></div>
            <div className="space-y-4">
              <NewsCardSkeleton variant="row" />
              <NewsCardSkeleton variant="row" />
              <NewsCardSkeleton variant="row" />
            </div>
          </section>
        )}

        {error && (
          <section className="container py-16">
            <div className="max-w-md mx-auto text-center rounded-2xl border border-border bg-card p-8">
              <h2 className="text-lg font-bold text-secondary">News is temporarily unavailable</h2>
              <p className="text-sm text-muted-foreground mt-2">
                We could not load stories just now. Please try again in a moment.
              </p>
              <Button className="mt-5" onClick={() => setReloadKey((k) => k + 1)}>
                <RefreshCw className="h-4 w-4 mr-2" /> Try again
              </Button>
            </div>
          </section>
        )}

        {isEmpty && (
          <section className="container py-20">
            <div className="max-w-lg mx-auto text-center">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-muted grid place-items-center text-muted-foreground">
                <Newspaper className="h-7 w-7" />
              </div>
              <h2 className="mt-5 text-xl font-bold text-secondary">DesiHerald News is preparing its first stories.</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Our newsroom is at work. Check back soon — or explore what else is happening in the community.
              </p>
              <div className="mt-6 flex flex-wrap gap-3 justify-center">
                <Button asChild><Link to="/events">Browse events</Link></Button>
                <Button asChild variant="outline"><Link to="/directory">Explore the directory</Link></Button>
              </div>
            </div>
          </section>
        )}

        {!loading && !error && lead && (
          <>
            <section className="container py-4 grid lg:grid-cols-3 gap-5 lg:gap-6">
              <div className="lg:col-span-2">
                <NewsLeadCard article={lead} surface="news_hub_lead" position={0} />
              </div>
              {secondary.length > 0 && (
                <div className="space-y-5">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-secondary">Latest</h2>
                  {secondary.map((a, i) => <NewsRowCard key={a.id} article={a} surface="news_hub_rail" position={i} />)}
                </div>
              )}
            </section>

            {grid.length > 0 && (
              <section className="container py-8">
                <div className="flex items-end justify-between mb-4">
                  <h2 className="text-xl md:text-2xl font-bold text-secondary">More from the newsroom</h2>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {grid.map((a, i) => <NewsGridCard key={a.id} article={a} surface="news_hub_grid" position={i} />)}
                </div>
              </section>
            )}

            {activeCategories.length > 0 && (
              <section className="container py-8 border-t border-border">
                <h2 className="text-xl md:text-2xl font-bold text-secondary mb-4">Sections</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeCategories.map((c) => (
                    <Link
                      key={c.slug}
                      to={newsCategoryPath(c.slug)}
                      className="group rounded-2xl border border-border bg-card p-5 hover:shadow-card transition-smooth"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-bold text-secondary group-hover:text-primary transition-smooth">{c.label}</h3>
                        <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary" />
                      </div>
                      {c.tagline && <p className="mt-1.5 text-sm text-muted-foreground line-clamp-2">{c.tagline}</p>}
                      <p className="mt-3 text-xs text-muted-foreground">
                        {c.article_count} {c.article_count === 1 ? "story" : "stories"}
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
        <section className="container py-10 border-t border-border">
          <NewsSubscribeForm source="news_hub" className="max-w-2xl" />
        </section>
      </main>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default News;
