import { supabase } from "@/integrations/supabase/client";

/**
 * DesiHerald News — N3 public read layer.
 *
 * This module is the ONLY way public reader surfaces obtain News content.
 * Every call goes through a server-side function that filters to articles
 * which completed the N1/N2 lifecycle:
 *
 *   editorial_state = 'published' AND status = 'published'
 *   AND published_at IS NOT NULL AND published_at <= now()
 *
 * Drafts, in-review, approved, future-scheduled and archived stories can never
 * be returned here — the filter lives in Postgres, not in the browser.
 */

export type NewsContentClass = "editorial" | "sponsored" | "press_release";

export type NewsCategoryDef = {
  slug: string;
  label: string;
  kicker: string | null;
  tagline: string | null;
  description: string | null;
  icon: string | null;
  sort_order: number;
  article_count: number;
};

export type NewsCard = {
  id: string;
  title: string;
  slug: string;
  subheadline: string | null;
  excerpt: string | null;
  cover_image: string | null;
  category: string | null;
  category_label: string | null;
  content_class: NewsContentClass;
  is_featured: boolean;
  is_breaking: boolean;
  author_name: string;
  published_at: string;
  updated_at: string;
  tags: string[] | null;
  total_count: number;
};

export type NewsArticleDetail = {
  id: string;
  title: string;
  slug: string;
  subheadline: string | null;
  excerpt: string | null;
  body: string | null;
  cover_image: string | null;
  category: string | null;
  category_label: string | null;
  content_class: NewsContentClass;
  is_featured: boolean;
  is_breaking: boolean;
  tags: string[] | null;
  author_name: string;
  author_bio: string | null;
  author_avatar: string | null;
  published_at: string;
  first_published_at: string | null;
  updated_at: string;
  correction_note: string | null;
  seo_title: string | null;
  seo_description: string | null;
  source: string | null;
  source_url: string | null;
  business_id: string | null;
  related_event_id: string | null;
  related_deal_id: string | null;
};

export type NewsRelated = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  cover_image: string | null;
  category: string | null;
  category_label: string | null;
  content_class: NewsContentClass;
  author_name: string;
  published_at: string;
};

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc(fn, args);
  if (error) throw new Error(error.message || "Unable to load News right now.");
  return data as T;
}

export const newsPublic = {
  categories: () => rpc<NewsCategoryDef[]>("news_public_categories"),

  cards: (opts: {
    category?: string | null;
    featured?: boolean | null;
    breaking?: boolean | null;
    search?: string | null;
    exclude?: string | null;
    limit?: number;
    offset?: number;
  } = {}) =>
    rpc<NewsCard[]>("news_public_cards", {
      _category: opts.category ?? null,
      _featured: opts.featured ?? null,
      _breaking: opts.breaking ?? null,
      _search: opts.search ?? null,
      _exclude: opts.exclude ?? null,
      _limit: opts.limit ?? 12,
      _offset: opts.offset ?? 0,
    }),

  article: (category: string | null, slug: string) =>
    rpc<NewsArticleDetail[]>("news_public_article", { _category: category, _slug: slug })
      .then((rows) => rows?.[0] ?? null),

  related: (articleId: string, limit = 4) =>
    rpc<NewsRelated[]>("news_public_related", { _article_id: articleId, _limit: limit }),

  /**
   * N5: where an outdated article URL should permanently forward to.
   * Returns null when no history row resolves to a published story.
   */
  redirect: (category: string | null, slug: string) =>
    rpc<Array<{ category: string | null; slug: string }>>("news_public_redirect", {
      _category: category,
      _slug: slug,
    })
      .then((rows) => rows?.[0] ?? null)
      .catch(() => null),
};


/** Canonical public URL for an article. */
export const newsArticlePath = (a: { category?: string | null; slug: string }) =>
  `/news/${a.category || "community"}/${a.slug}`;

export const newsCategoryPath = (slug: string) => `/news/${slug}`;

export const formatNewsDate = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : "";

export const formatNewsDateTime = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-US", {
        month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
      })
    : "";

/** True when the story was materially updated after first publication. */
export const wasUpdatedAfterPublish = (publishedAt: string, updatedAt: string) =>
  new Date(updatedAt).getTime() - new Date(publishedAt).getTime() > 60 * 60 * 1000;

export const CONTENT_CLASS_LABEL: Record<NewsContentClass, string | null> = {
  editorial: null,
  sponsored: "Sponsored",
  press_release: "Press Release",
};

