import { resolveBackend } from "@/lib/staging/environment"; // STAGING-ONLY hunk: portable code reads import.meta.env directly
/**
 * News analytics client (Phase N6).
 *
 * Same guarantees as the Directory / Marketplace / Deals pipelines:
 *  - **Fail-safe**: analytics never breaks reading. Every path is wrapped and
 *    a failed flush drops the batch rather than retrying forever.
 *  - **No PII**: ids, taxonomy values and the reader's own search string only.
 *  - **Server-owned identity**: `user_id`, staff flags and article facts are
 *    derived inside `log_news_events`; the client cannot assert them.
 *  - **Environment separation**: preview/localhost traffic is tagged so it
 *    never pollutes production reporting.
 *  - **Bot separation**: the user agent is passed once so the server can flag
 *    crawler traffic instead of counting it as audience.
 */

import { supabase } from "@/integrations/supabase/client";
import { analyticsEnvironment, analyticsSessionId, getAttribution } from "./track";
import {
  NEWS_ARTICLE_SCOPED,
  NEWS_EDITORIAL_SURFACES,
  NEWS_EVENTS,
  type NewsEventInput,
  type NewsSurface,
} from "./newsEvents";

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

const userAgent = () => (isBrowser ? navigator.userAgent.slice(0, 400) : null);

const isEditorialSurface = (s?: string | null) =>
  !!s && (NEWS_EDITORIAL_SURFACES as readonly string[]).includes(s);

const toWire = (e: NewsEventInput): WireEvent | null => {
  if (NEWS_ARTICLE_SCOPED.has(e.type) && !e.article_id) return null;
  if (isEditorialSurface(e.surface)) return null;
  const attribution = getAttribution();
  return {
    type: e.type,
    article_id: e.article_id ?? null,
    category: e.category ?? null,
    state: e.state ?? null,
    surface: e.surface ?? null,
    query: e.query?.trim() || null,
    filter_key: e.filter_key ?? null,
    result_count: typeof e.result_count === "number" ? Math.max(0, Math.round(e.result_count)) : null,
    position: typeof e.position === "number" ? Math.max(0, Math.round(e.position)) : null,
    target_kind: e.target_kind ?? null,
    target_id: e.target_id ?? null,
    referrer_kind: attribution.referrer_kind,
    utm_source: attribution.utm_source,
    utm_medium: attribution.utm_medium,
    utm_campaign: attribution.utm_campaign,
    metadata: e.metadata ?? {},
    ts: Date.now(),
  };
};

/** Drain the queue to the server. Never throws. */
export const flushNewsAnalytics = async (): Promise<void> => {
  if (!isBrowser || flushing || queue.length === 0) return;
  flushing = true;
  const batch = queue.slice(0, BATCH_SIZE);
  queue = queue.slice(batch.length);
  try {
    await (supabase.rpc as any)("log_news_events", {
      _events: batch,
      _session_id: analyticsSessionId(),
      _environment: analyticsEnvironment(),
      _user_agent: userAgent(),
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
    void fetch(`${resolveBackend().url}/rest/v1/rpc/log_news_events`, {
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
        _user_agent: userAgent(),
      }),
    });
  } catch {
    /* ignore */
  }
};

/** Queue a single News event. */
export const trackNews = (event: NewsEventInput): void => {
  if (!isBrowser) return;
  try {
    const wire = toWire(event);
    if (!wire) return;
    if (queue.length >= MAX_QUEUE) return;
    queue.push(wire);
    if (queue.length >= BATCH_SIZE) void flushNewsAnalytics();
  } catch {
    /* never break the UI */
  }
};

/** Queue an event at most once per session for the given key. */
export const trackNewsOnce = (key: string, event: NewsEventInput): void => {
  if (seen.has(key)) return;
  seen.add(key);
  trackNews(event);
};

/* ------------------------------------------------------------ helpers --- */

/** Story exposure in a list or rail — deduped per article + surface. */
export const trackNewsImpression = (
  articleId: string,
  surface: NewsSurface | string,
  extra: Partial<NewsEventInput> = {},
): void => {
  trackNewsOnce(`imp|${articleId}|${surface}`, {
    ...extra,
    type: NEWS_EVENTS.impression,
    article_id: articleId,
    surface,
  });
};

