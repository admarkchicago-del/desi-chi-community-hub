/**
 * Canonical Desi Herald Directory event taxonomy (Phase D6).
 *
 * This file is the single source of truth for *what* we measure. The
 * database mirrors it as the `directory_event_type` enum — adding a value
 * here without a migration means the server silently drops the event.
 *
 * Naming rules
 *  - `snake_case`, past tense for actions (`phone_clicked`), noun_verb for
 *    passive surfaces (`business_impression`).
 *  - One event per *user intent*, never one per component.
 *  - Never log PII. Names, emails, phone numbers and free-text messages
 *    stay in `leads`; analytics only records that an intent happened.
 */

export const DIRECTORY_EVENTS = [
  // Discovery
  "directory_view",
  "search_performed",
  "category_viewed",
  "city_viewed",
  "filter_applied",

  // Listing exposure
  "business_impression",
  "business_profile_view",

  // Intent actions
  "phone_clicked",
  "website_clicked",
  "directions_clicked",
  "email_clicked",
  "social_clicked",
  "share_clicked",
  "save_clicked",

  // Conversion
  "lead_form_opened",
  "lead_submitted",
  "review_submitted",
  "claim_clicked",

  // Location & search UX (hero What + Where)
  "location_selected",
  "current_location_requested",
  "current_location_success",
  "current_location_denied",
  "location_autocomplete_selected",
  "popular_search_clicked",
  "radius_filter_applied",
] as const;

export type DirectoryEventType = (typeof DIRECTORY_EVENTS)[number];

/** Where the interaction happened. Kept short and stable for grouping. */
export type DirectorySurface =
  | "directory_hub"
  | "search_results"
  | "category_page"
  | "city_page"
  | "near_me"
  | "business_profile"
  | "map"
  | "home"
  | "related";

export type AnalyticsEnvironment = "production" | "preview" | "development";

/** Business-scoped events are dropped server-side without a business id. */
export const BUSINESS_SCOPED_EVENTS: ReadonlySet<DirectoryEventType> = new Set([
  "business_impression",
  "business_profile_view",
  "phone_clicked",
  "website_clicked",
  "directions_clicked",
  "email_clicked",
  "social_clicked",
  "share_clicked",
  "save_clicked",
  "lead_form_opened",
  "lead_submitted",
  "review_submitted",
  "claim_clicked",
]);

/** Actions that signal real commercial intent (used in every funnel report). */
export const INTENT_ACTIONS: ReadonlySet<DirectoryEventType> = new Set([
  "phone_clicked",
  "website_clicked",
  "directions_clicked",
  "email_clicked",
  "social_clicked",
]);

/** The wire shape sent to `log_directory_events`. */
export interface DirectoryEventInput {
  type: DirectoryEventType;
  business_id?: string | null;
  surface?: DirectorySurface | null;
  category?: string | null;
  city?: string | null;
  state?: string | null;
  query?: string | null;
  result_count?: number | null;
  position?: number | null;
  metadata?: Record<string, unknown>;
}
