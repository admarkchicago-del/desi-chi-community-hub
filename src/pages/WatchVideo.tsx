import ResolvedMedia from "@/components/media/ResolvedMedia";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft, MapPin, Share2, Calendar, Tag, Sparkles, Loader2,
  Clock, Newspaper, ExternalLink, Play,
} from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { useVideo, useRelatedVideos } from "@/hooks/useVideos";
import { videoHref } from "@/lib/videos/api";
import { formatDuration, labelForCategory, timeAgo } from "@/lib/videoCategories";
import { tvVideoDescription, tvVideoJsonLd, tvVideoTitle, tvVideoIndexable, tvWatchPath } from "@/lib/seo/videoSeo";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { toast } from "@/hooks/use-toast";

/** Provider label used for the "watch at source" attribution link. */
const providerLabel = (p: string) =>
  p === "vimeo" ? "Vimeo" : p === "youtube" ? "YouTube" : "the original source";

const WatchVideo = () => {
  const { id } = useParams<{ id: string }>();
  const { data: video, isLoading, isError } = useVideo(id);
  const { data: related = [] } = useRelatedVideos(video?.id, 8);

  // Click-to-play: no third-party iframe is mounted until the reader asks for
  // it, so the provider sets no cookies on arrival.
  const [playing, setPlaying] = useState(false);
  useEffect(() => setPlaying(false), [video?.id]);

  const duration = formatDuration(video?.duration_seconds);

  // VideoObject is emitted only for records complete enough to be indexed,
  // so structured data never over-claims what the page actually offers.
  const jsonLd = useMemo(
    () => (video && tvVideoIndexable(video) ? tvVideoJsonLd(video) : null),
    [video],
  );

  useDocumentMeta({media:{module:"tv",recordId:video?.id,role:"thumbnail"},
    title: video ? tvVideoTitle(video) : "Video — DesiHeraldTV",
    description: video
      ? tvVideoDescription(video)
      : "Watch community video coverage on DesiHeraldTV.",
    canonicalPath: video ? tvWatchPath(video) : "/videos",
    image: video?.thumbnail ?? null,
    type: "video.other",
    jsonLd,
    // Thin or incomplete records are deliberately kept out of the index.
    noindex: !video || !tvVideoIndexable(video),
  });

  const share = async () => {
    if (!video) return;
    const url = `${window.location.origin}${videoHref(video)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: video.title, url });
        return;
      } catch { /* user cancelled */ }
    }
    await navigator.clipboard.writeText(url);
    toast({ title: "Link copied", description: "Share it with your community." });
  };

  return (
    <div className="dark min-h-screen bg-background pb-16 lg:pb-0 overflow-x-hidden">
      <Header />

      <div className="container py-6 md:py-8">
        <Link
          to="/videos"
          className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white mb-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to DesiHeraldTV
        </Link>

        {isLoading ? (
          <div className="grid place-items-center py-20 text-white/60" role="status" aria-live="polite">
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            <span className="sr-only">Loading video</span>
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-10 text-center" role="alert">
            <h1 className="text-xl font-bold text-white">Couldn&rsquo;t load this video</h1>
            <p className="mt-2 text-white/60">Something went wrong on our side. Please try again shortly.</p>
            <Button asChild className="mt-6 rounded-xl"><Link to="/videos">Browse DesiHeraldTV</Link></Button>
          </div>
        ) : !video ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center">
            <h1 className="text-xl font-bold text-white">Video not found</h1>
            <p className="mt-2 text-white/60">
              It may have been archived, or it is still awaiting editorial review.
            </p>
            <Button asChild className="mt-6 rounded-xl"><Link to="/videos">Browse DesiHeraldTV</Link></Button>
          </div>
        ) : (
          <article className="grid lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-5 min-w-0">
              <div className="relative w-full overflow-hidden rounded-2xl bg-black aspect-video">
                {playing && video.embed_url ? (
                  <iframe
                    src={`${video.embed_url}${video.embed_url.includes("?") ? "&" : "?"}rel=0&modestbranding=1&autoplay=1`}
                    title={video.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 h-full w-full"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setPlaying(true)}
                    disabled={!video.embed_url}
                    className="group absolute inset-0 h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed"
                    aria-label={video.embed_url ? `Play ${video.title}` : "This video is not playable"}
                  >
                    {(
                      <ResolvedMedia module="tv" recordId={video.id} role="thumbnail" variant="video_thumbnail" fallback={null} src={video.thumbnail} alt="" className="h-full w-full object-cover opacity-85 group-hover:opacity-100 transition-opacity" />
                    )}
                    <span className="absolute inset-0 grid place-items-center">
                      {video.embed_url ? (
                        <span className="h-16 w-16 md:h-20 md:w-20 grid place-items-center rounded-full bg-primary/95 text-primary-foreground shadow-[0_0_60px_hsl(var(--primary)/0.6)] group-hover:scale-110 transition-transform">
                          <Play className="h-7 w-7 md:h-9 md:w-9 fill-current ml-1" aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="px-4 py-2 rounded-lg bg-black/70 text-sm text-white/80">
                          Playback unavailable
                        </span>
                      )}
                    </span>
                    {duration && (
                      <span className="absolute bottom-3 right-3 px-2 py-1 rounded-md bg-black/85 text-white text-xs font-semibold">
                        {duration}
                      </span>
                    )}
                  </button>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Link
                    to={`/videos/c/${video.category}`}
                    className="inline-flex items-center text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary/15 text-primary hover:bg-primary/25 transition-smooth"
                  >
                    {labelForCategory(video.category)}
                  </Link>
                  {video.is_sponsored && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-400/15 text-amber-300">
                      <Sparkles className="h-3 w-3" aria-hidden="true" /> Sponsored{video.sponsor_label ? ` · ${video.sponsor_label}` : ""}
                    </span>
                  )}
                  {video.is_featured && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary text-primary-foreground">
                      <Sparkles className="h-3 w-3" aria-hidden="true" /> Editor&rsquo;s pick
                    </span>
                  )}
                </div>

                <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight leading-tight break-words">
                  {video.title}
                </h1>

                {/* Attribution and timing only — DesiHeraldTV publishes no view
                    counts until real playback telemetry exists. */}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/55">
                  <span className="truncate max-w-[16rem]">
                    {video.publisher_name ?? video.channel_name ?? "DesiHeraldTV"}
                  </span>
                  <span className="opacity-40" aria-hidden="true">•</span>
                  <span className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4" aria-hidden="true" />
                    <time dateTime={video.published_at}>{timeAgo(video.published_at)}</time>
                  </span>
                  {duration && (
                    <>
                      <span className="opacity-40" aria-hidden="true">•</span>
                      <span className="flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden="true" /> {duration}</span>
                    </>
                  )}
                  {video.location && (
                    <>
                      <span className="opacity-40" aria-hidden="true">•</span>
                      <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" aria-hidden="true" /> {video.location}</span>
                    </>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={share} variant="hero" className="rounded-xl">
                    <Share2 className="h-4 w-4" aria-hidden="true" /> Share
                  </Button>
                  {video.canonical_url && (
                    <Button asChild className="rounded-xl bg-white/10 text-white hover:bg-white/15 border border-white/15">
                      <a href={video.canonical_url} target="_blank" rel="noreferrer">
                        Watch on {providerLabel(video.provider)} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </Button>
                  )}
                  {video.business_id && (
                    <Button asChild className="rounded-xl bg-white/10 text-white hover:bg-white/15 border border-white/15">
                      <Link to={`/directory/${video.business_id}`}>Visit business</Link>
                    </Button>
                  )}
                  {video.event_id && (
                    <Button asChild className="rounded-xl bg-white/10 text-white hover:bg-white/15 border border-white/15">
                      <Link to={`/events/${video.event_id}`}>View event</Link>
                    </Button>
                  )}
                  {video.deal_id && (
                    <Button asChild className="rounded-xl bg-white/10 text-white hover:bg-white/15 border border-white/15">
                      <Link to={`/deals/${video.deal_id}`}>See the deal</Link>
                    </Button>
                  )}
                </div>

                {/* News ↔ TV relationship: a video can carry the canonical story
                    it belongs to, so readers can move between the two. */}
                {video.news_article_id && (
                  <Link
                    to={`/news/article/${video.news_article_id}`}
                    className="mt-4 flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/10 px-4 py-3 text-sm text-white hover:bg-primary/15 transition-smooth"
                  >
                    <Newspaper className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                    <span>Read the full DesiHerald story behind this video</span>
                  </Link>
                )}

                {video.description && (
                  <div className="mt-5 rounded-xl bg-white/[0.03] border border-white/10 p-4 text-sm text-white/75 whitespace-pre-wrap leading-relaxed">
                    {video.description}
                  </div>
                )}

                {(video.tags ?? []).length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {video.tags.slice(0, 10).map((t) => (
                      <span key={t} className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-white/5 text-white/70">
                        <Tag className="h-3 w-3" aria-hidden="true" /> {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <aside className="space-y-4" aria-labelledby="tv-related">
              <h2 id="tv-related" className="text-sm font-bold uppercase tracking-wider text-white">
                More from DesiHeraldTV
              </h2>
              {related.length === 0 ? (
                <p className="text-sm text-white/50">
                  No related videos yet.{" "}
                  <Link to="/videos" className="text-primary hover:underline">Browse everything</Link>.
                </p>
              ) : related.map((r) => {
                const rd = formatDuration(r.duration_seconds);
                return (
                  <Link key={r.id} to={videoHref(r)} className="group flex gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md">
                    <div className="relative h-20 w-32 shrink-0 rounded-md overflow-hidden bg-black">
                      <ResolvedMedia module="tv" recordId={r.id} role="thumbnail" variant="video_thumbnail" src={r.thumbnail} fallback={null} alt="" className="w-full h-full object-cover" />
                      {rd && (
                        <span className="absolute bottom-1 right-1 text-[10px] font-semibold px-1 rounded bg-black/85 text-white">{rd}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2 group-hover:text-primary transition-smooth">{r.title}</h3>
                      <div className="text-[11px] text-white/45 mt-1">
                        {labelForCategory(r.category)} · <time dateTime={r.published_at}>{timeAgo(r.published_at)}</time>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </aside>
          </article>
        )}
      </div>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default WatchVideo;
