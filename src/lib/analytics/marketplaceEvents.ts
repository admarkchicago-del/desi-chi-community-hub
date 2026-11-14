/**
 * Canonical Desi Herald Marketplace event taxonomy (Phase M7).
 *
 * Mirrors the `marketplace_event_type` enum in the database. Adding a value
 * here without a migration means the server silently drops the event.
 *
 * Rules
 *  - One event per *user intent*, never one per component.
 *  - Never log PII. Buyer names, emails, phone numbers and inquiry messages
 *    live in `marketplace_inquiries`; analytics records only that an intent
 *    happened, plus ids and taxonomy.
 *  - Listing dimensions (seller, business, category, city/state) are resolved
 *    server-side from `listing_id` — the client never asserts them.
 */

export const MARKETPLACE_EVENTS = [
  // Discovery
  "marketplace_search",
  "marketplace_category_view",
  "marketplace_subcategory_view",
  "marketplace_location_search",

  // Listing exposure
  "marketplace_search_result_impression",
  "marketplace_listing_view",

  // Intent
  "marketplace_listing_save",
  "marketplace_listing_unsave",
  "marketplace_inquiry_started",
] as const;

export type MarketplaceEventType = (typeof MARKETPLACE_EVENTS)[number];

/** Where the interaction happened. Short and stable for grouping. */
export type MarketplaceSurface =
  | "marketplace_hub"
  | "search_results"
  | "category_page"
  | "subcategory_page"
  | "listing_detail"
  | "seller_profile"
  | "saved_listings"
  | "recommendations"
  | "home";

/** Events that are meaningless without a listing — dropped server-side. */
export const LISTING_SCOPED_EVENTS: ReadonlySet<MarketplaceEventType> = new Set([
  "marketplace_search_result_impression",
  "marketplace_listing_view",
  "marketplace_listing_save",
  "marketplace_listing_unsave",
  "marketplace_inquiry_started",
]);

/** The wire shape sent to `log_marketplace_events`. */
export interface MarketplaceEventInput {
  type: MarketplaceEventType;
  listing_id?: string | null;
  category_id?: string | null;
  subcategory_id?: string | null;
  surface?: MarketplaceSurface | null;
  city?: string | null;
  state?: string | null;
  query?: string | null;
  result_count?: number | null;
  position?: number | null;
  sort?: string | null;
  /**
   * Whether the listing was shown in a paid slot. The server re-validates
   * this against live promotion state, so a false claim is downgraded to
   * 'organic' rather than trusted.
   */
  placement?: "promoted" | "organic" | null;
  metadata?: Record<string, unknown>;

}
