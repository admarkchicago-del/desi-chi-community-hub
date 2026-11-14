/**
 * Reel engagement rail (R6): Save + Like.
 *
 * - Server-authoritative: state comes from `reels_interaction_state` and every
 *   write reconciles with `reels_set_save` / `reels_set_like`.
 * - Idempotent: repeated taps are collapsed by an in-flight guard and by the
 *   server's unique (reel, user) constraint. No count can be inflated.
 * - No public counters are rendered — at current supply a "0" would be worse
 *   than no number at all (see closeout §Public Like Count).
 * - Anonymous viewers are routed to the existing auth flow and returned to the
 *   exact reel they were watching. Nothing is stored locally in the meantime.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { Bookmark, Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import {
  getReelInteraction, primeReelInteractions, setReelLiked, setReelSaved,
  subscribeReelInteractions,
} from "@/lib/reels/engagement";
import { trackReelEngagement } from "@/lib/analytics/reelsTrack";
import type { ReelSurface } from "@/lib/analytics/reelsEvents";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  reelId: string;
  /** Canonical path used to return the viewer here after signing in. */
  returnPath: string;
  surface: ReelSurface;
  className?: string;
}

const btn =
  "h-10 w-10 grid place-items-center rounded-full bg-black/50 backdrop-blur text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60";

const ReelEngagementActions = ({ reelId, returnPath, surface, className }: Props) => {
  const navigate = useNavigate();
  const [busy, setBusy] = useState<"save" | "like" | null>(null);
  const authed = useRef<boolean | null>(null);

  const interaction = useSyncExternalStore(
    subscribeReelInteractions,
    () => getReelInteraction(reelId),
  );

  useEffect(() => { primeReelInteractions([reelId]); }, [reelId]);

  const requireAuth = useCallback(async () => {
    if (authed.current === null) {
      const { data } = await supabase.auth.getSession();
      authed.current = !!data.session;
    }
    if (authed.current) return true;
    navigate(`/auth?redirect=${encodeURIComponent(returnPath)}`);
    return false;
  }, [navigate, returnPath]);

  const run = async (kind: "save" | "like") => {
    if (busy) return; // rapid tapping cannot create duplicate writes
    if (!(await requireAuth())) return;
    setBusy(kind);
    const next = kind === "save" ? !interaction.saved : !interaction.liked;
    try {
      if (kind === "save") {
        const truth = await setReelSaved(reelId, next);
        trackReelEngagement(reelId, surface, truth ? "save" : "unsave");
        toast({ title: truth ? "Saved" : "Removed from saved", description: truth ? "Find it in Saved Items." : undefined });
      } else {
        const truth = await setReelLiked(reelId, next);
        trackReelEngagement(reelId, surface, truth ? "like" : "unlike");
      }
    } catch (e: any) {
      toast({
        title: "That didn't work",
        description: e?.message ?? "Please try again.",
        variant: "destructive",
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <button
        type="button"
        onClick={() => void run("save")}
        disabled={busy === "save"}
        className={cn(btn, interaction.saved && "bg-white text-black")}
        aria-label={interaction.saved ? "Remove this reel from saved" : "Save this reel"}
        aria-pressed={interaction.saved}
      >
        <Bookmark className={cn("h-4 w-4", interaction.saved && "fill-current")} />
      </button>
      <button
        type="button"
        onClick={() => void run("like")}
        disabled={busy === "like"}
        className={cn(btn, interaction.liked && "bg-[hsl(0,84%,58%)]")}
        aria-label={interaction.liked ? "Remove your like from this reel" : "Like this reel"}
        aria-pressed={interaction.liked}
      >
        <Heart className={cn("h-4 w-4", interaction.liked && "fill-current")} />
      </button>
    </div>
  );
};

export default ReelEngagementActions;
