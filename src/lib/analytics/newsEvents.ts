/**
 * Canonical DesiHerald News event taxonomy (Phase N6).
 *
 * This file is the single source of truth for *what* the News product
 * measures. The database mirrors it as the `news_event_type` enum — adding a
 * value here without a migration means the server silently drops the event.
 *
 * Rules
 *  - `snake_case`, prefixed `news_` so News signals never collide with the
 *    Directory / Marketplace / Deals ledgers.
 *  - One event per *reader intent*, never one per component.
 *  - Never log PII. No names, emails, comments or free-text other than the
 *    reader's own search string, which is normalised and length-capped
 *    server-side.
 */

export const NEWS_EVENTS = {
  /** Story card rendered and actually seen in a list/rail. */
  impression: "news_impression",
  /** Article detail page opened. */
  articleView: "news_article_view",
  /** Reader stayed and scrolled far enough to count as a real read. */
  readEngaged: "news_read_engaged",
  /** Reader reached the end of the story body. */
  readComplete: "news_read_complete",
  /** Click on a related story from an article page. */
  relatedClick: "news_related_click",
  /** Share / copy-link action on an article. */
  shareClick: "news_share_click",
  /** A News search or filtered discovery query was executed. */
  search: "news_search",
  /** Click on a result inside a search / topic / place result set. */
  searchResultClick: "news_search_result_click",
  /** Section landing page viewed. */
  categoryView: "news_category_view",
  /** Topic landing page viewed. */
  topicView: "news_topic_view",
  /** Location landing page viewed. */
  locationView: "news_location_view",
  /** Click from a story into Directory / Events / Marketplace / DesiHeraldTV. */
  crossModuleClick: "news_cross_module_click",
} as const;

export type NewsEventType = (typeof NEWS_EVENTS)[keyof typeof NEWS_EVENTS];

/** Events the server rejects without a published `article_id`. */
export const NEWS_ARTICLE_SCOPED: ReadonlySet<NewsEventType> = new Set([
  NEWS_EVENTS.impression,
  NEWS_EVENTS.articleView,
  NEWS_EVENTS.readEngaged,
  NEWS_EVENTS.readComplete,
  NEWS_EVENTS.relatedClick,
  NEWS_EVENTS.shareClick,
  NEWS_EVENTS.searchResultClick,
  NEWS_EVENTS.crossModuleClick,
]);

/**
 * Editorial surfaces. Traffic tagged with one of these is discarded at
 * ingestion so staff previews never inflate audience numbers.
 */
export const NEWS_EDITORIAL_SURFACES = [
  "admin_preview",
  "admin_news",
  "dashboard_news",
  "contributor_preview",
] as const;

/** Where the interaction happened. Short and stable for grouping. */
export type NewsSurface =
  | "home_news_rail"
  | "news_hub_lead"
  | "news_hub_grid"
  | "news_hub_rail"
  | "news_category"
  | "news_search"
  | "news_topic"
  | "news_place"
  | "article_detail"
  | "article_related"
  | "global_search"
  | (typeof NEWS_EDITORIAL_SURFACES)[number];

/** The wire shape sent to `log_news_events`. */
export interface NewsEventInput {
  type: NewsEventType;
  article_id?: string | null;
  category?: string | null;
  state?: string | null;
  surface?: NewsSurface | string | null;
  /** Reader's raw search string. Normalised and capped server-side. */
  query?: string | null;
  /** Stable signature of the applied filters, used for search dedupe. */
  filter_key?: string | null;
  result_count?: number | null;
  position?: number | null;
  /** e.g. "topic" | "category" | "place" | "directory" | "event". */
  target_kind?: string | null;
  /** Slug/id of the non-article target. Never free text. */
  target_id?: string | null;
  metadata?: Record<string, unknown>;
}
