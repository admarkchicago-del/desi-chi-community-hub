/**
 * Deals analytics taxonomy (D3).
 *
 * The client may only emit *observational* events. Saves, claims, vouchers and
 * redemptions are authored server-side inside the corresponding RPCs, so they
 * can never be fabricated from the browser — `log_deal_events` rejects them.
 */

export const DEAL_EVENTS = {
  search: "deals_search",
  impression: "deals_impression",
  detailView: "deals_detail_view",
  websiteClick: "deals_website_click",
  phoneClick: "deals_phone_click",
  directionsClick: "deals_directions_click",
  promoCodeCopy: "deals_promo_code_copy",
} as const;

export type DealEventType = (typeof DEAL_EVENTS)[keyof typeof DEAL_EVENTS];

/** Events that are meaningless without a deal id. */
export const DEAL_SCOPED_EVENTS: Set<DealEventType> = new Set([
  DEAL_EVENTS.impression,
  DEAL_EVENTS.detailView,
  DEAL_EVENTS.websiteClick,
  DEAL_EVENTS.phoneClick,
  DEAL_EVENTS.directionsClick,
  DEAL_EVENTS.promoCodeCopy,
]);

export type DealEventInput = {
  type: DealEventType;
  deal_id?: string | null;
  category?: string | null;
  surface?: string | null;
  city?: string | null;
  state?: string | null;
  query?: string | null;
  result_count?: number | null;
  position?: number | null;
  metadata?: Record<string, unknown>;
};
