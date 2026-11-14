import ResolvedMedia from "@/components/media/ResolvedMedia";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Heart, MapPin, Clock, Share2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import Badge from "@/components/common/Badge";
import SellerBadge from "./SellerBadge";
import { getPlaceholderImage } from "@/lib/placeholderImages";
import { trackListingImpression, trackMarketplace } from "@/lib/analytics/marketplaceTrack";
import { listingPath } from "@/lib/seo/marketplaceSeo";
import type { MarketplaceSurface } from "@/lib/analytics/marketplaceEvents";


export type MarketplaceListing = {
  id: string;
  title: string;
  price_cents: number | null;
  currency: string;
  city: string | null;
  neighborhood: string | null;
  created_at: string;
  images: any;
  is_featured: boolean;
  is_urgent: boolean;
  is_negotiable: boolean;
  status: string;
  seller_badge?: "none" | "verified_seller" | "verified_business" | "trusted_member" | null;
  category?: string | null;
  featured_tier?: "free" | "featured" | "premium" | "spotlight" | null;
  /** Paid placement (M9). Always disclosed to buyers, never silent. */
  is_promoted?: boolean | null;
};


function formatPrice(cents: number | null, currency = "USD") {
  if (cents == null) return "Contact for price";
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${Math.max(1, m)}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return `${Math.floor(d / 7)}w ago`;
}

export default function MarketplaceCard({
  listing,
  isSaved,
  onToggleSave,
  className,
  surface = "search_results",
  position,
  query,
}: {
  listing: MarketplaceListing;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  className?: string;
  /** Analytics: where this card was rendered. */
  surface?: MarketplaceSurface;
  /** Analytics: 1-based rank inside the result set. */
  position?: number;
  /** Analytics: search query that produced this card, when applicable. */
  query?: string | null;
}) {
  const images = Array.isArray(listing.images) ? listing.images : [];
  const firstImage = typeof images[0] === "string" ? images[0] : images[0]?.url;
  const cover = firstImage || getPlaceholderImage(listing.category, listing.id);
  const isNew = Date.now() - new Date(listing.created_at).getTime() < 48 * 3600 * 1000;

  // Impression = the card was actually visible, not merely mounted.
  const cardRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            trackListingImpression({
              type: "marketplace_search_result_impression",
              listing_id: listing.id,
              surface,
              position,
              query: query ?? null,
              placement: listing.is_promoted ? "promoted" : "organic",
            });

            observer.disconnect();
          }
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [listing.id, surface, position, query]);

  return (
    <article ref={cardRef} className={cn("group bg-card rounded-2xl overflow-hidden border border-border/60 shadow-soft hover:shadow-card transition-smooth flex flex-col", className)}>
      <div className="relative">
        <Link to={listingPath(listing.id, listing.title)} className="relative aspect-[4/3] overflow-hidden bg-muted block">
          <ResolvedMedia module="marketplace" recordId={listing.id} role="primary" src={cover} alt={listing.title} className="w-full h-full object-cover group-hover:scale-105 transition-smooth" />

          <div className="absolute top-2 left-2 flex flex-wrap gap-1">
            {listing.is_promoted && <Badge variant="sponsored">Promoted</Badge>}
            {listing.featured_tier === "spotlight" && <Badge variant="featured">★ Spotlight</Badge>}

            {listing.featured_tier === "premium" && <Badge variant="featured">Premium</Badge>}
            {(listing.featured_tier === "featured" || (listing.is_featured && !listing.featured_tier)) && <Badge variant="featured">Featured</Badge>}
            {listing.is_urgent && <Badge variant="urgent">Urgent</Badge>}
            {listing.price_cents === 0 && <Badge variant="new">Free</Badge>}
            {isNew && !listing.is_featured && !listing.is_urgent && listing.featured_tier !== "premium" && listing.featured_tier !== "spotlight" && <Badge variant="new">New</Badge>}
            {listing.is_negotiable && <Badge variant="sponsored">Negotiable</Badge>}
          </div>
          {listing.category && (
            <div className="absolute bottom-2 left-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider bg-background/90 text-secondary px-2 py-1 rounded-full shadow-soft">
                {listing.category}
              </span>
            </div>
          )}
        </Link>
        <div className="absolute top-2 right-2 flex gap-1.5 z-10">
          <button
            aria-label={isSaved ? "Unsave" : "Save"}
            onClick={(e) => {
              e.preventDefault();
              trackMarketplace({
                type: isSaved ? "marketplace_listing_unsave" : "marketplace_listing_save",
                listing_id: listing.id,
                surface,
              });
              onToggleSave(listing.id);
            }}

            className="h-9 w-9 grid place-items-center rounded-full bg-background/95 shadow-soft hover:bg-primary hover:text-primary-foreground transition-smooth"
          >
            <Heart className={cn("h-4 w-4", isSaved && "fill-primary text-primary")} />
          </button>
          <button
            aria-label="Share"
            onClick={async (e) => {
              e.preventDefault();
              const url = `${window.location.origin}${listingPath(listing.id, listing.title)}`;
              try {
                if ((navigator as any).share) {
                  await (navigator as any).share({ title: listing.title, url });
                  return;
                }
              } catch {}
              try { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
              catch { toast.error("Could not share"); }
            }}
            className="h-9 w-9 grid place-items-center rounded-full bg-background/95 shadow-soft hover:bg-primary hover:text-primary-foreground transition-smooth"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="p-3 space-y-1.5 flex-1">
        <div className="text-success font-bold text-base">{formatPrice(listing.price_cents, listing.currency)}</div>
        <Link to={listingPath(listing.id, listing.title)} className="block font-semibold text-secondary text-sm line-clamp-2 hover:text-primary transition-smooth">
          {listing.title}
        </Link>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1 truncate">
            <MapPin className="h-3 w-3 shrink-0" /> {listing.neighborhood || listing.city || "—"}
          </span>
          <span className="flex items-center gap-1 shrink-0">
            <Clock className="h-3 w-3" /> {timeAgo(listing.created_at)}
          </span>
        </div>
        {listing.seller_badge && listing.seller_badge !== "none" && (
          <SellerBadge badge={listing.seller_badge} />
        )}
      </div>
    </article>
  );
}
