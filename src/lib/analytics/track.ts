import { resolveBackend } from "@/lib/staging/environment"; // STAGING-ONLY hunk: portable code reads import.meta.env directly
/**
 * Directory analytics client (Phase D6).
 *
 * Design constraints:
 *  - **Fail-safe**: analytics must never break the product. Every path is
 *    wrapped; a failed flush drops the batch rather than retrying forever.
 *  - **No PII**: only ids, taxonomy values and the raw search string.
 *  - **Server-owned identity**: `user_id` is derived from the JWT inside
 *    `log_directory_events`; the client cannot assert who it is.
 *  - **Environment separation**: preview/localhost traffic is tagged so it
 *    never pollutes production reporting.
 */

import { supabase } from "@/integrations/supabase/client";
import {
  BUSINESS_SCOPED_EVENTS,
  type AnalyticsEnvironment,
  type DirectoryEventInput,
} from "./events";

const SESSION_KEY = "dh:analytics:session";
const ATTRIBUTION_KEY = "dh:analytics:attribution";
const BATCH_SIZE = 20;
const FLUSH_INTERVAL_MS = 5_000;
const MAX_QUEUE = 200;

const isBrowser = typeof window !== "undefined";

/* ---------------------------------------------------------------- env --- */

/** Host classification is a browser label, never trusted deployment provenance. */
export const classifyAnalyticsHost = (host: string, development = false): AnalyticsEnvironment => {
  if (development || host === "localhost" || host === "127.0.0.1") return "development";
  if (["desiheraldusa.lovable.app", "desiherald.lovable.app", "desiherald.com", "www.desiherald.com"].includes(host.toLowerCase())) return "production";
  return "preview";
};
export const analyticsEnvironment = (): AnalyticsEnvironment =>
  isBrowser ? classifyAnalyticsHost(window.location.hostname, import.meta.env.DEV) : "development";

/* ------------------------------------------------------------ session --- */

const newId = () =>
  (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  `s-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

const getSessionId = (): string => {
  if (!isBrowser) return "ssr-session-00";
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = newId();
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return `s-${Date.now()}-fallback`;
  }
};

/* -------------------------------------------------------- attribution --- */

export interface Attribution {
  referrer_kind: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
}

const classifyReferrer = (ref: string): string => {
  if (!ref) return "direct";
  try {
    const host = new URL(ref).hostname.replace(/^www\./, "");
    if (isBrowser && host === window.location.hostname.replace(/^www\./, "")) return "internal";
    if (/google|bing|duckduckgo|yahoo|ecosia|brave/.test(host)) return "search";
    if (/facebook|instagram|x\.com|twitter|linkedin|whatsapp|t\.co|youtube|reddit|tiktok/.test(host)) return "social";
    return "referral";
  } catch {
    return "referral";
  }
};

/** Captured once per tab session, on first load. */
export const getAttribution = (): Attribution => {
  const fallback: Attribution = { referrer_kind: "direct", utm_source: null, utm_medium: null, utm_campaign: null };
  if (!isBrowser) return fallback;
  try {
    const stored = window.sessionStorage.getItem(ATTRIBUTION_KEY);
    if (stored) return JSON.parse(stored) as Attribution;
    const params = new URLSearchParams(window.location.search);
    const attribution: Attribution = {
      referrer_kind: classifyReferrer(document.referrer || ""),
      utm_source: params.get("utm_source"),
      utm_medium: params.get("utm_medium"),
      utm_campaign: params.get("utm_campaign"),
    };
    window.sessionStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(attribution));
    return attribution;
  } catch {
    return fallback;
  }
};

/* -------------------------------------------------------------- queue --- */

type WireEvent = Record<string, unknown>;

let queue: WireEvent[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let flushing = false;
const seenImpressions = new Set<string>();

const toWire = (e: DirectoryEventInput): WireEvent | null => {
  if (BUSINESS_SCOPED_EVENTS.has(e.type) && !e.business_id) return null;
  const attribution = getAttribution();
  return {
    type: e.type,
    business_id: e.business_id ?? null,
    surface: e.surface ?? null,
    category: e.category ?? null,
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
export const flushAnalytics = async (): Promise<void> => {
  if (!isBrowser || flushing || queue.length === 0) return;
  flushing = true;
  const batch = queue.slice(0, BATCH_SIZE);
  queue = queue.slice(batch.length);
  try {
    await supabase.rpc("log_directory_events", {
      _events: batch,
      _session_id: getSessionId(),
      _environment: analyticsEnvironment(),
    } as never);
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
    void fetch(`${resolveBackend().url}/rest/v1/rpc/log_directory_events`, {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        apikey: resolveBackend().key,
      },
      body: JSON.stringify({
        _events: batch,
        _session_id: getSessionId(),
        _environment: analyticsEnvironment(),
      }),
    });
  } catch {
    /* ignore */
  }
};

/** Queue a single directory event. */
export const track = (event: DirectoryEventInput): void => {
  if (!isBrowser) return;
  try {
    const wire = toWire(event);
    if (!wire) return;
    if (queue.length >= MAX_QUEUE) return;
    queue.push(wire);
    if (queue.length >= BATCH_SIZE) void flushAnalytics();
  } catch {
    /* never break the UI */
  }
};

/**
 * Queue a listing impression, deduped per session so re-renders and
 * scroll-backs do not inflate exposure counts.
 */
export const trackImpression = (event: DirectoryEventInput & { business_id: string }): void => {
  const key = `${event.business_id}|${event.surface ?? ""}|${event.query ?? ""}`;
  if (seenImpressions.has(key)) return;
  seenImpressions.add(key);
  track({ ...event, type: "business_impression" });
};

/** Start the background flush loop. Idempotent. */
export const startDirectoryAnalytics = (): void => {
  if (!isBrowser || timer) return;
  getAttribution();
  timer = setInterval(() => void flushAnalytics(), FLUSH_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") unloadFlush();
  });
  window.addEventListener("pagehide", unloadFlush);
};

export const analyticsSessionId = getSessionId;
