/**
 * Reporting hooks for directory analytics (Phase D6).
 *
 * Every read goes through a security-definer RPC that enforces ownership
 * (owners see only their own listings) or staff role. The client passes the
 * current environment so preview testing reports on preview data only.
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { analyticsEnvironment } from "@/lib/analytics/track";

export const RANGE_OPTIONS = [
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
  { value: 90, label: "Last 90 days" },
] as const;

export interface OwnerMetrics {
  impressions: number;
  profile_views: number;
  phone_clicks: number;
  website_clicks: number;
  directions_clicks: number;
  other_actions: number;
  lead_forms_opened: number;
  leads: number;
  reviews: number;
  unique_sessions: number;
  prev_impressions: number;
  prev_profile_views: number;
  prev_actions: number;
  prev_leads: number;
  started_at: string | null;
}

export interface DailyPoint {
  day: string;
  impressions: number;
  profile_views: number;
  actions: number;
  leads: number;
}

const env = () => analyticsEnvironment();

export function useOwnerMetrics(businessId: string | null, days = 30) {
  return useQuery({
    enabled: !!businessId,
    queryKey: ["analytics", "owner", businessId, days, env()],
    staleTime: 60_000,
    queryFn: async (): Promise<OwnerMetrics | null> => {
      const { data, error } = await (supabase.rpc as any)("owner_directory_metrics", {
        _business_id: businessId,
        _days: days,
        _environment: env(),
      });
      if (error) throw error;
      return ((data as OwnerMetrics[]) ?? [])[0] ?? null;
    },
  });
}

export function useOwnerDaily(businessId: string | null, days = 30) {
  return useQuery({
    enabled: !!businessId,
    queryKey: ["analytics", "owner-daily", businessId, days, env()],
    staleTime: 60_000,
    queryFn: async (): Promise<DailyPoint[]> => {
      const { data, error } = await (supabase.rpc as any)("owner_directory_daily", {
        _business_id: businessId,
        _days: days,
        _environment: env(),
      });
      if (error) throw error;
      return (data as DailyPoint[]) ?? [];
    },
  });
}

export function useOwnerTopQueries(businessId: string | null, days = 30) {
  return useQuery({
    enabled: !!businessId,
    queryKey: ["analytics", "owner-queries", businessId, days, env()],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("owner_directory_top_queries", {
        _business_id: businessId,
        _days: days,
        _limit: 8,
        _environment: env(),
      });
      if (error) throw error;
      return (data as { query: string; impressions: number; profile_views: number }[]) ?? [];
    },
  });
}

/* ------------------------------------------------------------- admin --- */

export interface AdminOverview {
  searches: number;
  zero_result_searches: number;
  unique_sessions: number;
  impressions: number;
  profile_views: number;
  actions: number;
  leads: number;
  prev_searches: number;
  prev_profile_views: number;
  prev_actions: number;
  prev_leads: number;
  started_at: string | null;
}

export function useAdminOverview(days = 30) {
  return useQuery({
    queryKey: ["analytics", "admin-overview", days, env()],
    staleTime: 60_000,
    queryFn: async (): Promise<AdminOverview | null> => {
      const { data, error } = await (supabase.rpc as any)("admin_directory_overview", {
        _days: days,
        _environment: env(),
      });
      if (error) throw error;
      return ((data as AdminOverview[]) ?? [])[0] ?? null;
    },
  });
}

export interface TopBusinessRow {
  business_id: string;
  name: string;
  slug: string;
  category: string | null;
  city: string | null;
  state: string | null;
  verified: boolean;
  plan: string | null;
  impressions: number;
  profile_views: number;
  actions: number;
  leads: number;
  ctr: number | null;
  conversion: number | null;
}

export function useAdminTopBusinesses(days = 30, limit = 20) {
  return useQuery({
    queryKey: ["analytics", "admin-top-businesses", days, limit, env()],
    staleTime: 60_000,
    queryFn: async (): Promise<TopBusinessRow[]> => {
      const { data, error } = await (supabase.rpc as any)("admin_directory_top_businesses", {
        _days: days,
        _limit: limit,
        _environment: env(),
      });
      if (error) throw error;
      return (data as TopBusinessRow[]) ?? [];
    },
  });
}

export interface QueryRow {
  query: string;
  searches: number;
  zero_results: number;
  avg_results: number | null;
}

export function useAdminTopQueries(days = 30, zeroOnly = false, limit = 15) {
  return useQuery({
    queryKey: ["analytics", "admin-queries", days, zeroOnly, limit, env()],
    staleTime: 60_000,
    queryFn: async (): Promise<QueryRow[]> => {
      const { data, error } = await (supabase.rpc as any)("admin_directory_top_queries", {
        _days: days,
        _limit: limit,
        _zero_only: zeroOnly,
        _environment: env(),
      });
      if (error) throw error;
      return (data as QueryRow[]) ?? [];
    },
  });
}

export interface DemandRow {
  label: string;
  demand: number;
  zero_result_demand: number;
  supply: number;
}

export function useAdminDemandGaps(dimension: "category" | "city", days = 30, limit = 12) {
  return useQuery({
    queryKey: ["analytics", "admin-demand", dimension, days, limit, env()],
    staleTime: 60_000,
    queryFn: async (): Promise<DemandRow[]> => {
      const { data, error } = await (supabase.rpc as any)("admin_directory_demand_gaps", {
        _dimension: dimension,
        _days: days,
        _limit: limit,
        _environment: env(),
      });
      if (error) throw error;
      return (data as DemandRow[]) ?? [];
    },
  });
}
