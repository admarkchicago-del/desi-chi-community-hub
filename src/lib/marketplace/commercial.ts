import { supabase } from "@/integrations/supabase/client";

/**
 * Marketplace M9 — commercial authority (client side).
 *
 * Everything here is a thin, typed shell over server-authoritative RPCs.
 * The browser never proposes a price, a duration, a slot count or an
 * eligibility decision — it only renders what the server already decided:
 *
 *  - `marketplace_promotion_offers`  → what this listing may buy, right now
 *  - `marketplace_reserve_promotion` → atomic slot reservation (via checkout)
 *  - `marketplace_activate_promotion`→ webhook only, never callable here
 *
 * Moderation always outranks money: a promotion is *effective* only while the
 * listing is publicly live, which is why `effective` is computed server-side
 * and never inferred in the UI.
 */

export type PromotionKind = "featured_placement" | "spotlight" | "bump";
export type PromotionStatus = "reserved" | "active" | "completed" | "cancelled" | "refunded";
export type PromotionSource = "stripe" | "admin" | "complimentary" | "service_recovery" | "founding";

export type PromotionProduct = {
  code: string;
  name: string;
  description: string | null;
  kind: PromotionKind;
  duration_days: number;
  price_cents: number;
  currency: string;
};

export type PromotionMarket = {
  category_id: string | null;
  city: string | null;
  state: string | null;
  capacity: number;
  used: number;
  available: number;
  sellable: boolean;
};

export type PromotionOffers = {
  listing_id: string;
  eligible: boolean;
  listing_status: string;
  market: PromotionMarket;
  active_promotion: { id: string; kind: PromotionKind; product_code: string; ends_at: string } | null;
  products: PromotionProduct[];
};

export type ListingPromotion = {
  id: string;
  product_code: string;
  kind: PromotionKind;
  status: PromotionStatus;
  source: PromotionSource;
  starts_at: string | null;
  ends_at: string | null;
  price_cents: number;
  effective: boolean;
};

export const PROMOTION_KIND_LABELS: Record<PromotionKind, string> = {
  featured_placement: "Featured",
  spotlight: "Spotlight",
  bump: "Bump",
};

export const PROMOTION_STATUS_LABELS: Record<PromotionStatus, string> = {
  reserved: "Awaiting payment",
  active: "Running",
  completed: "Finished",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export function formatMoney(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 })
    .format((cents || 0) / 100);
}

export function daysRemaining(endsAt?: string | null): number | null {
  if (!endsAt) return null;
  return Math.max(0, Math.ceil((new Date(endsAt).getTime() - Date.now()) / 86400000));
}

/* ----------------------------- Seller side ------------------------------ */

export async function fetchPromotionOffers(listingId: string): Promise<PromotionOffers> {
  const { data, error } = await (supabase.rpc as any)("marketplace_promotion_offers", {
    _listing_id: listingId,
  });
  if (error) throw new Error(error.message);
  return data as PromotionOffers;
}

export async function fetchListingPromotions(listingId: string): Promise<ListingPromotion[]> {
  const { data, error } = await (supabase.rpc as any)("marketplace_listing_promotions", {
    _listing_id: listingId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as ListingPromotion[];
}

export async function cancelPromotion(promotionId: string, reason?: string) {
  const { error } = await (supabase.rpc as any)("marketplace_cancel_promotion", {
    _promotion_id: promotionId,
    _reason: reason ?? null,
  });
  if (error) throw new Error(error.message);
}

/* ------------------------------ Admin side ------------------------------ */

export type CommercialOverview = {
  active_promotions: number;
  reserved: number;
  ending_7d: number;
  revenue_30d_cents: number;
  revenue_all_cents: number;
  complimentary_active: number;
  sold_out_markets: number;
  markets_configured: number;
};

export type AdminPromotionRow = {
  id: string;
  listing_id: string;
  listing_title: string;
  seller_id: string;
  product_code: string;
  kind: PromotionKind;
  status: PromotionStatus;
  source: PromotionSource;
  price_cents: number;
  starts_at: string | null;
  ends_at: string | null;
  city: string | null;
  state: string | null;
  category_name: string | null;
  listing_status: string;
  effective: boolean;
  created_at: string;
};

export type PlacementInventoryRow = {
  id: string;
  category_id: string | null;
  category_name: string | null;
  city: string | null;
  state: string | null;
  capacity: number;
  sellable: boolean;
  used: number;
  available: number;
  notes: string | null;
};

export type PromotionReportRow = {
  product_code: string;
  kind: PromotionKind;
  purchases: number;
  granted: number;
  revenue_cents: number;
  active_now: number;
};

export async function fetchCommercialOverview(): Promise<CommercialOverview> {
  const { data, error } = await (supabase.rpc as any)("admin_marketplace_commercial_overview");
  if (error) throw new Error(error.message);
  return (data ?? {}) as CommercialOverview;
}

export async function fetchAdminPromotions(status?: string | null): Promise<AdminPromotionRow[]> {
  const { data, error } = await (supabase.rpc as any)("admin_marketplace_promotions", {
    _status: status || null,
    _limit: 200,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminPromotionRow[];
}

export async function fetchPlacementInventory(): Promise<PlacementInventoryRow[]> {
  const { data, error } = await (supabase.rpc as any)("admin_marketplace_placement_inventory");
  if (error) throw new Error(error.message);
  return (data ?? []) as PlacementInventoryRow[];
}

export async function setPlacementInventory(input: {
  categoryId: string | null;
  city: string | null;
  state: string | null;
  capacity: number;
  sellable: boolean;
  notes?: string | null;
}) {
  const { error } = await (supabase.rpc as any)("admin_marketplace_set_placement_inventory", {
    _category_id: input.categoryId,
    _city: input.city,
    _state: input.state,
    _capacity: input.capacity,
    _sellable: input.sellable,
    _notes: input.notes ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function grantPromotion(input: {
  listingId: string;
  productCode: string;
  source: Exclude<PromotionSource, "stripe">;
  reason?: string;
}) {
  const { error } = await (supabase.rpc as any)("admin_marketplace_grant_promotion", {
    _listing_id: input.listingId,
    _product_code: input.productCode,
    _source: input.source,
    _reason: input.reason ?? null,
  });
  if (error) throw new Error(error.message);
}

export async function fetchPromotionReport(days = 30): Promise<PromotionReportRow[]> {
  const { data, error } = await (supabase.rpc as any)("admin_marketplace_promotion_report", { _days: days });
  if (error) throw new Error(error.message);
  return (data ?? []) as PromotionReportRow[];
}

export async function fetchPromotionCatalogue(): Promise<PromotionProduct[]> {
  const { data, error } = await supabase
    .from("marketplace_promotion_products" as any)
    .select("code, name, description, kind, duration_days, price_cents, currency")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as PromotionProduct[];
}
