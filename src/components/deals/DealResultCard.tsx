import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Clock, MapPin, Ticket, BadgeCheck, Sparkles, Navigation } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import DealImage from "@/components/deals/DealImage";
import { dealDiscountDisplay, dealTimeLeft, isEndingSoon } from "@/lib/deals/taxonomy";
import { trackDealImpression } from "@/lib/analytics/dealsTrack";
import type { DealSearchResult } from "@/lib/deals/search";

type Props = { deal: DealSearchResult; compact?: boolean; surface?: string; position?: number };

/** Canonical public deal card — one presentation contract for every surface. */
const DealResultCard = ({ deal, compact, surface = "deal_list", position }: Props) => {
  const discount = dealDiscountDisplay(deal);
  const ending = isEndingSoon(deal.ends_at);
  const place = [deal.city, deal.state].filter(Boolean).join(", ");

  // Impression — deduped per deal + surface for the whole session.
  useEffect(() => {
    if (deal.id) trackDealImpression(deal.id, surface, { position });
  }, [deal.id, surface, position]);


  return (
    <Link
      to={`/deals/${deal.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card transition-smooth hover:border-primary/40 hover:shadow-lg"
    >
      <div className={`relative ${compact ? "h-32" : "h-44"} bg-muted overflow-hidden`}>
        <DealImage
          dealId={deal.id}
          src={deal.image}
          alt={deal.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-primary-foreground">
          {discount.headline}
        </span>
        {deal.editorial_pick && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-secondary/90 px-2 py-1 text-[10px] font-semibold uppercase text-secondary-foreground">
            <Sparkles className="h-3 w-3" /> Editor's pick
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="truncate font-medium text-foreground">{deal.business_name}</span>
          {deal.business_verified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-primary" />}
        </div>

        <h3 className="line-clamp-2 font-semibold leading-snug group-hover:text-primary">{deal.title}</h3>

        {discount.sub && <p className="text-sm font-medium text-foreground">{discount.sub}</p>}
        {!compact && deal.summary && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{deal.summary}</p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs text-muted-foreground">
          {place && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {place}
            </span>
          )}
          {deal.distance_mi != null && (
            <span className="inline-flex items-center gap-1">
              <Navigation className="h-3.5 w-3.5" /> {deal.distance_mi.toFixed(1)} mi
            </span>
          )}
          <span className={`inline-flex items-center gap-1 ${ending ? "font-semibold text-rose-600" : ""}`}>
            <Clock className="h-3.5 w-3.5" /> {dealTimeLeft(deal.ends_at)}
          </span>
        </div>

        {deal.category_name && (
          <Badge variant="outline" className="w-fit text-[11px]">
            {deal.category_name}
          </Badge>
        )}
      </div>
    </Link>
  );
};

export default DealResultCard;
