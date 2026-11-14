/**
 * Marketplace analytics reporting layer (Phase M7).
 *
 * Every number in the seller and admin dashboards comes from these RPCs —
 * never from ad-hoc client-side counting. Owner previews and staff views are
 * excluded server-side, and inquiry counts come from the inquiry records
 * themselves rather than from UI events, so the funnel cannot be inflated.
 */

import { supabase } from "@/integrations/supabase/client";
import { analyticsEnvironment } from "@/lib/analytics/track";

const env = () => analyticsEnvironment();

export type SellerOverview = {
  impressions: number;
  listing_views: number;
  saves: number;
  inquiries: number;
  replied_inquiries: number;
  median_reply_minutes: number | null;
  prev_impressions: number;
  prev_listing_views: number;
  prev_saves: number;
  prev_inquiries: number;
  active_listings: number;
  expiring_soon: number;
  expired_listings: number;
};

export type SellerListingPerformance = {
  listing_id: string;
  title: string;
  status: string;
  expires_at: string | null;
  impressions: number;
  listing_views: number;
  saves: number;
  inquiries: number;
  view_rate: number | null;
  inquiry_rate: number | null;
  last_activity_at: string | null;
};

export type ListingInsightDay = {
  day: string;
  impressions: number;
  listing_views: number;
  saves: number;
  inquiries: number;
};

export type AdminMarketplaceOverview = {
  searches: number;
  zero_result_searches: number;
  unique_sessions: number;
  impressions: number;
  listing_views: number;
  saves: number;
  inquiries: number;
  replied_inquiries: number;
  median_reply_minutes: number | null;
  prev_searches: number;
  prev_listing_views: number;
  prev_inquiries: number;
  started_at: string | null;
};

export type CategoryPerformance = {
  category_id: string;
  category_name: string;
  impressions: number;
  listing_views: number;
  saves: number;
  inquiries: number;
  view_rate: number | null;
  inquiry_rate: number | null;
};

export type SearchTerm = {
  query: string;
  searches: number;
  zero_results: number;
  avg_results: number | null;
  sessions: number;
};

export type LocationPerformance = {
  city: string;
  state: string;
  listing_views: number;
  inquiries: number;
  sessions: number;
};

export type SellerResponsiveness = {
  seller_user_id: string;
  display_name: string;
  inquiries: number;
  replied: number;
  reply_rate: number | null;
  median_reply_minutes: number | null;
  unanswered_over_48h: number;
};

const rpc = async <T>(fn: string, args: Record<string, unknown>): Promise<T[]> => {
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) throw error;
  return (data ?? []) as T[];
};

/* ------------------------------------------------------------- seller --- */

export async function fetchSellerOverview(days = 30): Promise<SellerOverview | null> {
  const rows = await rpc<SellerOverview>("marketplace_seller_overview", {
    _days: days,
    _environment: env(),
  });
  return rows[0] ?? null;
}

export function fetchSellerListingPerformance(days = 30, limit = 50) {
  return rpc<SellerListingPerformance>("marketplace_seller_listing_performance", {
    _days: days,
    _environment: env(),
    _limit: limit,
  });
}

export function fetchListingInsights(listingId: string, days = 30) {
  return rpc<ListingInsightDay>("marketplace_listing_insights", {
    _listing_id: listingId,
    _days: days,
    _environment: env(),
  });
}

/* -------------------------------------------------------------- admin --- */

export async function fetchAdminMarketplaceOverview(days = 30): Promise<AdminMarketplaceOverview | null> {
  const rows = await rpc<AdminMarketplaceOverview>("admin_marketplace_overview", {
    _days: days,
    _environment: env(),
  });
  return rows[0] ?? null;
}

export function fetchCategoryPerformance(days = 30, limit = 25) {
  return rpc<CategoryPerformance>("admin_marketplace_category_performance", {
    _days: days,
    _environment: env(),
    _limit: limit,
  });
}

export function fetchSearchTerms(days = 30, zeroOnly = false, limit = 25) {
  return rpc<SearchTerm>("admin_marketplace_search_terms", {
    _days: days,
    _environment: env(),
    _zero_only: zeroOnly,
    _limit: limit,
  });
}

export function fetchLocationPerformance(days = 30, limit = 25) {
  return rpc<LocationPerformance>("admin_marketplace_location_performance", {
    _days: days,
    _environment: env(),
    _limit: limit,
  });
}

export function fetchSellerResponsiveness(days = 30, limit = 25) {
  return rpc<SellerResponsiveness>("admin_marketplace_seller_responsiveness", {
    _days: days,
    _limit: limit,
  });
}

/* ------------------------------------------------------------ helpers --- */

export const pctChange = (current: number, previous: number): number | null => {
  if (!previous) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
};

export const rate = (numerator: number, denominator: number): number | null =>
  denominator > 0 ? Math.round((numerator / denominator) * 1000) / 10 : null;

export const formatMinutes = (minutes: number | null): string => {
  if (minutes == null) return "—";
  if (minutes < 60) return `${Math.round(minutes)}m`;
  if (minutes < 60 * 48) return `${Math.round(minutes / 60)}h`;
  return `${Math.round(minutes / 1440)}d`;
};
