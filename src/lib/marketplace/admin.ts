import { supabase } from "@/integrations/supabase/client";
import type { StaffModerationAction } from "./status";

/**
 * Marketplace M5 — Admin, Moderation & Trust operations.
 *
 * Every mutation here is a SECURITY DEFINER RPC that re-checks Marketplace RBAC
 * server-side (`marketplace_permission`) and writes `admin_audit_log`.
 * The client never writes moderation / trust columns directly.
 */

export type MarketplaceOverview = {
  pending_listings: number;
  active_listings: number;
  spam_listings: number;
  suspended_listings: number;
  expiring_soon: number;
  flagged_listings: number;
  open_reports: number;
  reports_7d: number;
  new_listings_7d: number;
  inquiries_7d: number;
  inquiries_new: number;
  sellers_total: number;
  sellers_new_30d: number;
  verification_pending: number;
  oldest_pending_at: string | null;
};

export type ReportAction = "uphold" | "dismiss" | "cancel";

export const REPORT_REASON_LABELS: Record<string, string> = {
  spam: "Spam or misleading",
  scam: "Scam / fraud",
  prohibited: "Prohibited item",
  offensive: "Offensive content",
  duplicate: "Duplicate listing",
  wrong_category: "Wrong category",
  other: "Other",
};

export async function fetchMarketplaceOverview(): Promise<MarketplaceOverview> {
  const { data, error } = await supabase.rpc("marketplace_admin_overview" as any);
  if (error) throw new Error(error.message);
  return (data ?? {}) as MarketplaceOverview;
}

export async function resolveReport(
  reportId: string,
  action: ReportAction,
  opts?: { note?: string; listingAction?: StaffModerationAction | null },
) {
  const { error } = await supabase.rpc("marketplace_resolve_report" as any, {
    _report_id: reportId,
    _action: action,
    _note: opts?.note ?? null,
    _listing_action: opts?.listingAction ?? null,
  } as any);
  if (error) throw new Error(error.message);
}

export async function resolveListingReports(listingId: string, action: "uphold" | "dismiss", note?: string) {
  const { error } = await supabase.rpc("marketplace_resolve_listing_reports" as any, {
    _listing_id: listingId,
    _action: action,
    _note: note ?? null,
  } as any);
  if (error) throw new Error(error.message);
}

export async function resetReportCount(listingId: string) {
  const { error } = await supabase.rpc("marketplace_reset_report_count" as any, {
    _listing_id: listingId,
  } as any);
  if (error) throw new Error(error.message);
}

export async function setSellerTrust(
  userId: string,
  patch: { badge?: string | null; identityVerified?: boolean | null; businessVerified?: boolean | null; note?: string },
) {
  const { error } = await supabase.rpc("marketplace_set_seller_trust" as any, {
    _user_id: userId,
    _badge: patch.badge ?? null,
    _identity_verified: patch.identityVerified ?? null,
    _business_verified: patch.businessVerified ?? null,
    _note: patch.note ?? null,
  } as any);
  if (error) throw new Error(error.message);
}
