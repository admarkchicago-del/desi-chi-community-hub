/**
 * DesiHerald Reels — R8 commercial client (Featured, Sponsored & paid placement).
 *
 * The browser never decides money, capacity or eligibility. Every value here is
 * produced by a server-authoritative RPC:
 *
 *  - `reels_promotion_offers`      → what this reel may buy right now
 *  - `reels_reserve_promotion`     → atomic slot reservation (advisory-locked)
 *  - `reels_activate_promotion`    → settlement only (not callable from here)
 *  - `admin_reels_grant_promotion` → audited, reason-stamped staff grant
 *
 * Two gates, always: editorial approval decides whether a reel is publishable,
 * and only then can a paid placement be *effective*. Money never overrides
 * moderation, and a promoted slot is always visibly labelled.
 */
import { supabase } from "@/integrations/supabase/client";

export type ReelPromotionKind = "featured_feed" | "sponsored" | "spotlight";
export type ReelPromotionStatus = "reserved" | "active" | "completed" | "cancelled" | "refunded";
export type ReelPromotionSource = "stripe" | "admin" | "complimentary" | "service_recovery" | "founding";

export interface ReelPromotionProduct {
  code: string;
  name: string;
  description: string | null;
  kind: ReelPromotionKind;
  duration_days: number;
  price_cents: number;
  currency: string;
}

export interface ReelPromotionOffers {
  reel_id: string;
  reel_status: string;
  eligible: boolean;
  market: {
    category: string | null;
    city: string | null;
    state: string | null;
    capacity: number;
    used: number;
    available: number;
    sellable: boolean;
  };
  active_promotion: { id: string; kind: ReelPromotionKind; product_code: string; status: ReelPromotionStatus; ends_at: string | null } | null;
  products: ReelPromotionProduct[];
}

export interface ReelPromotion {
  id: string;
  product_code: string | null;
  product_name: string | null;
  kind: ReelPromotionKind;
  status: ReelPromotionStatus;
  source: ReelPromotionSource;
  starts_at: string | null;
  ends_at: string | null;
  price_cents: number;
  currency: string;
  sponsor_label: string | null;
  advertiser_name: string | null;
  effective: boolean;
  created_at: string;
}

export interface AdminReelPromotionRow extends ReelPromotion {
  reel_id: string;
  reel_title: string;
  reel_status: string;
  thumbnail_path: string | null;
  creator_id: string | null;
  creator_name: string | null;
  category: string | null;
  city: string | null;
  state: string | null;
  reason: string | null;
}

export interface ReelPlacementInventoryRow {
  id: string;
  category: string | null;
  city: string | null;
  state: string | null;
  capacity: number;
  sellable: boolean;
  used: number;
  available: number;
  notes: string | null;
}

export interface ReelCommercialOverview {
  active_promotions: number;
  reserved: number;
  ending_7d: number;
  revenue_30d_cents: number;
  revenue_all_cents: number;
  complimentary_active: number;
  markets_configured: number;
  /** Paid windows currently suppressed because the reel is not publicly live. */
  suppressed: number;
}

export interface ReelPromotionReportRow {
  product_code: string;
  kind: ReelPromotionKind;
  purchases: number;
  granted: number;
  revenue_cents: number;
  active_now: number;
}

export interface ReelPromotionDelivery {
  promotion_id: string;
  reel_id: string;
  impressions: number;
  qualified_views: number;
  watch_seconds: number;
  completions: number;
  shares: number;
  cta_clicks: number;
}

const rows = <T,>(data: unknown): T[] => (Array.isArray(data) ? (data as T[]) : []);

export const PROMOTION_KIND_LABEL: Record<ReelPromotionKind, string> = {
  featured_feed: "Featured",
  sponsored: "Sponsored",
  spotlight: "Spotlight",
};

