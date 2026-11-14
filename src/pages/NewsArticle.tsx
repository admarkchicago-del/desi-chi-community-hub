import ResolvedMedia from "@/components/media/ResolvedMedia";
import { useEffect, useState } from "react";

import { Link, useParams, Navigate } from "react-router-dom";
import {
  Building2, CalendarDays, ChevronRight, Facebook, Link2, Linkedin,
  Newspaper, ShoppingBag, Twitter, Youtube,
} from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import NewsSubscribeForm from "@/components/news/NewsSubscribeForm";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import {
  NEWS_PUBLISHER,
  newsAbsolute,
  newsBreadcrumbs,
  newsDescription,
  newsImage,
  newsTitle,
} from "@/lib/seo/newsSeo";

import { absoluteUrl } from "@/lib/seo/indexRules";
import ArticleBody from "@/components/news/ArticleBody";
import { NewsGridCard, ClassificationTag, NewsCardSkeleton } from "@/components/news/NewsCards";
import { useNewsReadTracking } from "@/hooks/useNewsAnalytics";
import EntityReelsStrip from "@/components/reels/EntityReelsStrip";
import {
  trackNewsArticleView,
  trackNewsCrossModuleClick,
  trackNewsRelatedClick,
  trackNewsShare,
} from "@/lib/analytics/newsTrack";

import {
  newsPublic, newsArticlePath, newsCategoryPath,
  formatNewsDate, formatNewsDateTime, wasUpdatedAfterPublish,
  readingMinutes, CONTENT_CLASS_NOTE,
  type NewsArticleDetail, type NewsRelated,
} from "@/lib/news/public";

const PUBLIC_LISTING_STATUSES = ["published", "approved"] as const;

/* ---------------- Cross-module rails (real entities only) ---------------- */

const RailHeading = ({ eyebrow, title, icon: Icon }: { eyebrow: string; title: string; icon: typeof Building2 }) => (
  <div className="mb-5">
    <div className="text-xs font-bold uppercase tracking-widest text-primary">{eyebrow}</div>
    <h2 className="text-xl md:text-2xl font-bold text-secondary flex items-center gap-2 mt-1">
      <Icon className="h-5 w-5 text-primary" /> {title}
    </h2>
  </div>
);

