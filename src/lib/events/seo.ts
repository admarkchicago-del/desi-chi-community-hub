import { SITE_ORIGIN, absoluteUrl } from "@/lib/seo/indexRules";

export { SITE_ORIGIN, absoluteUrl };

/**
 * DesiHerald Events — E3 SEO authority.
 *
 * One module owns Events URL construction, index eligibility and structured
 * data so no page invents its own rules and the sitemap can mirror policy.
 *
 * Index eligibility never drifts from public search eligibility: a page is
 * only indexable when it is a clean, unfiltered surface backed by real
 * published inventory.
 */

export const slugify = (s: string) =>
  s.toLowerCase().trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);

/** `chicago-il` — city landing key. */
export const citySlugify = (city: string, state?: string | null) =>
  slugify([city, state].filter(Boolean).join(" "));

export const parseCitySlug = (slug: string): { city: string; state: string | null } => {
  const parts = (slug || "").split("-");
  const last = parts[parts.length - 1] ?? "";
  const isState = /^[a-z]{2}$/.test(last);
  const state = isState ? last.toUpperCase() : null;
  const cityWords = isState ? parts.slice(0, -1) : parts;
  const city = cityWords.map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");
  return { city, state };
};

export const eventPath = (slug: string) => `/events/${slug}`;
export const eventCategoryPath = (category: string) => `/events/category/${category}`;
export const eventCityPath = (city: string, state?: string | null) => `/events/in/${citySlugify(city, state)}`;

/* ------------------------------------------------- indexation thresholds */

/** A category hub is a durable browse surface — one real event is enough. */
export const MIN_CATEGORY_EVENTS = 1;
/** City pages are programmatic: gate harder to prevent thin-page sprawl. */
export const MIN_CITY_EVENTS = 3;

/** Query params that must never mint a separate indexable Events URL. */
export const EVENTS_NON_INDEXABLE_PARAMS = [
  "q", "sort", "page", "when", "from", "to", "free", "virtual", "novirtual",
  "featured", "lat", "lng", "radius", "city", "state", "zip", "category",
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
  "gclid", "fbclid", "ref",
];

export const hasEventsFilterParams = (sp: URLSearchParams) =>
  EVENTS_NON_INDEXABLE_PARAMS.some((k) => {
    const v = sp.get(k);
    return v != null && v !== "" && v !== "all";
  });

export const eventsCategoryIndexable = (o: { known: boolean; filtered: boolean; eventCount: number }) =>
  o.known && !o.filtered && o.eventCount >= MIN_CATEGORY_EVENTS;

export const eventsCityIndexable = (o: { known: boolean; filtered: boolean; eventCount: number }) =>
  o.known && !o.filtered && o.eventCount >= MIN_CITY_EVENTS;

/* --------------------------------------------------------- structured data */

/** schema.org/Event built only from public-safe fields. */
export const eventJsonLd = (e: {
  title: string;
  slug: string;
  description?: string | null;
  cover_image?: string | null;
  starts_at: string;
  ends_at?: string | null;
  location?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
  is_virtual?: boolean;
  is_hybrid?: boolean;
  virtual_url?: string | null;
  is_free?: boolean;
  price_from_cents?: number | null;
  external_url?: string | null;
  cancelled_at?: string | null;
  organizer_name?: string | null;
}) => {
  const attendanceMode = e.is_hybrid
    ? "https://schema.org/MixedEventAttendanceMode"
    : e.is_virtual
      ? "https://schema.org/OnlineEventAttendanceMode"
      : "https://schema.org/OfflineEventAttendanceMode";

  const place = e.is_virtual && !e.is_hybrid
    ? { "@type": "VirtualLocation", url: e.virtual_url || absoluteUrl(eventPath(e.slug)) }
    : {
        "@type": "Place",
        name: e.location || e.city || "To be announced",
        address: {
          "@type": "PostalAddress",
          streetAddress: e.address || undefined,
          addressLocality: e.city || undefined,
          addressRegion: e.state || undefined,
          postalCode: e.zip || undefined,
          addressCountry: "US",
        },
      };

  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    description: e.description || undefined,
    image: e.cover_image || undefined,
    startDate: e.starts_at,
    endDate: e.ends_at || undefined,
    eventAttendanceMode: attendanceMode,
    eventStatus: e.cancelled_at
      ? "https://schema.org/EventCancelled"
      : "https://schema.org/EventScheduled",
    location: place,
    organizer: e.organizer_name
      ? { "@type": "Organization", name: e.organizer_name }
      : undefined,
    url: absoluteUrl(eventPath(e.slug)),
    offers: {
      "@type": "Offer",
      price: e.is_free ? 0 : (e.price_from_cents ?? 0) / 100,
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url: e.external_url || absoluteUrl(eventPath(e.slug)),
    },
  } as Record<string, unknown>;
};
