/**
 * Reels analytics read client (R5).
 *
 * Every number here comes from a server aggregate. The browser never computes
 * authoritative metrics from raw events, and raw events are never exposed:
 * creators receive aggregate-only payloads with no viewer identifiers,
 * sessions, IPs or reporter information of any kind.
 */
import { supabase } from "@/integrations/supabase/client";

export type RangeKey = "7d" | "30d" | "all";

export const RANGE_OPTIONS: Array<{ key: RangeKey; label: string; days: number }> = [
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "all", label: "All time", days: 0 },
];

export const daysFor = (key: RangeKey) => RANGE_OPTIONS.find((r) => r.key === key)?.days ?? 30;

export interface ReelMetrics {
  impressions: number;
  play_starts: number;
  qualified_views: number;
  unique_sessions: number;
  watch_seconds: number;
  completions: number;
  replays: number;
  shares: number;
  avg_watch_seconds: number;
  completion_rate: number;
  qualified_view_rate?: number;
}

export interface CreatorReelPerformance extends ReelMetrics {
  id: string;
  title: string;
  slug: string | null;
  status: string;
  category: string | null;
  published_at: string | null;
  w25: number;
  w50: number;
  w75: number;
}

export interface CreatorPerformance {
  totals: ReelMetrics;
  reels: CreatorReelPerformance[];
  days: number;
}

const num = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0) || 0);

const asMetrics = (raw: any): ReelMetrics => ({
  impressions: num(raw?.impressions),
  play_starts: num(raw?.play_starts),
  qualified_views: num(raw?.qualified_views),
  unique_sessions: num(raw?.unique_sessions),
  watch_seconds: num(raw?.watch_seconds),
  completions: num(raw?.completions),
  replays: num(raw?.replays),
  shares: num(raw?.shares),
  avg_watch_seconds: num(raw?.avg_watch_seconds),
  completion_rate: num(raw?.completion_rate),
  qualified_view_rate: num(raw?.qualified_view_rate),
});

export const reelsAnalytics = {
  /** Aggregate performance across the signed-in creator's own reels. */
  async creator(range: RangeKey): Promise<CreatorPerformance> {
    const { data, error } = await supabase.rpc("reels_creator_performance", {
      _days: daysFor(range),
    } as never);
    if (error) throw error;
    const raw = (data ?? {}) as any;
    return {
      totals: asMetrics(raw.totals),
      days: num(raw.days),
      reels: ((raw.reels as any[]) ?? []).map((r) => ({
        ...asMetrics(r),
        id: r.id,
        title: r.title,
        slug: r.slug ?? null,
        status: r.status,
        category: r.category ?? null,
        published_at: r.published_at ?? null,
        w25: num(r.w25),
        w50: num(r.w50),
        w75: num(r.w75),
      })),
    };
  },

  /** Single-reel detail. Server rejects reels the caller does not own. */
  async reel(reelId: string, range: RangeKey): Promise<ReelMetrics & { w25: number; w50: number; w75: number }> {
    const { data, error } = await supabase.rpc("reels_creator_reel_performance", {
      _reel_id: reelId,
      _days: daysFor(range),
    } as never);
    if (error) throw error;
    const raw = (data ?? {}) as any;
    return { ...asMetrics(raw), w25: num(raw.w25), w50: num(raw.w50), w75: num(raw.w75) };
  },

  /** Aggregate engagement (saves/likes/shares) for the creator's own reels. */
  async creatorEngagement(range: RangeKey): Promise<any> {
    const { data, error } = await supabase.rpc("reels_creator_engagement", {
      _days: daysFor(range),
    } as never);
    if (error) throw error;
    return data ?? {};
  },

  /** Platform-wide engagement aggregates for staff. */
  async adminEngagement(range: RangeKey): Promise<any> {
    const { data, error } = await supabase.rpc("admin_reels_engagement", {
      _days: daysFor(range),
    } as never);
    if (error) throw error;
    return data ?? {};
  },

  /** Operational aggregates for staff. Authorization enforced server-side. */
  async admin(range: RangeKey): Promise<any> {
    const { data, error } = await supabase.rpc("admin_reels_analytics", {
      _days: daysFor(range),
    } as never);
    if (error) throw error;
    return data ?? {};
  },
};

/** Human-readable watch time. Truthful about small numbers. */
export const formatWatchTime = (seconds: number): string => {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
};

export const formatRate = (pct: number) => `${Math.round(pct * 10) / 10}%`;

/** Ratios computed from a handful of views are not evidence. */
export const LOW_VOLUME_THRESHOLD = 10;
