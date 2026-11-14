/**
 * H5 discovery measurement client.
 *
 * Contract (server: `ingest-discovery-events` exact-origin gateway):
 *  - The browser sends only public canonical ids, a surface, a slot and
 *    random per-tab ids. It never sends user/owner ids, environment,
 *    sponsorship, eligibility, query text, titles or place names.
 *  - Fire-and-forget: every call is non-blocking and every failure is
 *    swallowed so navigation, saves, inquiries and applications are unaffected.
 *  - Respects Global Privacy Control / Do Not Track by sending nothing.
 */
import { supabase } from "@/integrations/supabase/client";
import type { HomeModule } from "@/lib/home/discovery";
import { privacyOptOut } from "@/lib/analytics/privacy";

export const DISCOVERY_EVENT_SCHEMA_VERSION = 1 as const;
/**
 * H5.1: only exposure/open events. Save outcomes are deferred until they are
 * emitted transactionally by each native/H3 save producer; the browser must
 * never report them.
 */
export type DiscoveryEventName = "card_impression" | "card_open";
const EVENT_NAMES = new Set<string>(["card_impression", "card_open"]);
export type DiscoverySurface = "home_rail" | "home_highlight" | "search_results";
export type QueryLenBucket = "none" | "short" | "medium" | "long";

/** Coarse, non-reversible query descriptor; the query text itself is never sent. */
export const queryBucket = (q?: string | null): { query_present: boolean; query_len_bucket: QueryLenBucket } => {
  const n = (q ?? "").trim().length;
  return { query_present: n > 0, query_len_bucket: n === 0 ? "none" : n <= 3 ? "short" : n <= 12 ? "medium" : "long" };
};
export type LocationScope = "none" | "state" | "city";

export interface DiscoveryEventInput {
  name: DiscoveryEventName;
  module: HomeModule;
  entityId: string;
  surface: DiscoverySurface;
  slot: number;
  requestId?: string | null;
  policyVersion?: string | null;
  locationScope?: LocationScope;
  /** Used only to derive query_present/query_len_bucket; never transmitted. */
  query?: string | null;
}

export interface DiscoveryEventV1 {
  schema_version: 1;
  event_key: string;
  event_name: DiscoveryEventName;
  module: HomeModule;
  entity_id: string;
  surface: DiscoverySurface;
  slot: number;
  request_id: string | null;
  ranking_policy_version: string | null;
  session_id: string;
  location_scope: LocationScope;
  query_present: boolean;
  query_len_bucket: QueryLenBucket;
  client_ts: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MODULES = new Set(["directory", "marketplace", "news", "reels", "tv", "events", "jobs", "deals"]);
const SURFACES = new Set(["home_rail", "home_highlight", "search_results"]);
const SESSION_KEY = "dh:discovery:session";
const IDLE_MS = 30 * 60_000;
const BATCH = 25;
const FLUSH_MS = 5_000;
const MAX_QUEUE = 200;

const isBrowser = typeof window !== "undefined";
const uuid = () => (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16); });

let queue: DiscoveryEventV1[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let disabled = false;
let forceEnabled = false; // tests only
const seenImpressions = new Set<string>();
/**
 * Client-only page view. Rotates once per router location change (pathname +
 * search); the location string itself is never sent. Impression dedupe is
 * scoped to the page view, and its UUID is the request_id fallback.
 */
let pageView: { key: string | null; id: string } = { key: null, id: uuid() };
export const syncPageView = (locationKey: string): string => {
  if (pageView.key !== locationKey) {
    pageView = { key: locationKey, id: uuid() };
    seenImpressions.clear();
  }
  return pageView.id;
};
export const currentPageViewId = (): string => pageView.id;
type Sender = (events: DiscoveryEventV1[]) => Promise<{ disabled?: boolean } | null>;
let sender: Sender = async (events) => {
  const { data, error } = await supabase.functions.invoke("ingest-discovery-events", { body: { events } });
  // Fail closed: blocked/disabled/unavailable batches are dropped, never retried.
  if (error) return { disabled: true };
  return data as { disabled?: boolean } | null;
};

export { privacyOptOut };

export const sessionId = (now = Date.now()): string => {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    const parsed = raw ? (JSON.parse(raw) as { id: string; at: number }) : null;
    const id = parsed && UUID.test(parsed.id) && now - parsed.at < IDLE_MS ? parsed.id : uuid();
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id, at: now }));
    return id;
  } catch {
    return uuid();
  }
};

