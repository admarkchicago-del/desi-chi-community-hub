/**
 * Deals engagement layer (D3).
 *
 * Every write goes through a SECURITY DEFINER RPC so eligibility, ownership,
 * idempotency and audit logging are enforced on the server. The browser never
 * decides whether a deal can be saved, claimed, redeemed or voided.
 */

import { supabase } from "@/integrations/supabase/client";
import { dealsErrorMessage } from "./api";

const rpc = async <T>(fn: string, args: Record<string, unknown> = {}): Promise<T> => {
  const client = supabase as unknown as {rpc: (name: string, args: Record<string, unknown>) => import("@/lib/rpcCall").RpcCall};
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(dealsErrorMessage(error));
  return data as T;
};

/* ------------------------------------------------------------------ saves */

export type SavedDeal = {
  deal_id: string;
  saved_at: string;
  slug: string;
  title: string;
  image: string | null;
  discount_label: string | null;
  ends_at: string | null;
  status: string;
  business_name: string | null;
  business_slug: string | null;
  city: string | null;
  state: string | null;
};

/** Toggle a save. Returns the new saved state. */
export const toggleDealSave = async (dealId: string) => {
  const saved = await rpc<boolean>("deals_toggle_save", { _deal_id: dealId });
  window.dispatchEvent(new CustomEvent("account-saves-changed", {detail: {module: "deals", id: dealId}}));
  return saved;
};

export const listMySavedDeals = async (): Promise<SavedDeal[]> =>
  (await rpc<SavedDeal[]>("deals_my_saves")) || [];

/* ----------------------------------------------------------------- claims */

export type DealClaim = {
  id: string;
  deal_id: string;
  user_id: string;
  business_id: string | null;
  claim_code: string;
  status: string;
  expires_at: string | null;
  voucher_id: string | null;
  created_at: string;
};

/** Claim a deal. Idempotent — an existing claim is returned unchanged. */
export const claimDeal = (dealId: string) =>
  rpc<DealClaim>("deals_claim", { _deal_id: dealId });

/* --------------------------------------------------------------- vouchers */

export type VoucherLookup = {
  voucher_id: string;
  code: string;
  status: string;
  issued_at: string;
  expires_at: string | null;
  redeemed_at: string | null;
  deal_id: string;
  deal_title: string;
  deal_slug: string;
  business_id: string | null;
  business_name: string | null;
};

/** Merchant-side code lookup. Returns null when the code isn't theirs. */
export const lookupVoucher = async (code: string): Promise<VoucherLookup | null> => {
  const rows = await rpc<VoucherLookup[]>("deals_lookup_voucher", { _code: code });
  return rows?.[0] ?? null;
};

export const voidVoucher = (voucherId: string, reason?: string) =>
  rpc("deals_void_voucher", { _voucher_id: voucherId, _reason: reason ?? null });

/* ------------------------------------------------------------ performance */

export type DealPerformanceRow = {
  deal_id: string;
  title: string;
  slug: string;
  status: string;
  business_id: string | null;
  impressions: number;
  detail_views: number;
  website_clicks: number;
  phone_clicks: number;
  directions_clicks: number;
  promo_copies: number;
  saves: number;
  claims: number;
  vouchers_issued: number;
  redemptions: number;
};

export const ownerDealPerformance = async (
  businessId?: string | null,
  days = 30,
): Promise<DealPerformanceRow[]> =>
  (await rpc<DealPerformanceRow[]>("deals_owner_performance", {
    _business_id: businessId ?? null,
    _days: days,
  })) || [];

export type AdminDealsPerformance = {
  since: string;
  active_deals: number;
  claims: number;
  saves_total: number;
  vouchers_issued: number;
  redemptions: number;
  redemption_rate: number | null;
  funnel: Record<string, number>;
  top_categories: { category: string; impressions: number; detail_views: number }[];
  top_businesses: { business: string; business_id: string; detail_views: number; impressions: number }[];
  top_deals: { deal_id: string; title: string; slug: string; detail_views: number; vouchers: number; redemptions: number }[];
};

export const adminDealsPerformance = (days = 30) =>
  rpc<AdminDealsPerformance>("admin_deals_performance", { _days: days });
