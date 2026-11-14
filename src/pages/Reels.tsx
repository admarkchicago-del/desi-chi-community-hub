import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Search, Loader2, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useReelAudioPreference } from "@/hooks/useReelAudioPreference";
import { useReelFeed } from "@/hooks/useReelFeed";
import ReelCard from "@/components/reels/ReelCard";
import ReelsBottomNav from "@/components/reels/ReelsBottomNav";
import ReelThumb from "@/components/reels/ReelThumb";
import { primeReelInteractions } from "@/lib/reels/engagement";
import { feedIdentity, rememberReelPosition, reelsTabHref, visibleReel } from "@/lib/reels/navigation";
import { reelsApi, REEL_CATEGORIES, type PublicReel, type ReelCategoryValue } from "@/lib/reels/api";

const CATEGORIES: (ReelCategoryValue | "All")[] = ["All", ...REEL_CATEGORIES];

const Reels = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const tab = params.get("tab") || "feed";
  // Moderation lives only in the authenticated staff area (R1 security fix).
  useEffect(() => {
    if (tab === "admin") navigate("/admin/reels", { replace: true });
  }, [tab, navigate]);

  return (
    <div className="reels-scope min-h-screen bg-black text-white">
      {tab === "feed" && <FeedView />}
      {tab === "explore" && <ExploreView />}
      {tab === "post" && <PostView />}
      <ReelsBottomNav activeTab={tab} />
    </div>
  );
};

