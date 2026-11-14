import {publicAsset,deliveryUrl} from "@/lib/media/client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import ReportReelButton from "@/components/reels/ReportReelButton";
import ReelEngagementActions from "@/components/reels/ReelEngagementActions";
import ReelLinkCta from "@/components/reels/ReelLinkCta";
import { AlertTriangle, Loader2, MapPin, Pause, Play, RotateCcw, Share2, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  formatReelDuration,
  invalidateReelMedia,
  reelEmbedSrc,
  reelHref,
  resolveReelMedia,
  type PublicReel,
} from "@/lib/reels/api";
import { useReelTelemetry, type ReelTelemetry } from "@/lib/reels/telemetry";
import { trackReelShare } from "@/lib/analytics/reelsTrack";
import { PREVIEW_SURFACES, type ReelSurface } from "@/lib/analytics/reelsEvents";
import { toast } from "@/hooks/use-toast";
import { disclosureLabel } from "@/lib/reels/commercial";
import { useReelPlayback } from "@/lib/reels/playback";

/**
 * Preload tiers (R2 §13). Only the active reel downloads media aggressively;
 * the immediate neighbour keeps metadata warm; everything else stays unloaded
 * so a long feed never fires dozens of concurrent video requests.
 */
export type ReelPriority = "active" | "near" | "far";

interface ReelCardProps {
  reel: PublicReel;
  active: boolean;
  muted: boolean;
  priority: ReelPriority;
  onToggleMute: () => void;
  /**
   * Controlled first-party source (R5 §24). Creator/staff preview surfaces are
   * flagged so they never inflate public performance metrics.
   */
  surface?: ReelSurface;
  persistent?: boolean;
}

