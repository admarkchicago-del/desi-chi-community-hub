import { resolveBackend } from "@/lib/staging/environment"; // STAGING-ONLY hunk: portable code reads import.meta.env directly
/**
 * Reels analytics transport (R5).
 *
 * Same guarantees as the Directory / Deals / Marketplace pipelines:
 *  - **Fail-safe**: a failed flush drops the batch. Playback is the product;
 *    analytics never throws into the render path.
 *  - **Non-blocking**: events are queued in memory and flushed on an interval,
 *    on reel change, on tab hide and on page hide (`keepalive` fetch).
 *  - **No PII**: only reel ids, taxonomy values and a first-party session token.
 *  - **Server-owned identity**: creator attribution, staff/owner flags, reel
 *    status eligibility and watch-time bounds are all enforced inside
 *    `reels_track_events`. The browser cannot assert them.
 */

import { privacyOptOut } from "./privacy";
import { supabase } from "@/integrations/supabase/client";
import { analyticsEnvironment, analyticsSessionId, getAttribution } from "./track";
import { REEL_EVENTS, type ReelEventInput } from "./reelsEvents";

const BATCH_SIZE = 20;
const FLUSH_INTERVAL_MS = 5_000;
const MAX_QUEUE = 200;

const isBrowser = typeof window !== "undefined";

type WireEvent = Record<string, unknown>;

let queue: WireEvent[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let flushing = false;
let started = false;

/** Session-scoped idempotency keys already emitted from this tab. */
const emitted = new Set<string>();

const newId = () =>
  (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  `e-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

const toWire = (e: ReelEventInput): WireEvent | null => {
  if (!e.reel_id) return null;
  const attribution = getAttribution();
  return {
    event_key: e.event_key ?? `${analyticsSessionId()}|${newId()}`,
    type: e.type,
    reel_id: e.reel_id,
    surface: e.surface,
    view_id: e.view_id ?? null,
    cycle: typeof e.cycle === "number" ? Math.max(1, Math.round(e.cycle)) : 1,
    watch_seconds:
      typeof e.watch_seconds === "number" && Number.isFinite(e.watch_seconds)
        ? Math.max(0, Math.round(e.watch_seconds * 100) / 100)
        : 0,
    duration_seconds:
      typeof e.duration_seconds === "number" && Number.isFinite(e.duration_seconds)
        ? Math.max(0, Math.round(e.duration_seconds))
        : null,
    placement: e.placement === "promoted" ? "promoted" : "organic",
    referrer_kind: attribution.referrer_kind,
    utm_source: attribution.utm_source,
    utm_medium: attribution.utm_medium,
    utm_campaign: attribution.utm_campaign,
    metadata: e.metadata ?? {},
  };
};

/** Drain the queue to the server. Never throws, never retries forever. */
export const flushReelsAnalytics = async (): Promise<void> => {
  if (privacyOptOut()) { queue = []; return; }
  if (!isBrowser || flushing || queue.length === 0) return;
  flushing = true;
  const batch = queue.slice(0, BATCH_SIZE);
  queue = queue.slice(batch.length);
  try {
    await supabase.rpc("reels_track_events", {
      _events: batch,
      _session_id: analyticsSessionId(),
      _environment: analyticsEnvironment(),
    } as never);
  } catch {
    /* best effort — drop the batch rather than loop */
  } finally {
    flushing = false;
  }
};

/** Best-effort delivery when the tab is going away. */
const unloadFlush = () => {
  if (privacyOptOut()) { queue = []; return; }
  if (!isBrowser || queue.length === 0) return;
  const batch = queue.slice(0, BATCH_SIZE);
  queue = [];
  try {
    void fetch(`${resolveBackend().url}/rest/v1/rpc/reels_track_events`, {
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

/** Start the background flush loop. Idempotent. */
export const startReelsAnalytics = (): void => {
  if (!isBrowser || started) return;
  started = true;
  getAttribution();
  timer = setInterval(() => void flushReelsAnalytics(), FLUSH_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") unloadFlush();
  });
  window.addEventListener("pagehide", unloadFlush);
};

/** Queue a single reel event. */
export const trackReel = (event: ReelEventInput): void => {
  if (!isBrowser || privacyOptOut()) return;
  try {
    startReelsAnalytics();
    const wire = toWire(event);
    if (!wire) return;
    if (queue.length >= MAX_QUEUE) return;
    queue.push(wire);
    if (queue.length >= BATCH_SIZE) void flushReelsAnalytics();
  } catch {
    /* never break playback */
  }
};

/**
 * Queue an event at most once for the given logical key. The key doubles as the
 * server-side idempotency key, so a retried request cannot double-count.
 */
export const trackReelOnce = (key: string, event: ReelEventInput): void => {
  const eventKey = `${analyticsSessionId()}|${key}`;
  if (emitted.has(eventKey)) return;
  emitted.add(eventKey);
  if (emitted.size > 2000) { const oldest = emitted.values().next().value; if (oldest) emitted.delete(oldest); }
  trackReel({ ...event, event_key: eventKey });
};

/** Deliberate share click (not a guaranteed external share). */
export const trackReelShare = (reelId: string, surface: ReelEventInput["surface"]): void => {
  trackReel({ type: REEL_EVENTS.share, reel_id: reelId, surface });
};

/** A real associated CTA (business / deal / event) was clicked. */
export const trackReelCta = (
  reelId: string,
  surface: ReelEventInput["surface"],
  target: string,
): void => {
  trackReel({ type: REEL_EVENTS.ctaClick, reel_id: reelId, surface, metadata: { target } });
};

/** Flush immediately — used when a reel loses focus or the route changes. */
export const flushReelsNow = (): void => {
  void flushReelsAnalytics();
};

/**
 * Deliberate engagement action (R6): save / unsave / like / unlike.
 * One event per real user action — optimistic UI retries do not re-emit.
 */
export const trackReelEngagement = (
  reelId: string,
  surface: ReelEventInput["surface"],
  action: "save" | "unsave" | "like" | "unlike",
): void => {
  trackReel({ type: REEL_EVENTS[action], reel_id: reelId, surface });
};