/* ---------- FEED ---------- */
const FeedView = () => {
  const [params, setParams] = useSearchParams();
  const rawCategory = params.get("category");
  const category: ReelCategoryValue | "All" = REEL_CATEGORIES.find(c => c === rawCategory) ?? "All";
  const identity = feedIdentity(params);
  const setCategory = (value: ReelCategoryValue | "All") => {
    const next = new URLSearchParams(params);
    if (value === "All") next.delete("category"); else next.set("category", value);
    setParams(next);
  };
  const [active, setActive] = useState(-1);
  const [lastActive, setLastActive] = useState(0);
  useEffect(() => { if (active >= 0) setLastActive(active); }, [active]);
  const { muted, toggleAudio } = useReelAudioPreference();
  const containerRef = useRef<HTMLDivElement>(null);
  const { reels, loading, loadingMore, error, moreError, hasMore, reload, loadMore, restoredIndex, restoreMissing } = useReelFeed(category, params.get("city") || undefined, params.get("state") || undefined, identity, true);
  const retainedReel = useRef<PublicReel | null>(null);
  const currentReel = !loading && !error ? reels[active >= 0 ? active : lastActive] : undefined;
  if (currentReel) retainedReel.current = currentReel;
  const playerReel = currentReel ?? retainedReel.current;
  const restoreApplied = useRef(false);
  useEffect(() => { setActive(-1); restoreApplied.current = false; }, [identity]);
  useEffect(() => {
    if (!loading && reels.length && !restoreApplied.current) {
      restoreApplied.current = true;
      const node = containerRef.current?.querySelector<HTMLElement>(`[data-idx="${restoredIndex}"]`);
      if (node && containerRef.current) containerRef.current.scrollTop = node.offsetTop;
    }
  }, [loading, reels.length, restoredIndex]);
  useEffect(() => {
    const reel = reels[active];
    if (reel && !loading) rememberReelPosition(identity, { id: reel.id, index: active });
  }, [active, identity, reels, loading]);

  // One batched interaction-state request per page of reels (R6 §41) — never
  // a per-card query, and nothing at all for anonymous viewers.
  useEffect(() => {
    if (reels.length) primeReelInteractions(reels.map((r) => r.id));
  }, [reels]);

  // Active-reel detection via IntersectionObserver (resilient to fast scrolls,
  // resize and orientation change — no raw scroll-offset math).
  useEffect(() => {
    const el = containerRef.current;
    if (!el || reels.length === 0) return;
    const ratios = new Map<number, number>();
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) ratios.set(Number((entry.target as HTMLElement).dataset.idx), entry.isIntersecting ? entry.intersectionRatio : 0);
        setActive(visibleReel(ratios));
      },
      { root: el, threshold: [0, 0.6, 0.9, 1] },
    );
    el.querySelectorAll("[data-idx]").forEach((c) => observer.observe(c));
    return () => observer.disconnect();
  }, [reels, identity]);

  // Fetch the next page as the viewer approaches the end of the loaded feed.
  useEffect(() => {
    if (hasMore && !loadingMore && !moreError && active >= reels.length - 2) void loadMore();
  }, [active, hasMore, loadingMore, moreError, reels.length, loadMore]);

  return (
    <div className="fixed inset-0 bg-black">
      <div className="absolute top-0 inset-x-0 z-30 pt-safe">
        <div className="flex items-center justify-between px-3 pt-3">
          <Link to="/" className="h-10 w-10 grid place-items-center rounded-full bg-black/40 backdrop-blur text-white" aria-label="Back to DesiHerald home">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="font-extrabold text-lg tracking-tight">DH <span className="text-[hsl(0,84%,58%)]">Reels</span></h1>
          <Link to={reelsTabHref(params, "explore")} className="h-10 w-10 grid place-items-center rounded-full bg-black/40 backdrop-blur text-white" aria-label="Search reels">
            <Search className="h-5 w-5" />
          </Link>
        </div>
        <div className="px-3 mt-3 flex gap-2 overflow-x-auto no-scrollbar pb-2" role="tablist" aria-label="Reel categories">
          {CATEGORIES.map((c) => (
            <Button
              key={c}
              role="tab"
              aria-selected={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "shrink-0 min-h-11 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-smooth border",
                category === c
                  ? "bg-white text-black border-white"
                  : "bg-black/30 backdrop-blur text-white/90 border-white/20 hover:bg-white/10",
              )}
            >
              {c}
            </Button>
          ))}
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative h-full w-full overflow-y-scroll snap-y snap-mandatory pb-16"
        style={{ scrollSnapType: "y mandatory" }}
      >
        {loading && (
          <div className="h-full grid place-items-center text-white/60">
            <Loader2 className="h-8 w-8 animate-spin" />
            <span className="sr-only">Loading reels</span>
          </div>
        )}

        {!loading && error && (
          <div className="h-full grid place-items-center px-8 text-center">
            <div className="space-y-3">
              <p className="text-white/80 text-sm">We couldn't load Reels right now.</p>
              <Button variant="secondary" onClick={() => void reload()} className="bg-white/15 text-white hover:bg-white/25">Try again</Button>
            </div>
          </div>
        )}

        {!loading && !error && reels.length === 0 && (
          <div className="h-full grid place-items-center px-8 text-center">
            <div className="space-y-3 max-w-xs">
              <Film className="h-10 w-10 mx-auto text-white/50" />
              <h2 className="font-bold text-lg">
                {category === "All" ? "Reels are coming soon" : `No ${category} reels yet`}
              </h2>
              <p className="text-sm text-white/60">
                {category === "All"
                  ? "We're onboarding local creators now. Check back shortly — or post the first reel."
                  : "Nothing published in this category yet."}
              </p>
              <Button variant="hero" asChild><Link to="/reels?tab=post">Post a reel</Link></Button>
            </div>
          </div>
        )}

        {restoreMissing && <p role="status" className="absolute top-32 inset-x-4 z-30 text-center text-sm">That reel is no longer available. Showing current Reels.</p>}
        {!loading && !error && reels.map((reel, i) => (
          <div key={reel.id} data-idx={i} className="h-[100dvh] w-full snap-start snap-always reels-poster-fallback" aria-label={reel.title} />
        ))}
        {/* Stable parent, no reel key, no portal: WebKit sound permission belongs
            to this one native media element across every feed source. */}
        <div
          hidden={!currentReel}
          aria-hidden={!currentReel ? true : undefined}
          className={cn("absolute inset-x-0 h-[100dvh]", !currentReel && "hidden pointer-events-none")}
          style={{ top: currentReel ? `${Math.max(0, active >= 0 ? active : lastActive) * 100}dvh` : 0 }}
        >
          <div className="mx-auto h-full w-full max-w-[min(100vw,calc(100dvh*9/16))]">
            {playerReel && <ReelCard
              reel={playerReel}
              active={!!currentReel && active >= 0 && !loading && !error}
              muted={muted} priority="active" persistent
              surface="reels_feed" onToggleMute={toggleAudio}
            />}
          </div>
        </div>

        {!loading && !error && reels.length > 0 && !hasMore && <p className="py-8 pb-24 text-center text-sm text-white/70">You’re all caught up.</p>}
        {moreError && <div className="py-8 pb-24 text-center"><Button variant="secondary" onClick={() => void loadMore()}>Retry next reels</Button></div>}
        {loadingMore && (
          <div className="py-6 grid place-items-center text-white/60">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- EXPLORE ---------- */
const ExploreView = () => {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const setQ = (value: string) => { const next = new URLSearchParams(params); if (value) next.set("q", value); else next.delete("q"); setParams(next, { replace: true }); };
  const latest = useReelFeed("All", params.get("city") || undefined, params.get("state") || undefined, feedIdentity(params), false, 24, !q.trim());
  const [results, setResults] = useState<PublicReel[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  useEffect(() => {
    if (!q.trim()) return;
    let cancelled = false;
    setLoading(true); setResults([]); setError(false);
    const timer = setTimeout(() => {
      reelsApi.search(q.trim(), 24).then(rows => { if (!cancelled) setResults(rows); })
        .catch(() => { if (!cancelled) setError(true); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [q, retryKey]);
  const rows = q.trim() ? results : latest.reels;
  const busy = q.trim() ? loading : latest.loading;
  const failed = q.trim() ? error : !!latest.error;

  return (
    <div className="min-h-[100dvh] bg-black text-white pb-24">
      <header className="sticky top-0 z-30 bg-black/90 backdrop-blur border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-2">
          <Link to={reelsTabHref(params, "feed")} className="h-11 w-11 grid place-items-center rounded-full bg-white/10 text-white" aria-label="Back to Reels">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/60 z-10" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search reels by title, caption, tag or place…"
              aria-label="Search reels"
              className="pl-9 bg-white/10 border-white/20 text-white placeholder:text-white/50"
            />
          </div>
        </div>
      </header>

      <section className="px-4 py-4">
        <h2 className="text-xs font-bold uppercase tracking-widest text-white/60 mb-2">Categories</h2>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {REEL_CATEGORIES.map((c) => (
            <Button
              key={c}
              onClick={() => setQ(c)}
              className="shrink-0 px-4 py-2 rounded-full bg-white/10 border border-white/15 text-sm font-semibold hover:bg-[hsl(0,84%,58%)] hover:border-[hsl(0,84%,58%)] transition-smooth"
            >
              #{c}
            </Button>
          ))}
        </div>
      </section>

      <section className="px-4">
        <h2 className="text-xs font-bold uppercase tracking-widest text-white/60 mb-2">
          {q.trim() ? `Results for "${q.trim()}"` : "Latest reels"}
        </h2>

        {busy ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[9/16] rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : failed ? (
          <div className="py-10 text-center"><p className="text-sm text-white/60">Search is unavailable right now.</p><Button variant="secondary" onClick={() => q.trim() ? setRetryKey(k => k + 1) : void latest.reload()}>Retry</Button></div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-white/60 py-10 text-center">
            {q.trim() ? "No reels match that search yet." : "No reels have been published yet."}
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {rows.map((r) => (
              <ReelThumb key={r.id} reel={r} />
            ))}
          </div>
        )}
        {!q.trim() && !latest.loading && latest.hasMore && <Button variant="secondary" className="mt-4" disabled={latest.loadingMore} onClick={() => void latest.loadMore()}>{latest.moreError ? "Retry next reels" : latest.loadingMore ? "Loading…" : "More reels"}</Button>}
        {!q.trim() && !latest.loading && rows.length > 0 && !latest.hasMore && <p className="py-4 text-sm">You’re all caught up.</p>}
      </section>
    </div>
  );
};

/* ---------- POST / UPLOAD ---------- */
const PostView = () => {
  // Single canonical creator flow lives in the authenticated workspace (R3).
  const navigate = useNavigate();
  useEffect(() => { navigate("/dashboard/reels/new", { replace: true }); }, [navigate]);
  return (
    <div className="min-h-[60vh] grid place-items-center text-white/70">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  );
};

export default Reels;