const ReelCard = ({ reel, active, muted, priority, onToggleMute, surface = "reels_feed", persistent = false }: ReelCardProps) => {
  const location = useLocation();
  const [resolved, setResolved] = useState<{ path: string; url: string } | null>(null);
  const videoUrl = reel.source_type !== "youtube" && resolved?.path === reel.video_path ? resolved?.url ?? null : null;
  const [poster, setPoster] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const playback = useReelPlayback(active, muted, videoUrl);
  const { videoRef, paused, audioBlocked, togglePlay } = playback;
  const resolution = useRef(0);
  const eligible = useRef(priority !== "far");
  eligible.current = priority !== "far";
  const far = priority === "far";
  const retried = useRef(false);
  const isEmbed = reel.source_type === "youtube" && !!(reel.youtube_id || reel.embed_url);
  const duration = formatReelDuration(reel.duration_seconds);

  // The keyed accounting child closes the OLD cycle with its OLD identity.
  // The native element itself is never keyed or moved to another portal.
  const telemetryRef = useRef<ReelTelemetry | null>(null);
  const currentMedia = (video: HTMLVideoElement) => !!videoUrl && video.getAttribute("src") === videoUrl && video.currentSrc === video.src;

  /** Always-visible paid-placement disclosure (R8). Never suppressible. */
  const disclosure = disclosureLabel(reel);

  const share = async () => {
    trackReelShare(reel.id, surface);
    const url = `${window.location.origin}${reelHref(reel)}`;
    try {
      if (navigator.share) await navigator.share({ title: reel.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast({ title: "Link copied", description: "Reel link copied to your clipboard." });
      }
    } catch {
      /* the viewer dismissed the share sheet — the intent is still recorded */
    }
  };

  /* ---- secure media resolution (short-lived signed URLs, never persisted) ---- */
  const loadMedia = useCallback(
    async (force = false) => {
      if (isEmbed || !reel.video_path) return;
      const token = ++resolution.current;
      setStatus("loading");
      const url = await resolveReelMedia(reel.video_path, { force });
      if (token !== resolution.current || !eligible.current) return;
      if (!url) { setStatus("error"); return; }
      setResolved({ path: reel.video_path, url });
      setStatus("ready");
    },
    [isEmbed, reel.video_path],
  );

  useEffect(() => {
    if (far) {
      ++resolution.current;
      // Release distant media so the browser stops holding buffers.
      setResolved(null);
      setStatus("idle");
      return;
    }
    retried.current = false;
    setStatus("idle");
    void loadMedia();
    return () => { ++resolution.current; };
  }, [far, loadMedia]);

  useEffect(()=>{let cancelled=false;setPoster(null);if(priority!=="far")void (async()=>{const id=await publicAsset('reels',reel.id,'poster');const next=id?deliveryUrl(id,'reel_poster'):reel.thumbnail_path?await resolveReelMedia(reel.thumbnail_path):null;if(!cancelled)setPoster(next);})();return()=>{cancelled=true;};},[reel.id,reel.thumbnail_path,priority]);

  const enableAudio = () => {
    if (muted) onToggleMute();
    playback.enableAudio();
  };

  /** Expired signed URL → re-sign once, without touching the reel record. */
  const handleError = () => {
    if (!retried.current) {
      retried.current = true;
      invalidateReelMedia(reel.video_path);
      void loadMedia(true);
      return;
    }
    setStatus("error");
  };

  const retry = () => {
    retried.current = false;
    invalidateReelMedia(reel.video_path);
    void loadMedia(true);
  };

  return (
    <div className="reels-scope relative h-full w-full snap-start snap-always bg-black overflow-hidden">
      <ReelWatch key={reel.id} reel={reel} surface={surface} active={active && playback.foreground} disabled={isEmbed} target={telemetryRef} />
      {isEmbed && priority !== "far" ? (
        <iframe
          key={`${reel.id}-${active && playback.foreground}-${muted}`}
          src={reelEmbedSrc(reel, { active: active && playback.foreground, muted }) ?? undefined}
          title={reel.title}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : null}
      {(!isEmbed || persistent) && (
        <>
          {persistent && !isEmbed && !videoUrl && poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full object-contain" />}
          {videoUrl || persistent ? (
            <video
              ref={videoRef}
              src={videoUrl ?? undefined}
              poster={poster ?? undefined}
              loop
              
              playsInline
              preload={priority === "active" ? "auto" : "metadata"}
              aria-label={reel.title}
              onClick={togglePlay}
              onWaiting={(e) => { if (currentMedia(e.currentTarget)) { setStatus("loading"); telemetryRef.current?.onPause(); } }}
              onStalled={(e) => { if (currentMedia(e.currentTarget)) { setStatus("loading"); telemetryRef.current?.onPause(); } }}
              onPlaying={(e) => { if (currentMedia(e.currentTarget) && playback.onPlaying()) { setStatus("ready"); telemetryRef.current?.onPlaying(); } }}
              onPause={() => { playback.onPause(); telemetryRef.current?.onPause(); }}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (currentMedia(v) && !v.paused) telemetryRef.current?.onTimeUpdate(v.currentTime, Number.isFinite(v.duration) ? v.duration : 0);
              }}
              onEnded={(e) => { if (currentMedia(e.currentTarget)) telemetryRef.current?.onEnded(); }}
              onError={(e) => { if (currentMedia(e.currentTarget)) { playback.onPause(); telemetryRef.current?.onPause(); handleError(); } }}
              className={cn("absolute inset-0 h-full w-full object-contain", !videoUrl && "invisible")}
            />
          ) : (
            <div
              className="absolute inset-0 bg-neutral-900 bg-center bg-cover"
              style={poster ? { backgroundImage: `url(${poster})` } : undefined}
              aria-hidden
            />
          )}

          {!isEmbed && status === "loading" && (
            <div className="absolute inset-0 grid place-items-center bg-black/40" role="status" aria-live="polite">
              <Loader2 className="h-8 w-8 animate-spin text-white/80" />
              <span className="sr-only">Loading video</span>
            </div>
          )}

          {!isEmbed && status === "error" && (
            <div className="absolute inset-0 grid place-items-center bg-black/70 px-6 text-center">
              <div className="space-y-3">
                <AlertTriangle className="h-8 w-8 mx-auto text-white/80" />
                <p className="text-sm font-semibold text-white">This video is unavailable right now.</p>
                <Button size="sm" variant="secondary" onClick={retry} className="bg-white/15 text-white hover:bg-white/25">
                  <RotateCcw className="h-4 w-4" /> Retry
                </Button>
              </div>
            </div>
          )}

          {!isEmbed && audioBlocked && status !== "error" && (
            <Button
              onClick={enableAudio}
              className="absolute top-28 right-4 z-10 flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-black shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Volume2 className="h-4 w-4" /> Tap for sound
            </Button>
          )}



          {!isEmbed && (paused || playback.playRejected) && status === "ready" && (
            <Button onClick={togglePlay} variant="ghost" className="absolute inset-0 h-full w-full grid place-items-center" aria-label="Play video">
              <Play className="h-20 w-20 text-white/80 fill-white/80" />
            </Button>
          )}
        </>
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/40" />

      {disclosure && (
        <span
          className="absolute top-28 left-4 bg-white/90 text-black text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded"
          title="Paid placement — always labelled. It never changes review outcomes or search ranking."
        >
          {disclosure}
        </span>
      )}

      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-2">
        <Button
          onClick={() => { playback.setMutedFromGesture(audioBlocked ? false : !muted); if (!audioBlocked || muted) onToggleMute(); }}
          variant="ghost" size="icon" className="reels-audio-button h-11 w-11 grid place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label={muted || audioBlocked ? "Unmute video" : "Mute video"}
          aria-pressed={!muted && !audioBlocked}
        >
          {muted || audioBlocked ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </Button>
        {!isEmbed && (
          <Button
            onClick={togglePlay}
            variant="ghost" size="icon" className="h-11 w-11 grid place-items-center rounded-full bg-black/50 backdrop-blur text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label={paused ? "Play video" : "Pause video"}
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </Button>
        )}
        <Button
          onClick={() => void share()}
          variant="ghost" size="icon" className="h-11 w-11 grid place-items-center rounded-full bg-black/50 backdrop-blur text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label="Share this reel"
        >
          <Share2 className="h-4 w-4" />
        </Button>
        {!PREVIEW_SURFACES.has(surface) && (
          <ReelEngagementActions reelId={reel.id} returnPath={reelHref(reel)} surface={surface} />
        )}
        <ReportReelButton reelId={reel.id} />
      </div>

      <div className="reels-caption absolute left-0 right-16 bottom-20 px-4 text-white">
        <div className="flex flex-wrap items-center gap-2 mb-2 text-xs font-bold uppercase tracking-wider">
          <span className="px-2 py-0.5 rounded-full bg-white/15">{reel.category}</span>
          {duration && <span className="px-2 py-0.5 rounded-full bg-white/15">{duration}</span>}
        </div>
        <h3 className="font-bold text-base leading-snug line-clamp-2">
          <Link to={reelHref(reel)} state={{ returnTo: location.pathname + location.search }} className="hover:underline focus-visible:underline">
            {reel.title}
          </Link>
        </h3>
        {reel.caption && <p className="text-sm text-white/85 leading-snug line-clamp-2 mt-1">{reel.caption}</p>}
        {reel.hashtags.length > 0 && (
          <p className="text-xs text-white/70 mt-1.5 truncate">{reel.hashtags.map((h) => `#${h}`).join(" ")}</p>
        )}
        {reel.location && (
          <p className="flex items-center gap-1 text-xs text-white/80 mt-1.5">
            <MapPin className="h-3 w-3" /> {reel.location}
          </p>
        )}
        <ReelLinkCta reelId={reel.id} surface={surface} className="mt-3" />
      </div>
    </div>
  );
};

export default ReelCard;

function ReelWatch({ reel, surface, active, disabled, target }: { reel: PublicReel; surface: ReelSurface; active: boolean; disabled: boolean; target: React.MutableRefObject<ReelTelemetry | null> }) {
  const telemetry = useReelTelemetry({ reelId: reel.id, surface, active, disabled, durationSeconds: reel.duration_seconds, placement: reel.placement });
  useLayoutEffect(() => { target.current = telemetry; return () => { target.current = null; }; }, [target, telemetry]);
  return null;
}