export const PROMOTION_STATUS_LABEL: Record<ReelPromotionStatus, string> = {
  reserved: "Awaiting payment",
  active: "Running",
  completed: "Finished",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const PROMOTION_SOURCE_LABEL: Record<ReelPromotionSource, string> = {
  stripe: "Paid",
  admin: "Staff placement",
  complimentary: "Complimentary",
  service_recovery: "Service recovery",
  founding: "Founding programme",
};

export const money = (cents: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format((cents || 0) / 100);

export const daysRemaining = (endsAt?: string | null): number | null =>
  endsAt ? Math.max(0, Math.ceil((new Date(endsAt).getTime() - Date.now()) / 86_400_000)) : null;

/**
 * Disclosure copy. A paid slot is always labelled — the advertiser name may
 * change the wording, never the fact that it is disclosed.
 */
export const disclosureLabel = (reel: {
  placement?: "organic" | "promoted";
  promotion_kind?: ReelPromotionKind | null;
  is_sponsored?: boolean;
  sponsor_label?: string | null;
  is_featured?: boolean;
}): string | null => {
  const sponsored = reel.is_sponsored || reel.promotion_kind === "sponsored";
  if (sponsored) return reel.sponsor_label ? `Sponsored · ${reel.sponsor_label}` : "Sponsored";
  if (reel.placement === "promoted") return "Promoted";
  if (reel.is_featured) return "Featured";
  return null;
};

/* ------------------------------ creator side ----------------------------- */

export const reelsCommercial = {
  async offers(reelId: string): Promise<ReelPromotionOffers> {
    const { data, error } = await (supabase.rpc as any)("reels_promotion_offers", { _reel_id: reelId });
    if (error) throw error;
    return data as ReelPromotionOffers;
  },

  async promotionsFor(reelId: string): Promise<ReelPromotion[]> {
    const { data, error } = await (supabase.rpc as any)("reels_reel_promotions", { _reel_id: reelId });
    if (error) throw error;
    return rows<ReelPromotion>(data);
  },

  /** Live/reserved placements across all of the signed-in creator's reels. */
  async mine(): Promise<Array<{ reel_id: string; promotion_id: string; kind: ReelPromotionKind; status: ReelPromotionStatus; ends_at: string | null; effective: boolean }>> {
    const { data, error } = await (supabase.rpc as any)("reels_my_promotions");
    if (error) throw error;
    return rows(data);
  },

  async cancel(promotionId: string, reason?: string): Promise<void> {
    const { error } = await (supabase.rpc as any)("reels_cancel_promotion", {
      _promotion_id: promotionId,
      _reason: reason?.trim() || null,
    });
    if (error) throw error;
  },
};

/* ------------------------------- staff side ------------------------------ */

export const reelsCommercialAdmin = {
  async overview(): Promise<ReelCommercialOverview> {
    const { data, error } = await (supabase.rpc as any)("admin_reels_commercial_overview");
    if (error) throw error;
    return (data ?? {}) as ReelCommercialOverview;
  },

  async promotions(status?: string | null): Promise<AdminReelPromotionRow[]> {
    const { data, error } = await (supabase.rpc as any)("admin_reels_promotions", {
      _status: status && status !== "all" ? status : null,
      _limit: 200,
    });
    if (error) throw error;
    return rows<AdminReelPromotionRow>(data);
  },

  async inventory(): Promise<ReelPlacementInventoryRow[]> {
    const { data, error } = await (supabase.rpc as any)("admin_reels_placement_inventory");
    if (error) throw error;
    return rows<ReelPlacementInventoryRow>(data);
  },

  async setInventory(input: {
    category: string | null;
    city: string | null;
    state: string | null;
    capacity: number;
    sellable: boolean;
    notes?: string | null;
  }): Promise<void> {
    const { error } = await (supabase.rpc as any)("admin_reels_set_placement_inventory", {
      _category: input.category,
      _city: input.city,
      _state: input.state,
      _capacity: input.capacity,
      _sellable: input.sellable,
      _notes: input.notes ?? null,
    });
    if (error) throw error;
  },

  /** Zero-revenue, reason-stamped placement. Consumes real inventory. */
  async grant(input: {
    reelId: string;
    productCode: string;
    source: Exclude<ReelPromotionSource, "stripe">;
    advertiser?: string | null;
    label?: string | null;
    reason: string;
  }): Promise<string> {
    const { data, error } = await (supabase.rpc as any)("admin_reels_grant_promotion", {
      _reel_id: input.reelId,
      _product_code: input.productCode,
      _source: input.source,
      _advertiser: input.advertiser?.trim() || null,
      _label: input.label?.trim() || null,
      _reason: input.reason.trim(),
    });
    if (error) throw error;
    return data as string;
  },

  async report(days = 30): Promise<ReelPromotionReportRow[]> {
    const { data, error } = await (supabase.rpc as any)("admin_reels_promotion_report", { _days: days });
    if (error) throw error;
    return rows<ReelPromotionReportRow>(data);
  },

  async delivery(promotionId: string): Promise<ReelPromotionDelivery> {
    const { data, error } = await (supabase.rpc as any)("admin_reels_promotion_delivery", { _promotion_id: promotionId });
    if (error) throw error;
    return data as ReelPromotionDelivery;
  },

  async catalogue(): Promise<ReelPromotionProduct[]> {
    const { data, error } = await supabase
      .from("reel_promotion_products" as any)
      .select("code, name, description, kind, duration_days, price_cents, currency")
      .eq("is_active", true)
      .order("sort_order");
    if (error) throw error;
    return (data ?? []) as unknown as ReelPromotionProduct[];
  },
};

/** Calm, honest failure copy for commercial actions. */
export function commercialError(e: unknown): string {
  const raw = (e as { message?: string })?.message ?? "";
  if (/sold out/i.test(raw)) return "This market is sold out right now. No position is available to sell.";
  if (/not selling promotions/i.test(raw)) return "This market is not selling placements at the moment.";
  if (/already has a promotion running/i.test(raw)) return "This reel already has a placement running.";
  if (/Only a published reel can be promoted/i.test(raw)) return "Only a published reel can be promoted.";
  if (/reason is required/i.test(raw)) return "A reason is required for a granted placement.";
  if (/Paid placements must go through checkout/i.test(raw)) return "Paid placements must go through checkout, not a grant.";
  if (/permission/i.test(raw)) return "You don't have permission to change reel placement.";
  if (raw) return raw;
  return "Something went wrong. Please try again.";
}
