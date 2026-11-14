/**
 * Events discovery analytics client (E3).
 *
 * Same guarantees as the Directory (D6) and Marketplace (M7) pipelines:
 *  - fail-safe: analytics never breaks the product
 *  - no PII: only ids, taxonomy, geography and the raw search string
 *  - server-owned identity: `user_id` comes from the JWT inside the RPC
 *  - environment separation: preview/localhost traffic is tagged
 */

import { supabase } from "@/integrations/supabase/client";
import { analyticsEnvironment, analyticsSessionId, getAttribution } from "./track";

export const EVENT_DISCOVERY_EVENTS = [
  "events_view",
  "events_search",
  "events_zero_result",
  "events_category_viewed",
  "events_city_viewed",
  "events_filter_applied",
  "events_date_window_applied",
  "events_location_selected",
  "events_near_me_requested",
  "events_near_me_success",
  "events_near_me_denied",
  "event_impression",
  "event_detail_view",
  "event_save_clicked",
  "event_share_clicked",
  "event_calendar_added",
  "event_directions_clicked",
  "event_registration_clicked",
  "event_organizer_clicked",
] as const;

export type EventDiscoveryEventType = (typeof EVENT_DISCOVERY_EVENTS)[number];

export type EventsSurface =
  | "events_hub"
  | "events_results"
  | "events_category_page"
  | "events_city_page"
  | "event_detail"
  | "home";

export interface EventDiscoveryInput {
  type: EventDiscoveryEventType;
  event_id?: string | null;
  organizer_id?: string | null;
  category?: string | null;
  surface?: EventsSurface;
  city?: string | null;
  state?: string | null;
  query?: string | null;
  date_window?: string | null;
  result_count?: number | null;
  position?: number | null;
  sort?: string | null;
  metadata?: Record<string, unknown>;
}

/** Events that are meaningless without an event id. */
const EVENT_SCOPED = new Set<EventDiscoveryEventType>([
  "event_impression",
  "event_detail_view",
  "event_save_clicked",
  "event_share_clicked",
  "event_calendar_added",
  "event_directions_clicked",
  "event_registration_clicked",
]);

const BATCH_SIZE = 20;
const FLUSH_INTERVAL_MS = 5_000;
const MAX_QUEUE = 200;
const isBrowser = typeof window !== "undefined";

type WireEvent = Record<string, unknown>;

let queue: WireEvent[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let flushing = false;
const seen = new Set<string>();

const toWire = (e: EventDiscoveryInput): WireEvent | null => {
  if (EVENT_SCOPED.has(e.type) && !e.event_id) return null;
  const attribution = getAttribution();
  return {
    type: e.type,
    event_id: e.event_id ?? null,
    organizer_id: e.organizer_id ?? null,
    category: e.category ?? null,
    surface: e.surface ?? null,
    city: e.city ?? null,
    state: e.state ?? null,
    query: e.query?.trim() || null,
    date_window: e.date_window ?? null,
    result_count: typeof e.result_count === "number" ? Math.max(0, Math.round(e.result_count)) : null,
    position: typeof e.position === "number" ? Math.max(0, Math.round(e.position)) : null,
    sort: e.sort ?? null,
    referrer_kind: attribution.referrer_kind,
    utm_source: attribution.utm_source,
    utm_medium: attribution.utm_medium,
    utm_campaign: attribution.utm_campaign,
    metadata: e.metadata ?? {},
    ts: Date.now(),
  };
};

export const flushEventsAnalytics = async (): Promise<void> => {
  if (!isBrowser || flushing || queue.length === 0) return;
  flushing = true;
  const batch = queue.slice(0, BATCH_SIZE);
  queue = queue.slice(batch.length);
  try {
    await (supabase.rpc as any)("log_event_discovery_events", {
      _events: batch,
      _session_id: analyticsSessionId(),
      _environment: analyticsEnvironment(),
    });
  } catch {
    /* best-effort — drop the batch */
  } finally {
    flushing = false;
  }
};

/** Queue one events discovery signal. Never throws. */
export const trackEvents = (event: EventDiscoveryInput): void => {
  if (!isBrowser) return;
  try {
    const wire = toWire(event);
    if (!wire) return;
    if (queue.length >= MAX_QUEUE) return;
    queue.push(wire);
    if (queue.length >= BATCH_SIZE) void flushEventsAnalytics();
  } catch {
    /* never break the UI */
  }
};

/** Session-deduped variant so re-renders cannot inflate counts. */
export const trackEventsOnce = (key: string, event: EventDiscoveryInput): void => {
  if (seen.has(key)) return;
  seen.add(key);
  trackEvents(event);
};

export const trackEventImpression = (
  e: EventDiscoveryInput & { event_id: string },
): void => trackEventsOnce(`${e.event_id}|${e.surface ?? ""}|${e.query ?? ""}`, { ...e, type: "event_impression" });

export const startEventsAnalytics = (): void => {
  if (!isBrowser || timer) return;
  timer = setInterval(() => void flushEventsAnalytics(), FLUSH_INTERVAL_MS);
  const bye = () => void flushEventsAnalytics();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") bye();
  });
  window.addEventListener("pagehide", bye);
};
