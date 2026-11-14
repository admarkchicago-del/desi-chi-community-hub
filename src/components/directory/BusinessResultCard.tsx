import ResolvedMedia from "@/components/media/ResolvedMedia";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { MapPin, Star, Phone, Globe, Sparkles, BadgeCheck, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import Badge from "@/components/common/Badge";
import type { DirectoryResult } from "@/hooks/useDirectorySearch";
import { track, trackImpression } from "@/lib/analytics/track";
import type { DirectorySurface } from "@/lib/analytics/events";

import bizRestaurant from "@/assets/biz-restaurant.jpg";
import bizGrocery from "@/assets/biz-grocery.jpg";
import bizJewelry from "@/assets/biz-jewelry.jpg";
import dealBiryani from "@/assets/deal-biryani.jpg";
import newsCommunity from "@/assets/news-community.jpg";
import eventDiwali from "@/assets/event-diwali.jpg";
import eventBollywood from "@/assets/event-bollywood.jpg";

const imageMap: Record<string, string> = {
  "/src/assets/biz-restaurant.jpg": bizRestaurant,
  "/src/assets/biz-grocery.jpg": bizGrocery,
  "/src/assets/biz-jewelry.jpg": bizJewelry,
  "/src/assets/deal-biryani.jpg": dealBiryani,
  "/src/assets/news-community.jpg": newsCommunity,
  "/src/assets/event-diwali.jpg": eventDiwali,
  "/src/assets/event-bollywood.jpg": eventBollywood,
};

export const resolveBusinessImage = (src?: string | null) => (src && imageMap[src]) || src || bizRestaurant;

const OpenNowPill = ({ open }: { open: boolean | null }) => {
  if (open == null) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        open ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"
      }`}
    >
      <Clock className="h-3 w-3" /> {open ? "Open now" : "Closed"}
    </span>
  );
};

const BusinessResultCard = ({
  b,
  onOpen,
  surface = "search_results",
  query,
  position,
}: {
  b: DirectoryResult;
  onOpen?: () => void;
  /** Analytics surface this card is rendered on. */
  surface?: DirectorySurface;
  /** Current search keyword, recorded with the impression. */
  query?: string | null;
  /** 0-indexed rank in the result set. */
  position?: number;
}) => {
  const to = `/directory/${b.slug}`;
  const ref = useRef<HTMLElement | null>(null);

  // A listing counts as "seen" only once it is actually on screen.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          trackImpression({
            type: "business_impression",
            business_id: b.id,
            surface,
            query: query ?? null,
            category: b.category,
            city: b.city,
            state: b.state,
            position,
          });
          io.disconnect();
        });
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [b.id, b.category, b.city, b.state, surface, query, position]);

  return (
    <article ref={ref} className="group bg-card rounded-2xl overflow-hidden shadow-soft hover:shadow-card transition-smooth border border-border/60 flex flex-col">
      <Link to={to} onClick={onOpen} className="relative aspect-[4/3] overflow-hidden block">
        <ResolvedMedia module="directory" recordId={b.id} role="cover"
          src={b.cover_image ? resolveBusinessImage(b.cover_image) : null}
          alt={`${b.name}${b.category ? ` — ${b.category}` : ""}${b.city ? ` in ${b.city}` : ""}`}
          className="w-full h-full object-cover group-hover:scale-105 transition-smooth"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-2">
          {b.featured && <Badge variant="featured">Featured</Badge>}
          {b.plan === "premium" && (
            <span className="inline-flex items-center gap-1 bg-secondary text-secondary-foreground text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full">
              <Sparkles className="h-3 w-3" /> Premium
            </span>
          )}
        </div>
        {b.distance_mi != null && (
          <span className="absolute bottom-3 right-3 rounded-full bg-background/95 px-2 py-0.5 text-[11px] font-semibold text-primary shadow-soft">
            {b.distance_mi < 10 ? b.distance_mi.toFixed(1) : Math.round(b.distance_mi)} mi
          </span>
        )}
      </Link>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link to={to} onClick={onOpen} className="block">
              <h3 className="font-semibold text-secondary truncate group-hover:text-primary transition-smooth">
                {b.name}
                {b.verified && <BadgeCheck className="inline h-4 w-4 ml-1 text-primary align-text-bottom" aria-label="Verified listing" />}
              </h3>
            </Link>
            <div className="text-xs text-muted-foreground mt-0.5 truncate">
              {[b.category, b.subcategory, b.price_range].filter(Boolean).join(" • ")}
            </div>
          </div>
          {b.rating ? (
            <div className="flex items-center gap-1 bg-success/10 text-success px-2 py-1 rounded-md text-xs font-bold shrink-0">
              <Star className="h-3 w-3 fill-current" /> {Number(b.rating).toFixed(1)}
            </div>
          ) : (
            <span className="text-[11px] text-muted-foreground shrink-0">New</span>
          )}
        </div>

        {b.description && <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{b.description}</p>}

        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {[b.neighborhood, b.city, b.state].filter(Boolean).join(", ") || "United States"} · {b.reviews_count ?? 0} reviews
          </span>
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          <OpenNowPill open={b.open_now} />
          {(b.tags ?? []).slice(0, 2).map((t) => (
            <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
              {t}
            </span>
          ))}
        </div>

        <div className="mt-auto pt-3 flex gap-2">
          <Button asChild variant="outline" size="sm" className="flex-1">
            <Link to={to} onClick={onOpen}>View</Link>
          </Button>
          {b.has_phone ? (
            <Button asChild variant="default" size="sm" className="flex-1">
              <Link to={to} onClick={onOpen}><Phone className="h-3.5 w-3.5" /> Call</Link>
            </Button>
          ) : b.website ? (
            <Button asChild variant="default" size="sm" className="flex-1">
              <a
                href={b.website}
                target="_blank"
                rel="noreferrer"
                onClick={() =>
                  track({
                    type: "website_clicked",
                    business_id: b.id,
                    surface,
                    query: query ?? null,
                    category: b.category,
                    city: b.city,
                    state: b.state,
                    position,
                  })
                }
              >
                <Globe className="h-3.5 w-3.5" /> Site
              </a>
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
};

export default BusinessResultCard;
