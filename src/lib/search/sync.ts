import { resolveBackend } from "@/lib/staging/environment"; // STAGING-ONLY hunk: portable code reads import.meta.env directly
/**
 * Background sync for buffered search analytics events.
 *
 * Responsibilities:
 *  - Drains the localStorage buffer written by `analytics.ts` in fixed-size
 *    batches and POSTs them to the `ingest-search-events` edge function.
 *  - Retries failed batches with exponential backoff, keeping the un-sent
 *    events in a dedicated "pending" queue so a hard reload doesn't lose them.
 *  - Flushes on a timer, when a new event is emitted, when the tab regains
 *    visibility, and on `pagehide` via `sendBeacon` for best-effort delivery.
 */

import { supabase } from "@/integrations/supabase/client";
import { getStoredSearchEvents, sanitizeSearchEvents, type SearchEvent } from "./analytics";
import { privacyOptOut } from "@/lib/analytics/privacy";
import {
  CURRENT_SEARCH_EVENT_SCHEMA_VERSION,
  searchEventsEnvelopeSchema,
  searchEventV1Schema,
  type SearchEventV1,
} from "./searchEventSchema";

const PENDING_KEY = "dh:search:events:pending";
const BUFFER_KEY = "dh:search:events"; // mirror of analytics.ts STORAGE_KEY
const CLIENT_ID_KEY = "dh:search:client-id";
const FUNCTION_PATH = "ingest-search-events";

const BATCH_SIZE = 50;
const FLUSH_INTERVAL_MS = 15_000;
const MAX_BACKOFF_MS = 5 * 60_000;
const MAX_RETRIES = 6;

const isBrowser = typeof window !== "undefined";

let started = false;
let inFlight = false;
let timer: ReturnType<typeof setInterval> | null = null;
let backoffMs = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

const safeGet = <T>(key: string, fallback: T): T => {
  if (!isBrowser) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const safeSet = (key: string, value: unknown) => {
  if (!isBrowser) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota / private mode */
  }
};

