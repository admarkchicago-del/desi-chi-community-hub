import { resolveBackend } from "@/lib/staging/environment"; // STAGING-ONLY hunk: portable code reads import.meta.env directly
/**
 * Marketplace analytics client (Phase M7).
 *
 * Shares the Directory pipeline's guarantees — fail-safe, no PII,
 * server-owned identity, environment separation — but writes to the
 * Marketplace event store through `log_marketplace_events`.
 *
 * Session id, attribution and environment are reused from the Directory
 * client so one visit is one session across the whole product.
 */

import { supabase } from "@/integrations/supabase/client";
import { analyticsEnvironment, analyticsSessionId, getAttribution } from "./track";
import {
  LISTING_SCOPED_EVENTS,
  type MarketplaceEventInput,
} from "./marketplaceEvents";

const BATCH_SIZE = 20;
const FLUSH_INTERVAL_MS = 5_000;
const MAX_QUEUE = 200;

const isBrowser = typeof window !== "undefined";

type WireEvent = Record<string, unknown>;

let queue: WireEvent[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let flushing = false;

/** Session-scoped dedupe keys so re-renders never inflate counts. */
const seen = new Set<string>();

const toWire = (e: MarketplaceEventInput): WireEvent | null => {
  if (LISTING_SCOPED_EVENTS.has(e.type) && !e.listing_id) return null;
  const attribution = getAttribution();
  return {
    type: e.type,
    listing_id: e.listing_id ?? null,
    category_id: e.category_id ?? null,
    subcategory_id: e.subcategory_id ?? null,
    surface: e.surface ?? null,
    city: e.city ?? null,
    state: e.state ?? null,
    query: e.query?.trim() || null,
    result_count: typeof e.result_count === "number" ? Math.max(0, Math.round(e.result_count)) : null,
    position: typeof e.position === "number" ? Math.max(0, Math.round(e.position)) : null,
    sort: e.sort ?? null,
    placement: e.placement ?? null,

    referrer_kind: attribution.referrer_kind,
    utm_source: attribution.utm_source,
    utm_medium: attribution.utm_medium,
    utm_campaign: attribution.utm_campaign,
    metadata: e.metadata ?? {},
    ts: Date.now(),
  };
};

/** Drain the queue to the server. Never throws. */
export const flushMarketplaceAnalytics = async (): Promise<void> => {
  if (!isBrowser || flushing || queue.length === 0) return;
  flushing = true;
  const batch = queue.slice(0, BATCH_SIZE);
  queue = queue.slice(batch.length);
  try {
    await (supabase.rpc as any)("log_marketplace_events", {
      _events: batch,
      _session_id: analyticsSessionId(),
      _environment: analyticsEnvironment(),
    });
  } catch {
    /* analytics is best-effort — drop the batch */
  } finally {
    flushing = false;
  }
};

/** Best-effort delivery when the tab is going away. */
const unloadFlush = () => {
  if (!isBrowser || queue.length === 0) return;
  const batch = queue.slice(0, BATCH_SIZE);
  queue = [];
  try {
    void fetch(`${resolveBackend().url}/rest/v1/rpc/log_marketplace_events`, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        apikey: resolveBackend().key,
      },
      body: JSON.stringify({
        _events: batch,
        _session_id: analyticsSessionId(),
        _environment: analyticsEnvironment(),
      }),
    });
  } catch {
    /* ignore */
  }
};

/** Queue a single marketplace event. */
export const trackMarketplace = (event: MarketplaceEventInput): void => {
  if (!isBrowser) return;
  try {
    const wire = toWire(event);
    if (!wire) return;
    if (queue.length >= MAX_QUEUE) return;
    queue.push(wire);
    if (queue.length >= BATCH_SIZE) void flushMarketplaceAnalytics();
  } catch {
    /* never break the UI */
  }
};

/** Queue an event at most once per session for the given key. */
export const trackMarketplaceOnce = (key: string, event: MarketplaceEventInput): void => {
  if (seen.has(key)) return;
  seen.add(key);
  trackMarketplace(event);
};

/** Listing exposure inside a result set — deduped per listing + surface. */
export const trackListingImpression = (
  event: MarketplaceEventInput & { listing_id: string },
): void => {
  trackMarketplaceOnce(`imp|${event.listing_id}|${event.surface ?? ""}`, {
    ...event,
    type: "marketplace_search_result_impression",
  });
};

/** Listing detail view — deduped per listing per session. */
export const trackListingView = (listingId: string, surface: MarketplaceEventInput["surface"] = "listing_detail"): void => {
  trackMarketplaceOnce(`view|${listingId}`, {
    type: "marketplace_listing_view",
    listing_id: listingId,
    surface,
  });
};

/** Start the background flush loop. Idempotent. */
export const startMarketplaceAnalytics = (): void => {
  if (!isBrowser || timer) return;
  getAttribution();
  timer = setInterval(() => void flushMarketplaceAnalytics(), FLUSH_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") unloadFlush();
  });
  window.addEventListener("pagehide", unloadFlush);
};
