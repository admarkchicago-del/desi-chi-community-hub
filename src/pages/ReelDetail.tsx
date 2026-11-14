import { useEffect, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Film, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import ReelCard from "@/components/reels/ReelCard";
import { useReelAudioPreference } from "@/hooks/useReelAudioPreference";
import { reelsApi, reelHref, type PublicReel } from "@/lib/reels/api";
import { reelReturnPath } from "@/lib/reels/navigation";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { REEL_SURFACES, type ReelSurface } from "@/lib/analytics/reelsEvents";

/**
 * Canonical, shareable reel permalink (`/reels/:slug`). Reads through
 * `reels_public_detail`, so unapproved reels return a proper not-found state
 * instead of leaking pending or rejected content.
 */
const ReelDetail = () => {
  const location = useLocation();
  const returnTo = reelReturnPath(location.state?.returnTo);
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  // Attribution travels with the link (`?src=global_search`), so a reel opened
  // from search keeps the same canonical metrics with a truthful source.
  const rawSrc = params.get("src") ?? "";
  const surface: ReelSurface = (REEL_SURFACES as readonly string[]).includes(rawSrc)
    && rawSrc !== "creator_workspace_preview" && rawSrc !== "admin_review"
      ? (rawSrc as ReelSurface)
      : "reel_detail";
  const [reel, setReel] = useState<PublicReel | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const { muted, toggleAudio } = useReelAudioPreference();

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    reelsApi
      .detail(slug)
      .then((r) => {
        if (cancelled) return;
        setReel(r);
        setState(r ? "ready" : "missing");
      })
      .catch(() => { if (!cancelled) setState("error"); });
    return () => { cancelled = true; };
  }, [slug]);

  useDocumentMeta({media:{module:"reels",recordId:reel?.id,role:"poster"},
    title: reel ? `${reel.title} — DH Reels` : "Reel — DesiHerald",
    description: reel ? (reel.caption ?? reel.title).slice(0, 155) : "Short vertical videos from the DesiHerald community.",
    canonicalPath: reel ? reelHref(reel) : undefined,
    noindex: !reel,
    type: "video.other",
    image: reel?.youtube_id ? `https://i.ytimg.com/vi/${reel.youtube_id}/hqdefault.jpg` : null,
  });

  return (
    <div className="reels-scope min-h-[100dvh] bg-black text-white">


      <header className="sticky top-0 z-30 flex items-center gap-2 px-3 py-3 bg-black/90 backdrop-blur border-b border-white/10">
        <Link to={returnTo} className="h-10 w-10 grid place-items-center rounded-full bg-white/10" aria-label="Back to Reels">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="font-extrabold tracking-tight">DH <span className="text-[hsl(0,84%,58%)]">Reels</span></h1>
      </header>

      {state === "loading" && (
        <div className="grid place-items-center py-24 text-white/60">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="sr-only">Loading reel</span>
        </div>
      )}

      {state === "error" && (
        <div className="grid place-items-center py-24 px-8 text-center">
          <p className="text-sm text-white/70">We couldn't load this reel. Please try again.</p>
        </div>
      )}

      {state === "missing" && (
        <div className="grid place-items-center py-24 px-8 text-center">
          <div className="space-y-3 max-w-xs">
            <Film className="h-10 w-10 mx-auto text-white/50" />
            <h2 className="font-bold text-lg">This reel isn't available</h2>
            <p className="text-sm text-white/60">It may have been removed or is not published yet.</p>
            <Button variant="hero" asChild><Link to={returnTo}>Browse Reels</Link></Button>
          </div>
        </div>
      )}

      {state === "ready" && reel && (
        <main className="mx-auto w-full max-w-[min(100vw,calc(100dvh*9/16))] h-[calc(100dvh-64px)]">
          <ReelCard reel={reel} active muted={muted} priority="active" surface={surface} onToggleMute={toggleAudio} />
        </main>
      )}
    </div>
  );
};

export default ReelDetail;
