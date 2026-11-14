import { supabase } from "@/integrations/supabase/client";

/**
 * Canonical DesiHerald Events discovery contract (E3).
 *
 * One backend pathway — the `events_search` RPC — powers the Events hub,
 * keyword search, category pages, city pages and "near me". The RPC owns
 * public eligibility (published + approved + non-test + not cancelled +
 * live/upcoming) and the meaning of every date window, so no client can
 * drift from the server's definition of "this weekend".
 *
 * Nothing here may request organizer contact details or moderation fields.
 */

export type EventsSort = "date" | "relevance" | "distance" | "newest";

/** Server-owned date windows. `custom` uses `dateFrom` / `dateTo`. */
export type EventsDateWindow =
  | "upcoming"
  | "today"
  | "tomorrow"
  | "weekend"
  | "week"
  | "month"
  | "past"
  | "custom";

export const DATE_WINDOWS: { value: EventsDateWindow; label: string }[] = [
  { value: "upcoming", label: "Any date" },
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "weekend", label: "This weekend" },
  { value: "week", label: "Next 7 days" },
  { value: "month", label: "Next 30 days" },
];

export type EventsSearchParams = {
  q?: string;
  category?: string;
  city?: string;
  state?: string;
  zip?: string;
  /** Only set for user-initiated browser geolocation. */
  lat?: number | null;
  lng?: number | null;
  radiusKm?: number | null;
  when?: EventsDateWindow;
  dateFrom?: string | null;
  dateTo?: string | null;
  freeOnly?: boolean;
  virtualOnly?: boolean;
  includeVirtual?: boolean;
  featuredOnly?: boolean;
  sort?: EventsSort;
  page?: number;
  pageSize?: number;
};

export type EventsSearchRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  cover_image: string | null;
  starts_at: string;
  ends_at: string | null;
  timezone: string;
  location: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  latitude: number | null;
  longitude: number | null;
  category: string;
  tags: string[] | null;
  is_virtual: boolean;
  is_hybrid: boolean;
  is_featured: boolean;
  is_sponsored: boolean;
  sponsor_label: string | null;
  is_free: boolean;
  price_from_cents: number | null;
  price_to_cents: number | null;
  registration_required: boolean;
  external_url: string | null;
  view_count: number;
  organizer_id: string | null;
  organizer_name: string | null;
  organizer_slug: string | null;
  organizer_verified: boolean;
  business_id: string | null;
  distance_km: number | null;
  relevance: number;
  total_count: number;
};

export const DEFAULT_EVENTS_PAGE_SIZE = 24;
export const DEFAULT_RADIUS_KM = 50;

export const EMPTY_EVENTS_SEARCH: EventsSearchParams = {
  q: "",
  category: "",
  city: "",
  state: "",
  zip: "",
  lat: null,
  lng: null,
  radiusKm: null,
  when: "upcoming",
  freeOnly: false,
  virtualOnly: false,
  includeVirtual: true,
  featuredOnly: false,
  sort: "date",
  page: 1,
  pageSize: DEFAULT_EVENTS_PAGE_SIZE,
};

export async function searchEvents(p: EventsSearchParams) {
  const { data, error } = await (supabase.rpc as any)("events_search", {
    _q: p.q?.trim() || null,
    _category: p.category && p.category !== "all" ? p.category : null,
    _city: p.city || null,
    _state: p.state && p.state !== "all" ? p.state : null,
    _zip: p.zip || null,
    _lat: p.lat ?? null,
    _lng: p.lng ?? null,
    _radius_km: p.lat != null && p.lng != null ? (p.radiusKm ?? DEFAULT_RADIUS_KM) : null,
    _when: p.when || "upcoming",
    _date_from: p.dateFrom ?? null,
    _date_to: p.dateTo ?? null,
    _free_only: !!p.freeOnly,
    _virtual_only: !!p.virtualOnly,
    _include_virtual: p.includeVirtual !== false,
    _featured_only: !!p.featuredOnly,
    _sort: p.sort || "date",
    _page: p.page || 1,
    _page_size: p.pageSize || DEFAULT_EVENTS_PAGE_SIZE,
  });
  if (error) throw error;
  const rows = (data ?? []) as EventsSearchRow[];
  return { rows, total: rows.length ? Number(rows[0].total_count) : 0 };
}

export type EventsLocationSuggestion = {
  kind: "city" | "zip";
  label: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  event_count: number;
};