/** H5.1: random per-tab id in sessionStorage; never persisted across sessions. */
export const getClientId = (): string => {
  if (!isBrowser) return "ssr";
  let id: string | null = null;
  try { id = window.sessionStorage.getItem(CLIENT_ID_KEY); } catch { /* ignore */ }
  if (!id) {
    id =
      (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
      `c-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      window.sessionStorage.setItem(CLIENT_ID_KEY, id);
    } catch {
      /* ignore */
    }
  }
  return id;
};

/** Remove the legacy persistent id and strip title/query from queued events. */
export const cleanLegacySearchStorage = () => {
  if (!isBrowser) return;
  try {
    window.localStorage.removeItem(CLIENT_ID_KEY);
    if (privacyOptOut()) {
      window.localStorage.removeItem(BUFFER_KEY);
      window.localStorage.removeItem(PENDING_KEY);
      window.localStorage.removeItem("dh:search:events:attempts");
      return;
    }
    for (const key of [BUFFER_KEY, PENDING_KEY]) {
      const raw = window.localStorage.getItem(key);
      if (raw) window.localStorage.setItem(key, JSON.stringify(sanitizeSearchEvents(JSON.parse(raw))));
    }
  } catch {
    /* corrupt buffer: drop it rather than risk sending legacy text */
    try { window.localStorage.removeItem(BUFFER_KEY); window.localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
  }
};

/** Move newly-buffered events from analytics.ts into the pending queue. */
const drainBufferIntoPending = (): SearchEvent[] => {
  const buffered = getStoredSearchEvents();
  if (buffered.length === 0) return sanitizeSearchEvents(safeGet<unknown>(PENDING_KEY, []));

  const pending = sanitizeSearchEvents(safeGet<unknown>(PENDING_KEY, []));
  const merged = pending.concat(buffered);
  safeSet(PENDING_KEY, merged);
  if (isBrowser) window.localStorage.removeItem(BUFFER_KEY);
  return merged;
};

const scheduleRetry = () => {
  if (retryTimer) return;
  backoffMs = backoffMs === 0 ? 5_000 : Math.min(backoffMs * 2, MAX_BACKOFF_MS);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void flush();
  }, backoffMs);
};

const resetBackoff = () => {
  backoffMs = 0;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
};

/**
 * Convert a raw stored event into the validated wire format, dropping any
 * events that don't conform to the current schema. Bad events are logged
 * and skipped — we never want one malformed entry to wedge the whole queue.
 */
const toValidEvents = (raw: SearchEvent[]): SearchEventV1[] => {
  const out: SearchEventV1[] = [];
  for (const e of raw) {
    const parsed = searchEventV1Schema.safeParse({
      type: e.type,
      surface: e.surface,
      section: e.section,
      itemId: e.itemId,
      title: null,
      position: e.position ?? null,
      query: "",
      state: e.state ?? null,
      city: e.city ?? null,
      requestId: e.requestId ?? null,
      policyVersion: e.policyVersion ?? null,
      ts: e.ts,
    });
    if (parsed.success) out.push(parsed.data);
    else if (isBrowser) console.warn("[search-sync] dropped invalid event", parsed.error.flatten());
  }
  return out;
};

const buildEnvelope = (events: SearchEventV1[]) => ({
  schemaVersion: CURRENT_SEARCH_EVENT_SCHEMA_VERSION,
  clientId: getClientId(),
  events,
});

/** POST a single batch via the supabase client (handles auth header). */
const sendBatch = async (batch: SearchEvent[]): Promise<boolean> => {
  const valid = toValidEvents(batch);
  if (valid.length === 0) return true; // nothing valid — treat as sent so we drop it
  const envelope = buildEnvelope(valid);
  // Final guard before going over the wire — catches programmer error.
  const check = searchEventsEnvelopeSchema.safeParse(envelope);
  if (!check.success) {
    if (isBrowser) console.error("[search-sync] envelope failed validation", check.error.flatten());
    return true; // don't endlessly retry a malformed envelope we built ourselves
  }
  try {
    const { error } = await supabase.functions.invoke(FUNCTION_PATH, {
      body: check.data,
    });
    return !error;
  } catch {
    return false;
  }
};

/** Drain pending queue in batches. Returns true if everything was sent. */
export const flush = async (): Promise<boolean> => {
  if (!isBrowser || inFlight) return false;
  if (privacyOptOut()) { cleanLegacySearchStorage(); return true; }
  inFlight = true;
  try {
    let queue = drainBufferIntoPending();
    if (queue.length === 0) {
      resetBackoff();
      return true;
    }

    // Track failed attempts per batch via a single counter on the queue.
    const attemptKey = "dh:search:events:attempts";
    const attempts = safeGet<number>(attemptKey, 0);

    while (queue.length > 0) {
      const batch = queue.slice(0, BATCH_SIZE);
      const ok = await sendBatch(batch);
      if (!ok) {
        const nextAttempts = attempts + 1;
        if (nextAttempts >= MAX_RETRIES) {
          // Give up on the head batch to avoid head-of-line blocking forever.
          queue = queue.slice(batch.length);
          safeSet(PENDING_KEY, queue);
          safeSet(attemptKey, 0);
          continue;
        }
        safeSet(attemptKey, nextAttempts);
        safeSet(PENDING_KEY, queue);
        scheduleRetry();
        return false;
      }
      queue = queue.slice(batch.length);
      safeSet(PENDING_KEY, queue);
      safeSet(attemptKey, 0);
    }
    resetBackoff();
    return true;
  } finally {
    inFlight = false;
  }
};

/** Best-effort flush on tab close using sendBeacon. */
const beaconFlush = () => {
  if (!isBrowser || !("sendBeacon" in navigator) || privacyOptOut()) return;
  const queue = drainBufferIntoPending();
  if (queue.length === 0) return;

  const valid = toValidEvents(queue.slice(0, BATCH_SIZE));
  if (valid.length === 0) {
    safeSet(PENDING_KEY, queue.slice(BATCH_SIZE));
    return;
  }
  const envelope = buildEnvelope(valid);
  const check = searchEventsEnvelopeSchema.safeParse(envelope);
  if (!check.success) return;

  const url = `${resolveBackend().url}/functions/v1/${FUNCTION_PATH}`;
  const payload = JSON.stringify(check.data);
  try {
    const blob = new Blob([payload], { type: "application/json" });
    const sent = navigator.sendBeacon(url, blob);
    if (sent) {
      const remaining = queue.slice(BATCH_SIZE);
      safeSet(PENDING_KEY, remaining);
    }
  } catch {
    /* ignore */
  }
};

/** Start the background sync loop. Safe to call multiple times. */
export const startSearchEventsSync = () => {
  if (started || !isBrowser) return;
  started = true;
  cleanLegacySearchStorage();

  // Kick off an initial flush shortly after boot to catch leftovers.
  setTimeout(() => void flush(), 2_000);

  timer = setInterval(() => void flush(), FLUSH_INTERVAL_MS);

  window.addEventListener("dh:search-event", () => {
    // Lightweight: just nudge a flush; flush() debounces via inFlight.
    void flush();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void flush();
  });

  window.addEventListener("pagehide", beaconFlush);
  window.addEventListener("beforeunload", beaconFlush);
};

/** Stop the loop (mostly useful for tests). */
export const stopSearchEventsSync = () => {
  started = false;
  if (timer) clearInterval(timer);
  timer = null;
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
};
