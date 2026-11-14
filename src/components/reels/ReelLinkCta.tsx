import { useEffect, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Building2, CalendarDays, Newspaper, Tag } from "lucide-react";
import {
  ENTITY_LABELS,
  entityHref,
  getReelLinks,
  primeReelLinks,
  subscribeReelLinks,
  type ReelEntityKind,
} from "@/lib/reels/links";
import { trackReelCta } from "@/lib/analytics/reelsTrack";
import type { ReelSurface } from "@/lib/analytics/reelsEvents";

const ICONS: Record<ReelEntityKind, typeof Building2> = {
  business: Building2,
  deal: Tag,
  event: CalendarDays,
  news: Newspaper,
};

/**
 * Contextual CTA row for a reel (R7). Renders only links the server confirmed
 * are live right now — a paused deal or unpublished story simply disappears.
 * Every click is attributed as a real CTA event, never as a view.
 */
const ReelLinkCta = ({
  reelId,
  surface,
  className = "",
}: {
  reelId: string;
  surface: ReelSurface;
  className?: string;
}) => {
  useEffect(() => { primeReelLinks([reelId]); }, [reelId]);

  const links = useSyncExternalStore(
    subscribeReelLinks,
    () => getReelLinks(reelId),
    () => getReelLinks(reelId),
  );

  if (links.length === 0) return null;

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {links.map((link) => {
        const Icon = ICONS[link.kind];
        return (
          <Link
            key={`${link.kind}-${link.entity_id}`}
            to={entityHref(link)}
            onClick={() => trackReelCta(reelId, surface, link.kind)}
            className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span className="sr-only">{ENTITY_LABELS[link.kind]}: </span>
            <span className="truncate">{link.label}</span>
            <ArrowUpRight className="h-3 w-3 shrink-0 opacity-70" />
          </Link>
        );
      })}
    </div>
  );
};

export default ReelLinkCta;