export async function suggestEventLocations(q: string, limit = 8) {
  if (!q || q.trim().length < 2) return [] as EventsLocationSuggestion[];
  const { data, error } = await (supabase.rpc as any)("events_location_suggest", {
    _q: q.trim(),
    _limit: limit,
  });
  if (error) throw error;
  return (data ?? []) as EventsLocationSuggestion[];
}

export type EventsFacets = {
  total: number;
  free: number;
  virtual: number;
  this_week: number;
  categories: { category: string; count: number }[];
  cities: { city: string; state: string | null; count: number }[];
};

export async function fetchEventsFacets(city?: string, state?: string) {
  const { data, error } = await (supabase.rpc as any)("events_facets", {
    _city: city || null,
    _state: state && state !== "all" ? state : null,
  });
  if (error) throw error;
  return (data ?? {
    total: 0, free: 0, virtual: 0, this_week: 0, categories: [], cities: [],
  }) as EventsFacets;
}

/* ------------------------- URL state (shareable) ------------------------- */

export function eventsParamsFromSearch(sp: URLSearchParams): EventsSearchParams {
  const num = (v: string | null) => (v && !Number.isNaN(Number(v)) ? Number(v) : null);
  return {
    q: sp.get("q") || "",
    category: sp.get("category") || "",
    city: sp.get("city") || "",
    state: sp.get("state") || "",
    zip: sp.get("zip") || "",
    lat: num(sp.get("lat")),
    lng: num(sp.get("lng")),
    radiusKm: num(sp.get("radius")),
    when: (sp.get("when") as EventsDateWindow) || "upcoming",
    dateFrom: sp.get("from"),
    dateTo: sp.get("to"),
    freeOnly: sp.get("free") === "1",
    virtualOnly: sp.get("virtual") === "1",
    includeVirtual: sp.get("novirtual") !== "1",
    featuredOnly: sp.get("featured") === "1",
    sort: (sp.get("sort") as EventsSort) || "date",
    page: Math.max(1, num(sp.get("page")) ?? 1),
    pageSize: DEFAULT_EVENTS_PAGE_SIZE,
  };
}

export function eventsSearchToParams(p: EventsSearchParams): URLSearchParams {
  const sp = new URLSearchParams();
  const set = (k: string, v?: string | null) => { if (v) sp.set(k, v); };
  set("q", p.q?.trim());
  set("category", p.category && p.category !== "all" ? p.category : "");
  set("city", p.city);
  set("state", p.state && p.state !== "all" ? p.state : "");
  set("zip", p.zip);
  if (p.lat != null && p.lng != null) {
    sp.set("lat", p.lat.toFixed(4));
    sp.set("lng", p.lng.toFixed(4));
    sp.set("radius", String(p.radiusKm ?? DEFAULT_RADIUS_KM));
  }
  if (p.when && p.when !== "upcoming") sp.set("when", p.when);
  set("from", p.dateFrom);
  set("to", p.dateTo);
  if (p.freeOnly) sp.set("free", "1");
  if (p.virtualOnly) sp.set("virtual", "1");
  if (p.includeVirtual === false) sp.set("novirtual", "1");
  if (p.featuredOnly) sp.set("featured", "1");
  if (p.sort && p.sort !== "date") sp.set("sort", p.sort);
  if (p.page && p.page > 1) sp.set("page", String(p.page));
  return sp;
}

/** How many *secondary* criteria are active — drives the Filters badge. */
export function eventsActiveFilterCount(p: EventsSearchParams) {
  return (
    [p.freeOnly, p.virtualOnly, p.featuredOnly, p.includeVirtual === false].filter(Boolean).length +
    (p.when && p.when !== "upcoming" ? 1 : 0) +
    (p.sort && p.sort !== "date" ? 1 : 0)
  );
}

/** True when the visitor expressed any discovery intent (not a bare browse). */
export function hasEventsIntent(p: EventsSearchParams) {
  return Boolean(
    p.q?.trim() ||
    (p.category && p.category !== "all") ||
    p.city || (p.state && p.state !== "all") || p.zip ||
    (p.lat != null && p.lng != null) ||
    (p.when && p.when !== "upcoming") ||
    p.freeOnly || p.virtualOnly || p.featuredOnly,
  );
}

export const locationLabel = (p: EventsSearchParams) => {
  if (p.lat != null && p.lng != null) return "Near me";
  if (p.zip) return p.zip;
  if (p.city && p.state) return `${p.city}, ${p.state}`;
  return p.city || p.state || "";
};