/** Build a v1 payload, or null if the input is not a valid public event. */
export const buildEvent = (input: DiscoveryEventInput, session: string, now = Date.now()): DiscoveryEventV1 | null => {
  if (!EVENT_NAMES.has(input.name) || !MODULES.has(input.module) || !SURFACES.has(input.surface) || !UUID.test(input.entityId)) return null;
  if (!Number.isInteger(input.slot) || input.slot < 0 || input.slot > 199) return null;
  return {
    schema_version: 1,
    event_key: uuid(),
    event_name: input.name,
    module: input.module,
    entity_id: input.entityId,
    surface: input.surface,
    slot: input.slot,
    request_id: input.requestId && UUID.test(input.requestId) ? input.requestId : null,
    ranking_policy_version: input.policyVersion === "discovery-h2.1" ? input.policyVersion : null,
    session_id: session,
    location_scope: input.locationScope ?? "none",
    ...queryBucket(input.query),
    client_ts: now,
  };
};

const schedule = () => { if (!timer) timer = setTimeout(() => { timer = null; void flushDiscoveryEvents(); }, FLUSH_MS); };

export const flushDiscoveryEvents = async (): Promise<void> => {
  if (privacyOptOut()) { queue = []; return; }
  if (disabled || queue.length === 0) return;
  const batch = queue.slice(0, BATCH);
  queue = queue.slice(BATCH);
  try {
    const result = await sender(batch);
    if (result?.disabled) { disabled = true; queue = []; return; }
  } catch {
    /* analytics outage: drop the batch; product actions are unaffected */
  }
  if (queue.length) schedule();
};

export const trackDiscovery = (input: DiscoveryEventInput): void => {
  try {
    if (disabled || !isBrowser || (!forceEnabled && import.meta.env.MODE === "development") || privacyOptOut()) return;
    const requestId = input.requestId && UUID.test(input.requestId) ? input.requestId : pageView.id;
    if (input.name === "card_impression") {
      const key = `${pageView.id}|${input.surface}|${input.module}|${input.entityId}|${requestId}`;
      if (seenImpressions.has(key)) return;
      seenImpressions.add(key);
    }
    const event = buildEvent({ ...input, requestId }, sessionId());
    if (!event) return;
    if (queue.length >= MAX_QUEUE) queue.shift();
    queue.push(event);
    if (queue.length >= BATCH) void flushDiscoveryEvents(); else schedule();
  } catch {
    /* never throw into product code */
  }
};

if (isBrowser) {
  // Account change: drop queued events so nothing is attributed to the next user.
  try { supabase.auth.onAuthStateChange((event) => { if (event === "SIGNED_IN" || event === "SIGNED_OUT") { queue = []; seenImpressions.clear(); } }); } catch { /* ignore */ }
  window.addEventListener("pagehide", () => { void flushDiscoveryEvents(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") void flushDiscoveryEvents(); });
}

/** Test hooks. */
export const __test = {
  setSender: (s: Sender) => { sender = s; },
  reset: () => { queue = []; disabled = false; seenImpressions.clear(); pageView = { key: null, id: uuid() }; if (timer) clearTimeout(timer); timer = null; },
  queue: () => queue,
  isDisabled: () => disabled,
  setForceEnabled: (v: boolean) => { forceEnabled = v; },
  enqueueRaw: (e: DiscoveryEventV1) => { queue.push(e); },
};
