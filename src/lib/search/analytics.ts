/**
 * Lightweight client-side analytics for search interactions.
 *
 * Tracks two event types:
 *  - "impression": a suggestion or result was rendered to the user
 *  - "click":      a suggestion or result was activated
 *
 * Events are buffered in-memory and mirrored to localStorage so they
 * survive page transitions. A `window.dispatchEvent` hook lets dev tools
 * (or a future backend forwarder) listen in real time.
 *
 * Impressions are de-duplicated per session so repeatedly re-rendering
 * the same dropdown does not inflate counts.
 */

import type { SectionValue } from "./grammar";
import { privacyOptOut } from "@/lib/analytics/privacy";

export type SearchSurface =
  | "header_suggest"
  | "hero_suggest"
  | "results_strip"
  | "results_tab"
  | "recent_search"
  | "home_highlights";
// Discovery adds exposure-based Home measurement without recording query text.

export type SearchEventType = "impression" | "click";

export interface SearchEvent {
  type: SearchEventType;
  surface: SearchSurface;
  section: SectionValue | "recent";
  /** Stable identifier of the item (e.g. `ev-123`, `jb-7`). */
  itemId: string;
  /** Display title — useful for debugging dashboards. */
  title?: string;
  /** Position within its surface (0-indexed). */
  position?: number;
  /** Current query string at the time of the event. */
  query: string;
  /** Active geo filters. */
  state?: string;
  city?: string;
  requestId?: string;
  policyVersion?: string;
  /** Wall-clock timestamp. */
  ts: number;
}

const STORAGE_KEY = "dh:search:events";
const MAX_STORED = 500;
const seenImpressions = new Set<string>();

const isBrowser = typeof window !== "undefined";

/** H5.1: strip legacy title/query from any stored event before reuse. */
export const sanitizeSearchEvent = (e: SearchEvent): SearchEvent => {
  const { title: _title, ...rest } = e;
  return { ...rest, query: "" };
};
export const sanitizeSearchEvents = (raw: unknown): SearchEvent[] =>
  Array.isArray(raw) ? raw.filter((e): e is SearchEvent => !!e && typeof e === "object").map(sanitizeSearchEvent) : [];

const loadStored = (): SearchEvent[] => {
  if (!isBrowser) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeSearchEvents(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
};

const persist = (events: SearchEvent[]) => {
  if (!isBrowser) return;
  try {
    const trimmed =
      events.length > MAX_STORED ? events.slice(-MAX_STORED) : events;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    /* quota / private mode — silently ignore */
  }
};

const emit = (raw: SearchEvent) => {
  // H5: never persist or forward query text or display titles.
  // H5.1: honour GPC/DNT — nothing is enqueued when the visitor opted out.
  if (privacyOptOut()) return;
  const event = sanitizeSearchEvent(raw);
  const stored = loadStored();
  stored.push(event);
  persist(stored);
  if (isBrowser) {
    window.dispatchEvent(new CustomEvent("dh:search-event", { detail: event }));
  }
  if (isBrowser && (window as Window & { __DH_SEARCH_DEBUG__?: boolean }).__DH_SEARCH_DEBUG__) console.debug("[search]", event);
};

const dedupeKey = (e: Omit<SearchEvent, "ts" | "type">) =>
  `${e.surface}|${e.section}|${e.itemId}|${e.requestId ?? e.query}`;

/** Record a single impression (deduped per session by surface+item+query). */
export const trackImpression = (e: Omit<SearchEvent, "ts" | "type">) => {
  const key = dedupeKey(e);
  if (seenImpressions.has(key)) return;
  seenImpressions.add(key);
  emit({ ...e, type: "impression", ts: Date.now() });
};

/** Record a batch of impressions (e.g. an entire suggestions dropdown). */
export const trackImpressions = (
  items: Array<Omit<SearchEvent, "ts" | "type">>,
) => items.forEach(trackImpression);

/** Record a click on a suggestion or result. */
export const trackClick = (e: Omit<SearchEvent, "ts" | "type">) => {
  emit({ ...e, type: "click", ts: Date.now() });
};

/** Read all buffered events (handy for a future dashboard). */
export const getStoredSearchEvents = (): SearchEvent[] => loadStored();

/** Wipe analytics history — exposed for user-initiated reset. */
export const clearSearchEvents = () => {
  seenImpressions.clear();
  if (isBrowser) window.localStorage.removeItem(STORAGE_KEY);
};
