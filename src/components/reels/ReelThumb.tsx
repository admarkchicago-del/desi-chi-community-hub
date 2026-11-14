import ResolvedMedia from "@/components/media/ResolvedMedia";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Film } from "lucide-react";
import { trackDiscovery, type DiscoveryEventInput } from "@/lib/discovery/measurement";
import { useCardImpression } from "@/hooks/useCardImpression";
import { formatReelDuration, reelHref, resolveReelMedia, type PublicReel } from "@/lib/reels/api";

/**
 * Grid tile for explore/search results. Uses the reel's real thumbnail via a
 * short-lived signed URL (private bucket) and shows no fabricated metrics.
 */
/**
 * `measure` is an explicit opt-in (Home rail): visible impression via the
 * shared >=50%/1s hook and card_open only on the canonical detail link. The
 * tile has no save/share/mute/playback controls, so nothing else is counted.
 */
const ReelThumb = ({ reel, measure }: { reel: PublicReel; measure?: Omit<DiscoveryEventInput, "name"> }) => {
  const location = useLocation();
  const ref = useRef<HTMLAnchorElement>(null);
  useCardImpression(ref, measure ?? null);
  const [poster, setPoster] = useState<string | null>(null);
  const duration = formatReelDuration(reel.duration_seconds);

  useEffect(() => {
    let cancelled = false;
    setPoster(null);
    if (reel.thumbnail_path) {
      resolveReelMedia(reel.thumbnail_path).then((u) => { if (!cancelled) setPoster(u); });
    } else if (reel.youtube_id) {
      setPoster(`https://i.ytimg.com/vi/${reel.youtube_id}/hqdefault.jpg`);
    }
    return () => { cancelled = true; };
  }, [reel.thumbnail_path, reel.youtube_id]);

  return (
    <Link
      ref={ref}
      to={reelHref(reel)}
      state={{ returnTo: location.pathname + location.search }}
      onClick={measure ? () => trackDiscovery({ ...measure, name: "card_open" }) : undefined}
      className="relative block aspect-[9/16] rounded-xl overflow-hidden bg-white/5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      <ResolvedMedia module="reels" recordId={reel.id} role="poster" variant="reel_poster" src={poster} alt={reel.title} className="absolute inset-0 w-full h-full object-cover" fallback={<div className="reels-poster-fallback absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center"><Film className="h-8 w-8" /><span className="text-xs">{reel.category}</span><span className="text-xs">No preview image</span></div>} />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
      {reel.is_sponsored && (
        <span className="absolute top-2 left-2 bg-white/90 text-black text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded">
          {reel.sponsor_label || "Sponsored"}
        </span>
      )}
      {duration && (
        <span className="absolute top-2 right-2 bg-black/60 text-white text-xs font-semibold px-1.5 py-0.5 rounded">{duration}</span>
      )}
      <div className="absolute inset-x-0 bottom-0 p-2">
        <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">{reel.title}</p>
        {reel.location && <p className="text-xs text-white/70 truncate mt-0.5">{reel.location}</p>}
      </div>
    </Link>
  );
};

export default ReelThumb;
