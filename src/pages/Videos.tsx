import ResolvedMedia from "@/components/media/ResolvedMedia";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Play, Search, Sparkles, Clock,
  Home, ListVideo, Users,
  UtensilsCrossed, Briefcase, Plane, Calendar, Tv,
  Loader2, AlertCircle,
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useVideos } from "@/hooks/useVideos";
import { videoHref, type PublicVideo } from "@/lib/videos/api";
import { VIDEO_CATEGORIES, formatDuration, isVideoCategory, labelForCategory, timeAgo, type VideoCategory } from "@/lib/videoCategories";
import { MIN_TV_CATEGORY_VIDEOS, tvCategoryIndexable } from "@/lib/seo/videoSeo";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";

/** How many videos a rail needs before it earns a place on the hub. */
const MIN_RAIL_ITEMS = 3;
const PAGE_SIZE = 12;

/* ---------------- Sidebar ---------------- */
const SidebarItem = ({ icon: Icon, label, active, onClick }: { icon: any; label: string; active?: boolean; onClick?: () => void }) => (
  <button
    onClick={onClick}
    aria-current={active ? "page" : undefined}
    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-smooth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
      active ? "bg-primary/15 text-primary font-semibold" : "text-white/70 hover:bg-white/5 hover:text-white"
    }`}
  >
    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
    <span className="truncate">{label}</span>
  </button>
);

const CATEGORY_ICONS: Record<VideoCategory, any> = {
  community_events: Calendar,
  food_restaurants: UtensilsCrossed,
  business_professionals: Briefcase,
  lifestyle_culture: Sparkles,
  travel_back_home: Plane,
  interviews_podcasts: Users,
};

const VideoSidebar = ({
  activeCat,
  counts,
  onSelect,
}: {
  activeCat: VideoCategory | "all";
  counts: Map<string, number>;
  onSelect: (c: VideoCategory | "all") => void;
}) => (
  <aside className="hidden lg:block w-64 shrink-0" aria-label="DesiHeraldTV categories">
    <nav className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-2 pb-6 space-y-6">
      <div className="space-y-1">
        <SidebarItem icon={Home} label="All videos" active={activeCat === "all"} onClick={() => onSelect("all")} />
      </div>
      <div className="border-t border-white/10 pt-4">
        <h2 className="px-3 text-[11px] font-bold uppercase tracking-wider text-white/40 mb-2">
          <ListVideo className="inline h-3 w-3 mr-1.5" aria-hidden="true" /> Categories
        </h2>
        <div className="space-y-1">
          {VIDEO_CATEGORIES.filter((c) => (counts.get(c.slug) ?? 0) > 0).map((c) => (
            <SidebarItem key={c.slug} icon={CATEGORY_ICONS[c.slug]} label={c.label} active={activeCat === c.slug} onClick={() => onSelect(c.slug)} />
          ))}
        </div>
      </div>
      <div className="rounded-2xl p-5 bg-gradient-to-br from-primary/20 via-primary/10 to-transparent border border-primary/20">
        <div className="h-9 w-9 rounded-lg bg-primary/20 grid place-items-center mb-3">
          <Tv className="h-4 w-4 text-primary" aria-hidden="true" />
        </div>
        <h2 className="text-sm font-bold text-white">Have a story on video?</h2>
        <p className="text-xs text-white/60 mt-1.5 leading-relaxed">
          Send it to our editors. Every submission is reviewed before it appears on DesiHeraldTV.
        </p>
        <Button asChild size="sm" variant="hero" className="mt-3 w-full h-9 rounded-lg">
          <Link to="/videos/submit">Submit a video</Link>
        </Button>
      </div>
    </nav>
  </aside>
);

/* ---------------- Hero ---------------- */
const VideoHero = ({ video, heading }: { video: PublicVideo; heading: string }) => {
  const duration = formatDuration(video.duration_seconds);
  return (
    <section className="grid lg:grid-cols-5 gap-6 lg:gap-8" aria-labelledby="tv-hero-title">
      <div className="lg:col-span-3 group relative rounded-2xl overflow-hidden bg-black">
        <ResolvedMedia module="tv" recordId={video.id} role="thumbnail" variant="video_thumbnail" src={video.thumbnail} className="w-full aspect-video object-cover opacity-90" fallback={<div className="w-full aspect-video bg-white/5" />} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
        {video.is_featured && (
          <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full bg-primary text-primary-foreground">
            <Sparkles className="h-3 w-3" aria-hidden="true" /> Editor&rsquo;s pick
          </span>
        )}
        {duration && (
          <span className="absolute bottom-4 right-4 px-2.5 py-1 rounded-md bg-black/80 backdrop-blur text-white text-xs font-semibold">
            {duration}
          </span>
        )}
        <Link
          to={videoHref(video)}
          className="absolute inset-0 grid place-items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-2xl"
          aria-label={`Watch ${video.title}`}
        >
          <span className="h-16 w-16 md:h-20 md:w-20 grid place-items-center rounded-full bg-primary/95 text-primary-foreground shadow-[0_0_60px_hsl(var(--primary)/0.6)] group-hover:scale-110 transition-transform">
            <Play className="h-7 w-7 md:h-9 md:w-9 fill-current ml-1" aria-hidden="true" />
          </span>
        </Link>
      </div>
      <div className="lg:col-span-2 flex flex-col justify-center">
        <span className="inline-flex w-fit items-center text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary/15 text-primary">
          {heading}
        </span>
        <h2 id="tv-hero-title" className="mt-4 text-2xl md:text-4xl font-bold tracking-tight text-white leading-tight break-words">
          {video.title}
        </h2>
        {video.description && (
          <p className="mt-3 text-white/70 leading-relaxed line-clamp-3">{video.description}</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/55">
          <span>{labelForCategory(video.category)}</span>
          <span className="opacity-40" aria-hidden="true">•</span>
          {video.channel_name && (
            <>
              <span className="truncate max-w-[14rem]">{video.channel_name}</span>
              <span className="opacity-40" aria-hidden="true">•</span>
            </>
          )}
          <time dateTime={video.published_at}>{timeAgo(video.published_at)}</time>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild variant="hero" size="lg" className="h-12 px-6 rounded-xl">
            <Link to={videoHref(video)}><Play className="h-4 w-4 fill-current" aria-hidden="true" /> Watch now</Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

/* ---------------- Card ---------------- */
export const TVVideoCard = ({ v }: { v: PublicVideo }) => {
  const duration = formatDuration(v.duration_seconds);
  return (
    <Link to={videoHref(v)} className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl">
      <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
        <ResolvedMedia module="tv" recordId={v.id} role="thumbnail" variant="video_thumbnail" src={v.thumbnail} alt="" className="w-full h-full object-cover" fallback={null} />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors" />
        {duration && (
          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/85 text-white text-[11px] font-semibold">{duration}</span>
        )}
        {v.is_sponsored && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400/95 text-black">
            <Sparkles className="h-3 w-3" aria-hidden="true" /> Sponsored
          </span>
        )}
        <span className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden="true">
          <span className="h-12 w-12 grid place-items-center rounded-full bg-primary/95 text-primary-foreground shadow-[0_0_40px_hsl(var(--primary)/0.6)]">
            <Play className="h-5 w-5 fill-current ml-0.5" />
          </span>
        </span>
      </div>
      <div className="mt-3">
        <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2 group-hover:text-primary transition-smooth">{v.title}</h3>
        <div className="mt-1.5 text-xs text-white/50 flex flex-wrap items-center gap-x-2">
          {v.channel_name && (
            <>
              <span className="truncate max-w-[10rem]">{v.channel_name}</span>
              <span className="opacity-40" aria-hidden="true">•</span>
            </>
          )}
          <time dateTime={v.published_at}>{timeAgo(v.published_at)}</time>
        </div>
      </div>
    </Link>
  );
};

/* ---------------- Latest side rail ---------------- */
const LatestPanel = ({ items }: { items: PublicVideo[] }) => {
  if (items.length < MIN_RAIL_ITEMS) return null;
  return (
    <aside className="rounded-2xl bg-white/[0.03] border border-white/10 p-5" aria-labelledby="tv-latest-rail">
      <h2 id="tv-latest-rail" className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2 mb-4">
        <Clock className="h-4 w-4 text-primary" aria-hidden="true" /> Recently published
      </h2>
      <div className="space-y-4">
        {items.slice(0, 5).map((it) => {
          const duration = formatDuration(it.duration_seconds);
          return (
            <Link key={it.id} to={videoHref(it)} className="group flex gap-3 items-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md">
              <div className="relative h-14 w-24 rounded-md overflow-hidden shrink-0 bg-black">
                <ResolvedMedia module="tv" recordId={it.id} role="thumbnail" variant="video_thumbnail" src={it.thumbnail} alt="" className="w-full h-full object-cover" fallback={null} />
                {duration && (
                  <span className="absolute bottom-1 right-1 text-[10px] font-semibold px-1 rounded bg-black/85 text-white">{duration}</span>
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-white leading-snug line-clamp-2 group-hover:text-primary transition-smooth">{it.title}</h3>
                <time dateTime={it.published_at} className="text-[11px] text-white/45 mt-1 block">{timeAgo(it.published_at)}</time>
              </div>
            </Link>
          );
        })}
      </div>
    </aside>
  );
};

/* ---------------- Channel card ---------------- */
const TVChannelCard = () => (
  <aside className="rounded-2xl overflow-hidden bg-gradient-to-br from-primary/15 via-secondary to-secondary border border-white/10">
    <div className="h-20 bg-gradient-to-r from-primary/40 to-primary/10" />
    <div className="p-5 -mt-10">
      <div className="h-16 w-16 rounded-2xl bg-primary grid place-items-center text-primary-foreground shadow-lg">
        <Tv className="h-7 w-7" aria-hidden="true" />
      </div>
      <h2 className="mt-3 text-base font-bold text-white">DesiHeraldTV</h2>
      <p className="text-xs text-white/60 mt-1.5 leading-relaxed">
        Long-form interviews, community coverage and original programming — reviewed by our editors before publishing.
      </p>
      <div className="mt-4 space-y-2">
        <Button asChild variant="hero" size="sm" className="w-full h-10 rounded-lg">
          <Link to="/videos/submit">Submit your video</Link>
        </Button>
      </div>
    </div>
  </aside>
);

/* ---------------- Category rail ---------------- */
const CategoryRow = ({ slug, items }: { slug: VideoCategory; items: PublicVideo[] }) => {
  // Rails exist to organise real inventory, never to pad the page.
  if (items.length < MIN_RAIL_ITEMS) return null;
  const meta = VIDEO_CATEGORIES.find((c) => c.slug === slug)!;
  return (
    <section aria-labelledby={`tv-rail-${slug}`}>
      <div className="flex items-end justify-between mb-4 gap-3">
        <div className="min-w-0">
          <h2 id={`tv-rail-${slug}`} className="text-xl md:text-2xl font-bold text-white tracking-tight">{meta.label}</h2>
          <p className="text-sm text-white/55 mt-1">{meta.subtitle}</p>
        </div>
        <Link to={`/videos/c/${slug}`} className="shrink-0 text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
          View all
        </Link>
      </div>
      <div className="flex gap-4 md:gap-5 overflow-x-auto scrollbar-none pb-2 -mx-1 px-1 snap-x">
        {items.slice(0, 12).map((v) => (
          <div key={v.id} className="w-[260px] md:w-[300px] shrink-0 snap-start">
            <TVVideoCard v={v} />
          </div>
        ))}
      </div>
    </section>
  );
};

/* ---------------- Empty state ---------------- */
const TVEmptyState = () => (
  <section className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-16 text-center">
    <span className="mx-auto h-14 w-14 grid place-items-center rounded-2xl bg-primary/15 text-primary">
      <Tv className="h-7 w-7" aria-hidden="true" />
    </span>
    <h2 className="mt-5 text-2xl md:text-3xl font-bold text-white tracking-tight">
      DesiHeraldTV is preparing its first stories
    </h2>
    <p className="mt-3 text-white/60 max-w-xl mx-auto leading-relaxed">
      No videos have been published yet. Our editors are building the first slate of
      interviews, community coverage and long-form features. Check back soon.
    </p>
    <div className="mt-6 flex flex-wrap justify-center gap-3">
      <Button asChild variant="hero" className="rounded-xl">
        <Link to="/videos/submit">Submit a video</Link>
      </Button>
      <Button asChild className="rounded-xl bg-white/10 text-white hover:bg-white/15 border border-white/15">
        <Link to="/reels">Watch Reels instead</Link>
      </Button>
    </div>
  </section>
);

/* ---------------- Filter pills ---------------- */
const FilterPills = ({
  active,
  counts,
  onChange,
}: {
  active: VideoCategory | "all";
  counts: Map<string, number>;
  onChange: (v: VideoCategory | "all") => void;
}) => {
  const opts: Array<{ label: string; value: VideoCategory | "all" }> = [
    { label: "All", value: "all" },
    // Only categories with real inventory are offered.
    ...VIDEO_CATEGORIES.filter((c) => (counts.get(c.slug) ?? 0) > 0).map((c) => ({ label: c.label, value: c.slug as VideoCategory })),
  ];
  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-none" role="group" aria-label="Filter videos by category">
      {opts.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={active === o.value}
          className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-smooth min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            active === o.value ? "bg-primary text-primary-foreground" : "bg-white/5 text-white/75 hover:bg-white/10"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
};

/* ---------------- Page ---------------- */
const Videos = () => {
  const { category: categoryParam } = useParams<{ category?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useVideos();

  const routeCategory: VideoCategory | "all" =
    categoryParam && isVideoCategory(categoryParam) ? categoryParam : "all";
  const unknownCategoryRoute = Boolean(categoryParam) && routeCategory === "all";

  const [active, setActive] = useState<VideoCategory | "all">(routeCategory);
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => setActive(routeCategory), [routeCategory]);
  useEffect(() => setVisible(PAGE_SIZE), [active, query]);

  const videos = useMemo(() => data ?? [], [data]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    videos.forEach((v) => m.set(v.category, (m.get(v.category) ?? 0) + 1));
    return m;
  }, [videos]);

  const filtered = useMemo(() => {
    let v = videos;
    if (active !== "all") v = v.filter((x) => x.category === active);
    if (query.trim()) {
      const q = query.toLowerCase();
      v = v.filter((x) =>
        x.title.toLowerCase().includes(q) ||
        (x.description ?? "").toLowerCase().includes(q) ||
        labelForCategory(x.category).toLowerCase().includes(q) ||
        (x.channel_name ?? "").toLowerCase().includes(q) ||
        (x.publisher_name ?? "").toLowerCase().includes(q) ||
        (x.tags ?? []).some((t) => t.toLowerCase().includes(q)),
      );
    }
    return v;
  }, [videos, active, query]);

  // Latest = canonical publication order. Featured is an explicit editorial
  // flag, never a popularity proxy — DesiHeraldTV has no view telemetry yet.
  const latest = useMemo(
    () => [...videos].sort((a, b) => +new Date(b.published_at) - +new Date(a.published_at)),
    [videos],
  );
  const featured = videos.find((v) => v.is_featured) ?? latest[0] ?? null;
  const byCategory = (slug: VideoCategory) => latest.filter((v) => v.category === slug);
  const isFiltering = active !== "all" || query.trim().length > 0;
  const isSearching = query.trim().length > 0;

  const catMeta = active !== "all" ? VIDEO_CATEGORIES.find((c) => c.slug === active) : undefined;
  const inventoryForActive = active === "all" ? videos.length : counts.get(active) ?? 0;

  useDocumentMeta({
    title: catMeta
      ? `${catMeta.label} videos — DesiHeraldTV`
      : "DesiHeraldTV — Community video from DesiHerald",
    description: catMeta
      ? `${catMeta.subtitle}. Watch ${catMeta.label.toLowerCase()} videos published by DesiHerald editors.`
      : "Long-form interviews, community coverage and original programming for the South Asian community, published by DesiHerald editors.",
    canonicalPath: catMeta ? `/videos/c/${catMeta.slug}` : "/videos",
    image: featured?.thumbnail ?? null,
    noindex: catMeta
      ? !tvCategoryIndexable({ known: true, videoCount: inventoryForActive, filtered: isSearching })
      : isSearching,
  });

  const selectCategory = (c: VideoCategory | "all") => {
    setActive(c);
    if (categoryParam || c !== "all") navigate(c === "all" ? "/videos" : `/videos/c/${c}`);
  };

  return (
    <div className="dark min-h-screen bg-background pb-16 lg:pb-0 overflow-x-hidden">
      <Header />

      <div className="container py-6 md:py-8">
        <div className="flex gap-8">
          <VideoSidebar activeCat={active} counts={counts} onSelect={selectCategory} />

          <main className="flex-1 min-w-0 space-y-10 md:space-y-12">
            <h1 className="sr-only">{catMeta ? `${catMeta.label} on DesiHeraldTV` : "DesiHeraldTV"}</h1>

            {isLoading ? (
              <div className="grid place-items-center py-20 text-white/60" role="status" aria-live="polite">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
                <span className="sr-only">Loading DesiHeraldTV</span>
              </div>
            ) : isError ? (
              <div className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-white/80 flex items-center gap-2" role="alert">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Couldn&rsquo;t load DesiHeraldTV right now. Please try again later.
              </div>
            ) : videos.length === 0 ? (
              <TVEmptyState />
            ) : (
              <>
                {!isFiltering && featured && (
                  <VideoHero video={featured} heading={featured.is_featured ? "Featured" : "Latest"} />
                )}

                <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
                  <FilterPills active={active} counts={counts} onChange={selectCategory} />
                  <div className="relative md:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40 z-10" aria-hidden="true" />
                    <SearchAutocomplete
                      value={query}
                      onChange={setQuery}
                      scope="videos"
                      onSubmit={(v) => setQuery(v)}
                      renderInput={({ value, onChange, onFocus, onKeyDown, ...aria }) => (
                        <Input
                          value={value}
                          onChange={(e) => onChange(e.target.value)}
                          onFocus={onFocus}
                          onKeyDown={onKeyDown}
                          placeholder="Search videos…"
                          aria-label="Search DesiHeraldTV"
                          className="pl-9 bg-white/5 border-white/10 text-white placeholder:text-white/40"
                          {...aria}
                        />
                      )}
                    />
                  </div>
                </div>

                {unknownCategoryRoute && (
                  <p className="text-sm text-white/60">
                    That category doesn&rsquo;t exist on DesiHeraldTV. Showing everything instead.
                  </p>
                )}

                {isFiltering && (
                  <section aria-live="polite">
                    <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight mb-4">
                      {catMeta && !isSearching
                        ? catMeta.label
                        : `${filtered.length} result${filtered.length === 1 ? "" : "s"}`}
                    </h2>
                    {filtered.length === 0 ? (
                      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-8 text-center">
                        <p className="text-white/70">
                          {isSearching
                            ? "No published videos match your search yet."
                            : "Nothing has been published in this category yet."}
                        </p>
                        <Button asChild variant="hero" className="mt-4 rounded-xl">
                          <Link to="/videos">Browse all videos</Link>
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                          {filtered.slice(0, visible).map((v) => <TVVideoCard key={v.id} v={v} />)}
                        </div>
                        {filtered.length > visible && (
                          <div className="mt-8 text-center">
                            <Button
                              onClick={() => setVisible((n) => n + PAGE_SIZE)}
                              className="rounded-xl bg-white/10 text-white hover:bg-white/15 border border-white/15"
                            >
                              Load more videos
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </section>
                )}

                {!isFiltering && (
                  <>
                    <div className="grid lg:grid-cols-3 gap-8">
                      <div className="lg:col-span-2 min-w-0">
                        <section aria-labelledby="tv-latest">
                          <h2 id="tv-latest" className="text-xl md:text-2xl font-bold text-white tracking-tight mb-4">
                            Latest on DesiHeraldTV
                          </h2>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            {latest.slice(0, visible).map((v) => <TVVideoCard key={v.id} v={v} />)}
                          </div>
                          {latest.length > visible && (
                            <div className="mt-6">
                              <Button
                                onClick={() => setVisible((n) => n + PAGE_SIZE)}
                                className="rounded-xl bg-white/10 text-white hover:bg-white/15 border border-white/15"
                              >
                                Load more videos
                              </Button>
                            </div>
                          )}
                        </section>
                      </div>
                      <div className="space-y-8">
                        <LatestPanel items={latest.slice(1)} />
                        <TVChannelCard />
                      </div>
                    </div>

                    {VIDEO_CATEGORIES.map((c) => (
                      <CategoryRow key={c.slug} slug={c.slug} items={byCategory(c.slug)} />
                    ))}
                  </>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default Videos;
export { MIN_RAIL_ITEMS, MIN_TV_CATEGORY_VIDEOS };
