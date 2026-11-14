import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { MockEvent, EventCategory } from "@/data/eventsMockData";

/**
 * E1 — Trust & Data Foundation.
 *
 * These hooks are strictly database-backed. There is NO mock fallback:
 * a backend failure surfaces as `error`, an empty result surfaces as an
 * empty array. Mock event data may only be used by isolated dev previews.
 */

export type EventRecord = MockEvent & {
  external_url?: string | null;
  is_test?: boolean;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  organizer_slug?: string | null;
  organizer_verified?: boolean;
};

/** Columns the public may read (organizer contact details stay private). */
/**
 * Public event columns. Internal moderation/identity fields (submitter_id, reviewed_by,
 * reviewed_at, submitted_at, correction_notes, rejection_reason) are revoked from `anon`
 * at the database level and must never be requested here.
 */
export const PUBLIC_EVENT_COLUMNS =
  "id,slug,title,description,description_long,cover_image,gallery,starts_at,ends_at,timezone," +
  "location,address,zip,city,state,latitude,longitude,category,tags,status,moderation_status," +
  "is_virtual,is_hybrid,virtual_url,is_featured,is_sponsored,sponsor_label,is_recurring," +
  "recurrence_rule,series_id,is_free,price_from_cents,price_to_cents,external_url,view_count," +
  "sort_weight,capacity,registration_required,waiver_text,custom_questions,no_commission_badge," +
  "publish_at,is_test,cancelled_at,cancellation_reason,organizer_id,business_id,venue_id," +
  "created_at,updated_at";

const PUBLIC_SELECT =
  `${PUBLIC_EVENT_COLUMNS}, event_organizers!events_organizer_id_fkey(name, slug, website, avatar_url, verified)`;


export interface UseEventsOpts {
  category?: EventCategory | "all";
  location?: string;
  featured?: boolean;
  free?: boolean;
  virtual?: boolean;
  sponsored?: boolean;
  search?: string;
  limit?: number;
}

export type EventsErrorKind = "permission" | "network" | "backend";

export interface EventsError {
  kind: EventsErrorKind;
  message: string;
}

const friendlyError = (err: any): EventsError => {
  const code = err?.code ?? "";
  const raw = String(err?.message ?? "");
  // Log full technical detail for developers, never surface it to users.
  console.error("[events] backend failure", { code, raw, details: err?.details });
  if (code === "42501" || /permission denied|row-level security/i.test(raw)) {
    return { kind: "permission", message: "You don't have access to these events." };
  }
  if (/fetch|network|Failed to fetch/i.test(raw)) {
    return { kind: "network", message: "We couldn't reach the events service. Check your connection and try again." };
  }
  return { kind: "backend", message: "We couldn't load events right now. Please try again shortly." };
};

const rowToEvent = (row: any): EventRecord => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  description: row.description ?? "",
  description_long: row.description_long ?? row.description ?? "",
  starts_at: row.starts_at,
  ends_at: row.ends_at ?? undefined,
  timezone: row.timezone ?? "America/Chicago",
  cover_image: row.cover_image ?? "",
  gallery: Array.isArray(row.gallery) ? row.gallery : [],
  category: (row.category ?? "community") as EventCategory,
  tags: row.tags ?? [],
  city: row.city ?? "",
  state: row.state ?? "IL",
  location: row.location ?? "",
  address: row.address ?? undefined,
  latitude: row.latitude ?? undefined,
  longitude: row.longitude ?? undefined,
  is_virtual: !!row.is_virtual,
  is_hybrid: !!row.is_hybrid,
  virtual_url: row.virtual_url ?? undefined,
  is_featured: !!row.is_featured,
  is_sponsored: !!row.is_sponsored,
  sponsor_label: row.sponsor_label ?? undefined,
  is_free: row.is_free ?? true,
  price_from_cents: row.price_from_cents ?? undefined,
  price_to_cents: row.price_to_cents ?? undefined,
  organizer: {
    name: row.event_organizers?.name ?? "Community Organizer",
    website: row.event_organizers?.website ?? undefined,
    avatar_url: row.event_organizers?.avatar_url ?? undefined,
  },
  view_count: Number(row.view_count ?? 0),
  waiver_text: row.waiver_text ?? undefined,
  capacity: row.capacity ?? undefined,
  custom_questions: Array.isArray(row.custom_questions) ? row.custom_questions : [],
  external_url: row.external_url ?? null,
  is_test: !!row.is_test,
  cancelled_at: row.cancelled_at ?? null,
  cancellation_reason: row.cancellation_reason ?? null,
  organizer_slug: row.event_organizers?.slug ?? null,
  organizer_verified: !!row.event_organizers?.verified,
});

function filterEvents(events: EventRecord[], opts: UseEventsOpts): EventRecord[] {
  let out = events;
  if (opts.category && opts.category !== "all") out = out.filter((e) => e.category === opts.category);
  if (opts.location && opts.location !== "All Locations") {
    out = out.filter((e) => e.city.toLowerCase().includes(opts.location!.toLowerCase()));
  }
  if (opts.featured) out = out.filter((e) => e.is_featured);
  if (opts.free) out = out.filter((e) => e.is_free);
  if (opts.virtual) out = out.filter((e) => e.is_virtual || e.is_hybrid);
  if (opts.sponsored) out = out.filter((e) => e.is_sponsored);
  if (opts.search) {
    const q = opts.search.toLowerCase();
    out = out.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
    );
  }
  out = [...out].sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  if (opts.limit) out = out.slice(0, opts.limit);
  return out;
}

export function useEvents(opts: UseEventsOpts = {}) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<EventsError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        // Public visibility is enforced by RLS; the status filter is only a
        // narrowing hint, never the security boundary.
        const { data, error: dbError } = await supabase
          .from("events")
          .select(PUBLIC_SELECT)
          .eq("status", "published")
          .eq("is_test", false)
          .is("cancelled_at", null)
          .order("starts_at", { ascending: true })
          .limit(200);

        if (dbError) throw dbError;
        if (!active) return;
        setEvents(filterEvents((data ?? []).map(rowToEvent), opts));
      } catch (err) {
        if (!active) return;
        setEvents([]);
        setError(friendlyError(err));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(opts), reloadKey]);

  return {
    events,
    loading,
    error,
    isEmpty: !loading && !error && events.length === 0,
    refetch: () => setReloadKey((k) => k + 1),
  };
}

export function useEvent(slug?: string) {
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<EventsError | null>(null);

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { data, error: dbError } = await supabase
          .from("events")
          .select(PUBLIC_SELECT)
          .eq("slug", slug)
          .maybeSingle();
        if (dbError) throw dbError;
        if (!active) return;
        if (data) {
          setEvent(rowToEvent(data));
          supabase.rpc("increment_event_view", { _event_id: data.id }).then(() => {});
        } else {
          // Real "not found" (or not publicly visible) — never substitute a mock.
          setEvent(null);
        }
      } catch (err) {
        if (!active) return;
        setEvent(null);
        setError(friendlyError(err));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  return { event, loading, error, notFound: !loading && !error && !event };
}