export const CONTENT_CLASS_NOTE: Record<NewsContentClass, string | null> = {
  editorial: null,
  sponsored: "This content is paid for by an advertiser. It was not produced by the DesiHerald newsroom.",
  press_release: "This is a press release supplied by an outside organization. It was not reported by the DesiHerald newsroom.",
};

/** Rough reading time from the article body — derived, never fabricated. */
export const readingMinutes = (body: string | null | undefined) => {
  const words = (body || "").trim().split(/\s+/).filter(Boolean).length;
  return words ? Math.max(1, Math.round(words / 220)) : 0;
};

/* ------------------------------------------------------------------ */
/* N4 — search, taxonomy & regional discovery                          */
/* ------------------------------------------------------------------ */

export type NewsGeoScope = "local" | "state" | "regional" | "national" | "international";

export type NewsTopicRef = { slug: string; name: string };

export type NewsSearchRow = NewsCard & {
  topics: NewsTopicRef[] | null;
  geo_scope: NewsGeoScope | null;
  city_name: string | null;
  city_slug: string | null;
  state_code: string | null;
  state_name: string | null;
  place_label: string | null;
  relevance: number;
};

export type NewsSearchParams = {
  q?: string | null;
  category?: string | null;
  topic?: string | null;
  city?: string | null;
  state?: string | null;
  scope?: string | null;
  since?: string | null;
  sort?: "relevance" | "latest";
  featured?: boolean | null;
  breaking?: boolean | null;
  exclude?: string | null;
  limit?: number;
  offset?: number;
};

export type NewsTopicDef = {
  slug: string;
  name: string;
  description: string | null;
  article_count: number;
};

export type NewsLocationDef = {
  kind: "city" | "state";
  slug: string;
  name: string;
  state_code: string | null;
  article_count: number;
};

export type NewsSuggestion = {
  kind: "article" | "category" | "topic" | "location";
  label: string;
  sublabel: string | null;
  slug: string;
  category: string | null;
};

export const NEWS_SCOPE_LABEL: Record<NewsGeoScope, string> = {
  local: "Local",
  state: "Statewide",
  regional: "Regional",
  national: "National",
  international: "International",
};

export const NEWS_SINCE_OPTIONS = [
  { value: "24h", label: "Past 24 hours" },
  { value: "7d", label: "Past week" },
  { value: "30d", label: "Past month" },
  { value: "90d", label: "Past 3 months" },
  { value: "1y", label: "Past year" },
] as const;

Object.assign(newsPublic, {
  search: (p: NewsSearchParams = {}) =>
    rpc<NewsSearchRow[]>("news_public_search", {
      _q: p.q ?? null,
      _category: p.category ?? null,
      _topic: p.topic ?? null,
      _city: p.city ?? null,
      _state: p.state ?? null,
      _scope: p.scope ?? null,
      _since: p.since ?? null,
      _sort: p.sort ?? (p.q ? "relevance" : "latest"),
      _featured: p.featured ?? null,
      _breaking: p.breaking ?? null,
      _exclude: p.exclude ?? null,
      _limit: p.limit ?? 12,
      _offset: p.offset ?? 0,
    }),
  suggest: (q: string, limit = 8) =>
    rpc<NewsSuggestion[]>("news_public_suggest", { _q: q, _limit: limit }),
  topics: () => rpc<NewsTopicDef[]>("news_public_topics"),
  locations: () => rpc<NewsLocationDef[]>("news_public_locations"),
  location: (slug: string) =>
    rpc<Array<{ kind: "city" | "state"; slug: string; name: string; state_code: string | null; state_name: string | null }>>(
      "news_public_location",
      { _slug: slug },
    ).then((rows) => rows?.[0] ?? null),
});

type NewsPublicN4 = {
  search: (p?: NewsSearchParams) => Promise<NewsSearchRow[]>;
  suggest: (q: string, limit?: number) => Promise<NewsSuggestion[]>;
  topics: () => Promise<NewsTopicDef[]>;
  locations: () => Promise<NewsLocationDef[]>;
  location: (slug: string) => Promise<{
    kind: "city" | "state"; slug: string; name: string; state_code: string | null; state_name: string | null;
  } | null>;
};

export const newsDiscovery = newsPublic as typeof newsPublic & NewsPublicN4;

export const newsTopicPath = (slug: string) => `/news/topic/${slug}`;
export const newsPlacePath = (slug: string) => `/news/place/${slug}`;
export const newsSearchPath = (q: string) => `/news/search?q=${encodeURIComponent(q)}`;
