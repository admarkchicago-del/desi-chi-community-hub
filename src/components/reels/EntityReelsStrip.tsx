import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Film } from "lucide-react";
import ReelThumb from "@/components/reels/ReelThumb";
import { fetchEntityReels, type ReelEntityKind } from "@/lib/reels/links";
import type { PublicReel } from "@/lib/reels/api";

/**
 * Reverse surface (R7): approved reels attached to a business, deal, event or
 * story. Renders nothing when there are none — no placeholders, no fake rows.
 */
const EntityReelsStrip = ({
  kind,
  entityId,
  title = "Reels",
  limit = 8,
  className = "",
}: {
  kind: ReelEntityKind;
  entityId: string | null | undefined;
  title?: string;
  limit?: number;
  className?: string;
}) => {
  const [reels, setReels] = useState<PublicReel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    if (!entityId) { setReels([]); setLoading(false); return; }
    setLoading(true);
    fetchEntityReels(kind, entityId, limit)
      .then((r) => { if (!cancelled) setReels(r); })
      .catch(() => { if (!cancelled) setReels([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [kind, entityId, limit]);

  if (loading || reels.length === 0) return null;

  return (
    <section className={`space-y-3 ${className}`} aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Film className="h-4 w-4 text-primary" /> {title}
        </h2>
        <Link to="/reels" className="text-sm font-semibold text-primary hover:underline">
          All reels
        </Link>
      </div>
      <div className="-mx-1 flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-1">
        {reels.map((reel) => (
          <div key={reel.id} className="w-36 shrink-0 snap-start sm:w-40">
            <ReelThumb reel={reel} />
          </div>
        ))}
      </div>
    </section>
  );
};

export default EntityReelsStrip;