const RelatedBusiness = ({ businessId, articleId }: { businessId: string | null; articleId?: string | null }) => {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let q = supabase.from("businesses")
        .select("id,slug,name,category,city,cover_image")
        .in("status", PUBLIC_LISTING_STATUSES).limit(3);
      if (businessId) q = supabase.from("businesses")
        .select("id,slug,name,category,city,cover_image")
        .eq("id", businessId).in("status", PUBLIC_LISTING_STATUSES).limit(1);
      const { data } = await q;
      if (!cancelled) setItems(data || []);
    })();
    return () => { cancelled = true; };
  }, [businessId]);
  if (!items.length) return null;
  return (
    <section className="container py-10 border-t border-border">
      <RailHeading eyebrow="From the Directory" title="Related businesses" icon={Building2} />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((b) => (
          <Link key={b.id} to={`/directory/${b.slug}`} onClick={() => articleId && trackNewsCrossModuleClick(articleId, "directory", b.id)} className="group bg-card border border-border/60 rounded-2xl overflow-hidden hover:shadow-card transition-smooth">
            {(
              <div className="aspect-[16/10] overflow-hidden">
                <ResolvedMedia module="directory" recordId={b.id} role="cover" fallback={null} src={b.cover_image} alt={b.name} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" />
              </div>
            )}
            <div className="p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-primary">{b.category}</div>
              <h3 className="mt-1 font-semibold text-secondary group-hover:text-primary line-clamp-2">{b.name}</h3>
              {b.city && <p className="text-xs text-muted-foreground mt-1">{b.city}</p>}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

const RelatedEvents = ({ eventId, articleId }: { eventId: string | null; articleId?: string | null }) => {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const base = supabase.from("events").select("id,slug,title,starts_at,location,cover_image").eq("status", "published");
      const { data } = eventId
        ? await base.eq("id", eventId).limit(1)
        : await base.gte("starts_at", new Date().toISOString()).order("starts_at", { ascending: true }).limit(4);
      if (!cancelled) setItems(data || []);
    })();
    return () => { cancelled = true; };
  }, [eventId]);
  if (!items.length) return null;
  return (
    <section className="container py-10 border-t border-border">
      <RailHeading eyebrow="What's next" title="Related events" icon={CalendarDays} />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((e) => (
          <Link key={e.id} to={`/events/${e.slug ?? e.id}`} onClick={() => articleId && trackNewsCrossModuleClick(articleId, "events", e.id)} className="group bg-card border border-border/60 rounded-2xl overflow-hidden hover:shadow-card transition-smooth">
            {<div className="aspect-[16/10] overflow-hidden"><ResolvedMedia module="events" recordId={e.id} role="poster" fallback={null} src={e.cover_image} alt={e.title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" /></div>}
            <div className="p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
                {new Date(e.starts_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
              </div>
              <h3 className="mt-1 font-semibold text-secondary group-hover:text-primary line-clamp-2 text-sm">{e.title}</h3>
              {e.location && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{e.location}</p>}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

const RelatedMarketplace = () => {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.rpc("marketplace_public_recent_listings", { _limit: 4 });
      if (!cancelled) setItems((data as any[]) || []);
    })();
    return () => { cancelled = true; };
  }, []);
  if (!items.length) return null;
  return (
    <section className="container py-10 border-t border-border">
      <RailHeading eyebrow="From the Marketplace" title="Recent listings" icon={ShoppingBag} />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((l: any) => {
          const img = Array.isArray(l.images) && l.images[0];
          return (
            <Link key={l.id} to={`/marketplace/listing/${l.id}`} className="group bg-card border border-border/60 rounded-2xl overflow-hidden hover:shadow-card transition-smooth">
              {<div className="aspect-square overflow-hidden"><ResolvedMedia module="marketplace" recordId={l.id} role="primary" fallback={null} src={img} alt={l.title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" /></div>}
              <div className="p-3">
                <h3 className="font-semibold text-secondary group-hover:text-primary line-clamp-2 text-sm">{l.title}</h3>
                {l.city && <p className="text-xs text-muted-foreground mt-1">{l.city}</p>}
                {l.price_cents != null && <p className="mt-1 text-sm font-bold text-primary">${(l.price_cents / 100).toLocaleString()}</p>}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
};

const RelatedVideos = () => {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from("videos")
        .select("id,title,url,thumbnail,youtube_id")
        .eq("status", "published").order("published_at", { ascending: false }).limit(3);
      if (!cancelled) setItems(data || []);
    })();
    return () => { cancelled = true; };
  }, []);
  if (!items.length) return null;
  return (
    <section className="container py-10 border-t border-border">
      <RailHeading eyebrow="Watch" title="DesiHeraldTV" icon={Youtube} />
      <div className="grid sm:grid-cols-3 gap-4">
        {items.map((v) => {
          const thumb = v.thumbnail || (v.youtube_id ? `https://img.youtube.com/vi/${v.youtube_id}/hqdefault.jpg` : null);
          return (
            <a key={v.id} href={v.url} target="_blank" rel="noreferrer" className="group bg-card border border-border/60 rounded-2xl overflow-hidden hover:shadow-card transition-smooth">
              {<div className="aspect-video overflow-hidden"><ResolvedMedia module="tv" recordId={v.id} role="thumbnail" variant="video_thumbnail" fallback={null} src={thumb} alt={v.title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" /></div>}
              <div className="p-3"><h3 className="font-semibold text-secondary group-hover:text-primary line-clamp-2 text-sm">{v.title}</h3></div>
            </a>
          );
        })}
      </div>
    </section>
  );
};

/* ---------------- Share bar ---------------- */
const ShareBar = ({ url, title, articleId }: { url: string; title: string; articleId?: string | null }) => {
  const enc = encodeURIComponent;
  const share = (channel: string) => { if (articleId) trackNewsShare(articleId, channel); };
  const copy = async () => {
    share("copy_link");
    try { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
    catch { toast.error("Could not copy the link"); }
  };
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Share this article">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-1">Share</span>
      <a aria-label="Share on X" onClick={() => share("x")} href={`https://twitter.com/intent/tweet?url=${enc(url)}&text=${enc(title)}`} target="_blank" rel="noreferrer" className="h-9 w-9 grid place-items-center rounded-full border border-border hover:border-primary hover:text-primary transition-smooth">
        <Twitter className="h-4 w-4" />
      </a>
      <a aria-label="Share on Facebook" onClick={() => share("facebook")} href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noreferrer" className="h-9 w-9 grid place-items-center rounded-full border border-border hover:border-primary hover:text-primary transition-smooth">
        <Facebook className="h-4 w-4" />
      </a>
      <a aria-label="Share on LinkedIn" onClick={() => share("linkedin")} href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`} target="_blank" rel="noreferrer" className="h-9 w-9 grid place-items-center rounded-full border border-border hover:border-primary hover:text-primary transition-smooth">
        <Linkedin className="h-4 w-4" />
      </a>
      <button type="button" aria-label="Copy article link" onClick={copy} className="h-9 w-9 grid place-items-center rounded-full border border-border hover:border-primary hover:text-primary transition-smooth">
        <Link2 className="h-4 w-4" />
      </button>
    </div>
  );
};


/* ---------------- Page ---------------- */
const NewsArticlePage = () => {
  const { category, slug } = useParams<{ category: string; slug: string }>();
  const [article, setArticle] = useState<NewsArticleDetail | null>(null);
  const [related, setRelated] = useState<NewsRelated[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [canonicalRedirect, setCanonicalRedirect] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setState("loading");
    setCanonicalRedirect(null);
    (async () => {
      try {
        // Exact category+slug match first; if the slug is published under a
        // different canonical category, redirect instead of serving a duplicate URL.
        let found = await newsPublic.article(category ?? null, slug);
        if (!found) {
          const anyCat = await newsPublic.article(null, slug);
          if (anyCat) {
            if (!cancelled) setCanonicalRedirect(newsArticlePath(anyCat));
            return;
          }
          // N5: an address the story used to live at forwards to its current one.
          const moved = await newsPublic.redirect(category ?? null, slug);
          if (moved) {
            if (!cancelled) setCanonicalRedirect(newsArticlePath(moved));
            return;
          }
        }
        if (cancelled) return;
        if (!found) { setState("missing"); return; }
        setArticle(found);
        setState("ready");
        newsPublic.related(found.id, 4).then((r) => !cancelled && setRelated(r || [])).catch(() => {});
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => { cancelled = true; };
  }, [category, slug]);

  const canonicalPath = article ? newsArticlePath(article) : `/news/${category}/${slug}`;
  const url = absoluteUrl(canonicalPath);
  const updated = article ? wasUpdatedAfterPublish(article.published_at, article.updated_at) : false;

  useDocumentMeta({media:{module:"news",recordId:article?.id,role:"cover"},
    title: article ? newsTitle(article) : "DesiHerald News",
    description: article ? newsDescription(article) : undefined,
    canonicalPath,
    image: article ? newsImage(article.cover_image) : null,
    noindex: !article,
    jsonLd: article
      ? [
          {
            "@context": "https://schema.org",
            "@type": article.content_class === "editorial" ? "NewsArticle" : "Article",
            headline: article.title.slice(0, 110),
            description: newsDescription(article),
            datePublished: article.first_published_at || article.published_at,
            dateModified: article.updated_at,
            mainEntityOfPage: { "@type": "WebPage", "@id": url },
            url,
            image: [newsAbsolute(newsImage(article.cover_image))],
            author: { "@type": "Person", name: article.author_name },
            publisher: NEWS_PUBLISHER,
            isAccessibleForFree: true,
            ...(article.content_class !== "editorial" ? { isBasedOn: article.source_url || undefined } : {}),
            ...(article.category_label ? { articleSection: article.category_label } : {}),
            ...(article.tags?.length ? { keywords: article.tags.join(", ") } : {}),
          },
          newsBreadcrumbs([
            { name: "Home", path: "/" },
            { name: "News", path: "/news" },
            ...(article.category
              ? [{ name: article.category_label || article.category, path: newsCategoryPath(article.category) }]
              : []),
            { name: article.title, path: canonicalPath },
          ]),
        ]
      : null,
  });

  // N6: audience measurement. The view is deduped per session and the server
  // re-checks that the story is genuinely published before it is counted.
  const bodyRef = useNewsReadTracking(state === "ready" && article ? article.id : null);
  useEffect(() => {
    if (state === "ready" && article) {
      trackNewsArticleView(article.id, { category: article.category });
    }
  }, [state, article]);

  if (canonicalRedirect) return <Navigate to={canonicalRedirect} replace />;


  if (state === "loading") {
    return (
      <div className="min-h-screen bg-background pb-16 lg:pb-0">
        <Header />
        <main className="container py-10 max-w-3xl space-y-4">
          <div className="h-4 w-40 bg-muted rounded animate-pulse" />
          <div className="h-10 w-full bg-muted rounded animate-pulse" />
          <div className="h-10 w-2/3 bg-muted rounded animate-pulse" />
          <NewsCardSkeleton />
        </main>
        <Footer />
        <MobileNav />
      </div>
    );
  }

  if (state !== "ready" || !article) {
    return (
      <div className="min-h-screen bg-background pb-16 lg:pb-0">
        <Header />
        <main className="container py-24">
          <div className="max-w-lg mx-auto text-center">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-muted grid place-items-center text-muted-foreground">
              <Newspaper className="h-7 w-7" />
            </div>
            <h1 className="mt-5 text-2xl font-bold text-secondary">
              {state === "error" ? "This story could not be loaded" : "This story isn't available"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {state === "error"
                ? "Something went wrong on our side. Please try again shortly."
                : "The article you're looking for may have been moved or is no longer published."}
            </p>
            <div className="mt-6 flex flex-wrap gap-3 justify-center">
              <Button asChild><Link to="/news">Latest News</Link></Button>
              <Button asChild variant="outline"><Link to="/">Go home</Link></Button>
            </div>
          </div>
        </main>
        <Footer />
        <MobileNav />
      </div>
    );
  }

  const mins = readingMinutes(article.body);
  const disclosure = CONTENT_CLASS_NOTE[article.content_class];

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <nav aria-label="Breadcrumb" className="container pt-6">
          <ol className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
            <li><Link to="/" className="hover:text-primary">Home</Link></li>
            <li aria-hidden="true"><ChevronRight className="h-3 w-3" /></li>
            <li><Link to="/news" className="hover:text-primary">News</Link></li>
            {article.category && (
              <>
                <li aria-hidden="true"><ChevronRight className="h-3 w-3" /></li>
                <li><Link to={newsCategoryPath(article.category)} className="hover:text-primary">{article.category_label || article.category}</Link></li>
              </>
            )}
          </ol>
        </nav>

        <article className="container py-6 max-w-3xl">
          <header>
            <div className="flex items-center gap-2 flex-wrap">
              {article.category && (
                <Link to={newsCategoryPath(article.category)} className="inline-flex items-center text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                  {article.category_label || article.category}
                </Link>
              )}
              <ClassificationTag value={article.content_class} />
              {article.is_breaking && (
                <span className="inline-flex items-center rounded-full bg-destructive/15 text-destructive px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">Breaking</span>
              )}
            </div>

            <h1 className="mt-3 text-3xl md:text-[2.6rem] font-extrabold leading-[1.15] tracking-tight text-secondary">
              {article.title}
            </h1>
            {article.subheadline && (
              <p className="mt-3 text-lg md:text-xl text-muted-foreground leading-relaxed">{article.subheadline}</p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="font-semibold text-secondary">{article.author_name}</span>
              <span aria-hidden="true">·</span>
              <time dateTime={article.published_at}>{formatNewsDate(article.published_at)}</time>
              {mins > 0 && (<><span aria-hidden="true">·</span><span>{mins} min read</span></>)}
            </div>
            {updated && (
              <p className="mt-1 text-xs text-muted-foreground">
                Updated <time dateTime={article.updated_at}>{formatNewsDateTime(article.updated_at)}</time>
              </p>
            )}

            {disclosure && (
              <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
                {disclosure}
              </p>
            )}

            <div className="mt-5 pb-5 border-b border-border">
              <ShareBar url={url} title={article.title} articleId={article.id} />
            </div>

          </header>

          {(
            <figure className="my-7">
              <ResolvedMedia module="news" recordId={article.id} role="cover" fallback={null} src={article.cover_image} alt={article.title} className="w-full rounded-2xl" />
              {article.source && (
                <figcaption className="mt-2 text-xs text-muted-foreground">Source: {article.source}</figcaption>
              )}
            </figure>
          )}

          <div className="mt-6" ref={bodyRef as any}>
            <ArticleBody body={article.body} />
          </div>


          {article.correction_note && (
            <aside className="mt-8 rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm">
              <span className="font-semibold text-secondary">Correction: </span>
              <span className="text-muted-foreground">{article.correction_note}</span>
            </aside>
          )}

          {article.source_url && (
            <p className="mt-6 text-sm text-muted-foreground">
              Source:{" "}
              <a href={article.source_url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
                {article.source || article.source_url}
              </a>
            </p>
          )}

          {!!article.tags?.length && (
            <div className="mt-8 flex flex-wrap gap-2">
              {article.tags.map((t) => (
                <span key={t} className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">#{t}</span>
              ))}
            </div>
          )}

          {(article.author_bio || article.author_name) && (
            <div className="mt-10 flex gap-4 items-start rounded-2xl border border-border bg-card p-5">
              {article.author_avatar
                ? <ResolvedMedia src={article.author_avatar} alt="" className="h-12 w-12 rounded-full object-cover" />
                : <div className="h-12 w-12 rounded-full bg-primary grid place-items-center text-primary-foreground font-bold text-xs">DH</div>}
              <div>
                <p className="font-semibold text-secondary">{article.author_name}</p>
                {article.author_bio && <p className="mt-1 text-sm text-muted-foreground">{article.author_bio}</p>}
              </div>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-border">
            <ShareBar url={url} title={article.title} articleId={article.id} />
          </div>
        </article>

        <section className="container py-6">
          <EntityReelsStrip kind="news" entityId={article.id} title="Watch related reels" />
        </section>

        {related.length > 0 && (
          <section className="container py-10 border-t border-border">
            <RailHeading eyebrow="Keep reading" title="Related stories" icon={Newspaper} />
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {related.map((r, i) => (
                <NewsGridCard
                  key={r.id}
                  article={r}
                  surface="article_related"
                  position={i}
                  onOpen={() => trackNewsRelatedClick(article.id, r.id, i)}
                />
              ))}
            </div>
          </section>
        )}

        <RelatedBusiness businessId={article.business_id} articleId={article.id} />

        <RelatedEvents eventId={article.related_event_id} articleId={article.id} />
        <RelatedMarketplace />
        <RelatedVideos />

        <section className="container py-8">
          <NewsSubscribeForm
            source="news_article"
            heading="Never miss a DesiHerald story"
            blurb="Get our reporting on South Asian America delivered to your inbox."
            className="max-w-2xl"
          />
        </section>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default NewsArticlePage;
