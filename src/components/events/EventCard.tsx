import ResolvedMedia from "@/components/media/ResolvedMedia";
import { Link } from "react-router-dom";
import { Bookmark, Clock, Flame, MapPin, Navigation, Sparkles, Video } from "lucide-react";
import { formatPrice, formatEventDate, formatEventTime } from "@/lib/eventFormat";
import { trackEventImpression, trackEvents } from "@/lib/analytics/eventsTrack";
import { useEffect, useRef } from "react";

/**
 * Public event card. Accepts any public event shape — the `events_search`
 * row or a legacy record — and never renders organizer contact details.
 */
export interface EventCardItem {
  id: string;
  slug: string;
  title: string;
  cover_image?: string | null;
  starts_at: string;
  city?: string | null;
  state?: string | null;
  location?: string | null;
  category?: string | null;
  is_featured?: boolean;
  is_sponsored?: boolean;
  is_virtual?: boolean;
  is_hybrid?: boolean;
  is_free?: boolean;
  price_from_cents?: number | null;
  price_to_cents?: number | null;
  distance_km?: number | null;
}

interface Props {
  event: EventCardItem;
  compact?: boolean;
  /** Analytics context — enables deduped impression logging. */
  surface?: string;
  position?: number;
}

const FALLBACK =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#e9e4dc"/><text x="50%" y="50%" font-family="sans-serif" font-size="22" fill="#8a8175" text-anchor="middle">DesiHerald Event</text></svg>`,
  );

const EventCard = ({ event, surface, position }: Props) => {
  const date = new Date(event.starts_at);
  const day = String(date.getDate()).padStart(2, "0");
  const mon = date.toLocaleString("en-US", { month: "short" });
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!surface || !ref.current) return;
    const el = ref.current;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          trackEventImpression({
            type: "event_impression",
            event_id: event.id,
            category: event.category ?? null,
            city: event.city ?? null,
            state: event.state ?? null,
            surface: surface as any,
            position,
          });
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [event.id, event.category, event.city, event.state, surface, position]);

  const miles = event.distance_km != null ? Math.round(event.distance_km * 0.621) : null;

  return (
    <Link
      ref={ref}
      to={`/events/${event.slug}`}
      className="group block rounded-2xl overflow-hidden bg-card border border-border/50 hover:shadow-lg transition-smooth"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <ResolvedMedia module="events" recordId={event.id} role="poster"
          src={event.cover_image}
          alt={event.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {event.is_featured && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-primary-foreground text-[11px] font-bold uppercase tracking-wider">
              <Flame className="h-3 w-3" /> Featured
            </span>
          )}
          {event.is_sponsored && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 text-white text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="h-3 w-3" /> Sponsored
            </span>
          )}
          {(event.is_virtual || event.is_hybrid) && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-background/95 text-foreground text-[11px] font-bold uppercase tracking-wider border border-border">
              <Video className="h-3 w-3" /> {event.is_hybrid ? "Hybrid" : "Virtual"}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            trackEvents({ type: "event_save_clicked", event_id: event.id, surface: surface as any });
          }}
          className="absolute top-3 right-3 h-9 w-9 grid place-items-center rounded-full bg-background/90 hover:bg-background"
          aria-label="Save event"
        >
          <Bookmark className="h-4 w-4" />
        </button>
        {event.category && (
          <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-background/95 text-xs font-semibold capitalize">
            {event.category}
          </span>
        )}
      </div>
      <div className="p-5">
        <div className="flex items-start gap-4">
          <div className="shrink-0 w-14 h-16 rounded-xl bg-primary/10 text-primary grid place-items-center">
            <span className="text-xl font-bold leading-none">{day}</span>
            <span className="text-[10px] font-bold uppercase tracking-wider mt-1">{mon}</span>
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base md:text-lg font-semibold leading-snug group-hover:text-primary transition-smooth line-clamp-2">
              {event.title}
            </h3>
            <div className="mt-2 text-sm text-muted-foreground space-y-1">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {[event.location, event.city].filter(Boolean).join(" • ") ||
                    (event.is_virtual ? "Online event" : "Location to be announced")}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> {formatEventDate(event.starts_at)} • {formatEventTime(event.starts_at)}
              </div>
              {miles != null && (
                <div className="flex items-center gap-1.5">
                  <Navigation className="h-3.5 w-3.5" /> {miles} miles away
                </div>
              )}
            </div>
            <div className="mt-2 text-sm font-bold text-primary">
              {event.is_free
                ? "Free"
                : formatPrice(event.price_from_cents ?? undefined, event.price_to_cents ?? undefined)}
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default EventCard;
