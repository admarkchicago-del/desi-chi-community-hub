/**
 * News audience intelligence client (Phase N6).
 *
 * Thin, typed wrappers over the staff-only reporting RPCs. Every function is
 * authorised server-side: a non-staff caller gets an exception, never a
 * partial or silently-empty report. Contributors use `myPerformance`, which
 * is scoped to their own published stories.
 */

import { supabase } from "@/integrations/supabase/client";

export type NewsRange = "24h" | "7d" | "30d" | "90d";

export const NEWS_RANGE_OPTIONS: Array<{ value: NewsRange; label: string }> = [
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
];

const HOURS: Record<NewsRange, number> = { "24h": 24, "7d": 168, "30d": 720, "90d": 2160 };

export const rangeBounds = (range: NewsRange) => {
  const to = new Date();
  const from = new Date(to.getTime() - HOURS[range] * 3_600_000);
  return { _from: from.toISOString(), _to: to.toISOString() };
};

export interface NewsOverview {
  from: string;
  to: string;
  published_stories: number;
  impressions: number;
  article_views: number;
  unique_readers: number;
  engaged_reads: number;
  completions: number;
  searches: number;
  zero_result_searches: number;
  search_result_clicks: number;
  related_clicks: number;
  share_clicks: number;
  cross_module_clicks: number;
}

export interface NewsArticlePerformance {
  article_id: string;
  title: string;
  slug: string;
  category: string | null;
  author: string | null;
  published_at: string | null;
  impressions: number;
  article_views: number;
  unique_readers: number;
  engaged_reads: number;
  completions: number;
  related_clicks: number;
  share_clicks: number;
  cross_module_clicks: number;
  total: number;
}

export interface NewsDimensionRow {
  key: string;
  label: string;
  impressions: number;
  article_views: number;
  unique_readers: number;
  engaged_reads: number;
  completions: number;
}

export interface NewsSearchRow {
  query: string;
  executions: number;
  sessions: number;
  zero_results: number;
  avg_results: number | null;
  result_clicks: number;
  last_seen: string;
}

export interface NewsReferrerRow {
  referrer_kind: string;
  article_views: number;
  unique_readers: number;
  engaged_reads: number;
}

export interface NewsMyPerformanceRow {
  article_id: string;
  title: string;
  slug: string;
  published_at: string | null;
  impressions: number;
  article_views: number;
  unique_readers: number;
  engaged_reads: number;
  completions: number;
  share_clicks: number;
}

const call = async <T>(fn: string, args: Record<string, unknown>): Promise<T> => {
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
};

export const newsAnalytics = {
  overview: (range: NewsRange) =>
    call<NewsOverview>("news_analytics_overview", rangeBounds(range)),

  articles: (range: NewsRange, limit = 25, offset = 0) =>
    call<NewsArticlePerformance[]>("news_analytics_articles", {
      ...rangeBounds(range), _limit: limit, _offset: offset,
    }),

  dimension: (dimension: "category" | "topic" | "location" | "author", range: NewsRange, limit = 15) =>
    call<NewsDimensionRow[]>("news_analytics_dimension", {
      _dimension: dimension, ...rangeBounds(range), _limit: limit,
    }),

  search: (range: NewsRange, zeroOnly = false, limit = 25) =>
    call<NewsSearchRow[]>("news_analytics_search", {
      ...rangeBounds(range), _zero_only: zeroOnly, _limit: limit,
    }),

  referrers: (range: NewsRange) =>
    call<NewsReferrerRow[]>("news_analytics_referrers", rangeBounds(range)),

  myPerformance: (range: NewsRange, limit = 25) =>
    call<NewsMyPerformanceRow[]>("news_my_article_performance", {
      ...rangeBounds(range), _limit: limit,
    }),
};

/* ------------------------------------------------------------- derived --- */

export const rate = (numerator: number, denominator: number): number =>
  denominator > 0 ? Math.round((numerator / denominator) * 1000) / 10 : 0;

export const pct = (value: number): string => `${value.toFixed(1)}%`;

export const compactNumber = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
  : n >= 1_000 ? `${(n / 1_000).toFixed(1)}k`
  : String(n ?? 0);