/** Article detail view — deduped per article per session. */
export const trackNewsArticleView = (
  articleId: string,
  extra: Partial<NewsEventInput> = {},
): void => {
  trackNewsOnce(`view|${articleId}`, {
    ...extra,
    type: NEWS_EVENTS.articleView,
    article_id: articleId,
    surface: extra.surface ?? "article_detail",
  });
};

/** Reader crossed the engaged-read threshold. Once per article per session. */
export const trackNewsReadEngaged = (articleId: string, secondsOnPage: number, depth: number): void => {
  trackNewsOnce(`engaged|${articleId}`, {
    type: NEWS_EVENTS.readEngaged,
    article_id: articleId,
    surface: "article_detail",
    metadata: { seconds: Math.round(secondsOnPage), depth: Math.round(depth * 100) / 100 },
  });
};

/** Reader reached the end of the story. Once per article per session. */
export const trackNewsReadComplete = (articleId: string, secondsOnPage: number): void => {
  trackNewsOnce(`complete|${articleId}`, {
    type: NEWS_EVENTS.readComplete,
    article_id: articleId,
    surface: "article_detail",
    metadata: { seconds: Math.round(secondsOnPage) },
  });
};

/** A discovery query was executed on a News surface. */
export const trackNewsSearch = (args: {
  query?: string | null;
  resultCount: number;
  surface: NewsSurface | string;
  filterKey?: string | null;
  category?: string | null;
}): void => {
  trackNews({
    type: NEWS_EVENTS.search,
    query: args.query ?? null,
    result_count: args.resultCount,
    surface: args.surface,
    filter_key: args.filterKey ?? null,
    category: args.category ?? null,
  });
};

/** A result inside a search / topic / place result set was opened. */
export const trackNewsResultClick = (
  articleId: string,
  surface: NewsSurface | string,
  position: number,
  query?: string | null,
): void => {
  trackNews({
    type: NEWS_EVENTS.searchResultClick,
    article_id: articleId,
    surface,
    position,
    query: query ?? null,
  });
};

/** Section / topic / location landing page viewed. */
export const trackNewsTaxonomyView = (
  kind: "category" | "topic" | "place",
  slug: string,
  resultCount?: number,
): void => {
  trackNews({
    type:
      kind === "category" ? NEWS_EVENTS.categoryView
      : kind === "topic" ? NEWS_EVENTS.topicView
      : NEWS_EVENTS.locationView,
    target_kind: kind,
    target_id: slug,
    surface: kind === "category" ? "news_category" : kind === "topic" ? "news_topic" : "news_place",
    result_count: typeof resultCount === "number" ? resultCount : null,
  });
};

/** Share or copy-link on an article. */
export const trackNewsShare = (articleId: string, channel: string): void => {
  trackNews({
    type: NEWS_EVENTS.shareClick,
    article_id: articleId,
    surface: "article_detail",
    target_kind: "share",
    target_id: channel,
  });
};

/** Click on a related story from an article page. */
export const trackNewsRelatedClick = (fromArticleId: string, toArticleId: string, position: number): void => {
  trackNews({
    type: NEWS_EVENTS.relatedClick,
    article_id: fromArticleId,
    surface: "article_related",
    position,
    target_kind: "article",
    target_id: toArticleId,
  });
};

/** Click from a story into another DesiHerald module. */
export const trackNewsCrossModuleClick = (
  articleId: string,
  module: "directory" | "events" | "marketplace" | "tv" | "deals",
  targetId: string,
): void => {
  trackNews({
    type: NEWS_EVENTS.crossModuleClick,
    article_id: articleId,
    surface: "article_detail",
    target_kind: module,
    target_id: targetId,
  });
};

/** Start the background flush loop. Idempotent. */
export const startNewsAnalytics = (): void => {
  if (!isBrowser || timer) return;
  getAttribution();
  timer = setInterval(() => void flushNewsAnalytics(), FLUSH_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") unloadFlush();
  });
  window.addEventListener("pagehide", unloadFlush);
};
