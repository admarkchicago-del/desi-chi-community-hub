import { resolveBackend } from "@/lib/staging/environment"; // STAGING-ONLY hunk: portable code reads import.meta.env directly
/**
 * Deals analytics client (D3).
 *
 * Same guarantees as the Directory/Marketplace pipelines: fail-safe, no PII,
 * server-owned identity and environment separation. Writes to `deal_events`
 * through the `log_deal_events` RPC.
 */

import { supabase } from "@/integrations/supabase/client";
import { analyticsEnvironment, analyticsSessionId, getAttribution } from "./track";
import { DEAL_EVENTS, DEAL_SCOPED_EVENTS, type DealEventInput } from "./dealsEvents";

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

const toWire = (e: DealEventInput): WireEvent | null => {
  if (DEAL_SCOPED_EVENTS.has(e.type) && !e.deal_id) return null;
  const attribution = getAttribution();
  return {
    type: e.type,
    deal_id: e.deal_id ?? null,
    category: e.category ?? null,
    surface: e.surface ?? null,
    city: e.city ?? null,
    state: e.state ?? null,
    query: e.query?.trim() || null,
    result_count: typeof e.result_count === "number" ? Math.max(0, Math.round(e.result_count)) : null,
    position: typeof e.position === "number" ? Math.max(0, Math.round(e.position)) : null,
    referrer_kind: attribution.referrer_kind,
    utm_source: attribution.utm_source,
    utm_medium: attribution.utm_medium,
    utm_campaign: attribution.utm_campaign,
    metadata: e.metadata ?? {},
    ts: Date.now(),
  };
};

/** Drain the queue to the server. Never throws. */
export const flushDealsAnalytics = async (): Promise<void> => {
  if (!isBrowser || flushing || queue.length === 0) return;
  flushing = true;
  const batch = queue.slice(0, BATCH_SIZE);
  queue = queue.slice(batch.length);
  try {
    await (supabase.rpc as any)("log_deal_events", {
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
    void fetch(`${resolveBackend().url}/rest/v1/rpc/log_deal_events`, {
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

/** Queue a single deal event. */
export const trackDeal = (event: DealEventInput): void => {
  if (!isBrowser) return;
  try {
    const wire = toWire(event);
    if (!wire) return;
    if (queue.length >= MAX_QUEUE) return;
    queue.push(wire);
    if (queue.length >= BATCH_SIZE) void flushDealsAnalytics();
  } catch {
    /* never break the UI */
  }
};

/** Queue an event at most once per session for the given key. */
export const trackDealOnce = (key: string, event: DealEventInput): void => {
  if (seen.has(key)) return;
  seen.add(key);
  trackDeal(event);
};

/** Deal exposure inside a result set — deduped per deal + surface. */
export const trackDealImpression = (
  dealId: string,
  surface: string,
  extra: Partial<DealEventInput> = {},
): void => {
  trackDealOnce(`imp|${dealId}|${surface}`, {
    ...extra,
    type: DEAL_EVENTS.impression,
    deal_id: dealId,
    surface,
  });
};

/** Deal detail view — deduped per deal per session. */
export const trackDealView = (dealId: string, surface = "deal_detail"): void => {
  trackDealOnce(`view|${dealId}`, { type: DEAL_EVENTS.detailView, deal_id: dealId, surface });
};

/** Search executed on a Deals surface. */
export const trackDealSearch = (
  query: string | null | undefined,
  resultCount: number,
  surface: string,
): void => {
  trackDeal({
    type: DEAL_EVENTS.search,
    query: query ?? null,
    result_count: resultCount,
    surface,
  });
};

/** Contact / conversion CTA on a deal. */
export const trackDealCta = (
  kind: "website" | "phone" | "directions" | "promo_code",
  dealId: string,
  surface = "deal_detail",
): void => {
  const type =
    kind === "website" ? DEAL_EVENTS.websiteClick
    : kind === "phone" ? DEAL_EVENTS.phoneClick
    : kind === "directions" ? DEAL_EVENTS.directionsClick
    : DEAL_EVENTS.promoCodeCopy;
  trackDeal({ type, deal_id: dealId, surface });
};

/** Start the background flush loop. Idempotent. */
export const startDealsAnalytics = (): void => {
  if (!isBrowser || timer) return;
  getAttribution();
  timer = setInterval(() => void flushDealsAnalytics(), FLUSH_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") unloadFlush();
  });
  window.addEventListener("pagehide", unloadFlush);
};
