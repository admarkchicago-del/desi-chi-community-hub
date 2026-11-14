/**
 * Creator-facing Reel performance (R5).
 *
 * Aggregate only. There is no viewer identity, no session id and no raw event
 * data in this payload — creators see how their content performed, never who
 * watched it. Zeros are shown honestly; nothing is estimated or simulated.
 */
import { useCallback, useEffect, useState } from "react";
import { BarChart3, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  LOW_VOLUME_THRESHOLD, RANGE_OPTIONS, formatRate, formatWatchTime, reelsAnalytics,
  type CreatorPerformance, type RangeKey,
} from "@/lib/reels/analytics";

const Metric = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <div className="rounded-lg border bg-card p-3">
    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
    <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
    {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
  </div>
);

const FunnelBar = ({ label, value, base }: { label: string; value: number; base: number }) => {
  const pct = base > 0 ? Math.min(100, (value / base) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums">{value}</span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export default function ReelPerformancePanel() {
  const [range, setRange] = useState<RangeKey>("30d");
  const [data, setData] = useState<CreatorPerformance | null>(null);
  const [engagement, setEngagement] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [perf, eng] = await Promise.all([
        reelsAnalytics.creator(range),
        reelsAnalytics.creatorEngagement(range).catch(() => null),
      ]);
      setData(perf);
      setEngagement(eng);
    } catch (e: any) {
      setError(e?.message ?? "We couldn’t load your performance data.");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { void load(); }, [load]);

  const t = data?.totals;
  const published = (data?.reels ?? []).filter((r) => r.status === "approved");
  const noTraffic = !!t && t.impressions === 0 && t.qualified_views === 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {RANGE_OPTIONS.map((r) => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              aria-pressed={range === r.key}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                range === r.key ? "bg-primary text-primary-foreground border-primary" : "bg-background hover:bg-muted"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-1">Refresh</span>
        </Button>
      </div>

      {error && (
        <Card><CardContent className="p-4 text-sm text-destructive">{error}</CardContent></Card>
      )}

      {loading && !data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
        </div>
      ) : t ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Metric label="Impressions" value={t.impressions.toLocaleString()} hint="Reel was the active reel and clearly visible" />
            <Metric label="Qualified views" value={t.qualified_views.toLocaleString()} hint="At least 3s of real playback" />
            <Metric label="Viewing sessions" value={t.unique_sessions.toLocaleString()} hint="Distinct viewing sessions, not people" />
            <Metric label="Total watch time" value={formatWatchTime(t.watch_seconds)} />
            <Metric label="Average watch time" value={`${t.avg_watch_seconds}s`} hint="Watch seconds ÷ qualified views" />
            <Metric
              label="Completion rate"
              value={formatRate(t.completion_rate)}
              hint={t.qualified_views < LOW_VOLUME_THRESHOLD ? "Low volume — treat as indicative only" : "Completions ÷ qualified views"}
            />
          </div>

          {noTraffic && (
            <Card>
              <CardContent className="p-6 text-center space-y-1">
                <BarChart3 className="h-8 w-8 mx-auto text-muted-foreground" />
                <p className="font-semibold">No audience data yet</p>
                <p className="text-sm text-muted-foreground">
                  {published.length === 0
                    ? "Publish a reel and performance will appear here as people watch it."
                    : "Your published reels haven’t been watched in this period yet."}
                </p>
              </CardContent>
            </Card>
          )}

          {published.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Per-reel performance</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                {published.map((r) => (
                  <div key={r.id} className="rounded-lg border p-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-sm truncate">{r.title}</p>
                      {r.qualified_views < LOW_VOLUME_THRESHOLD && r.qualified_views > 0 && (
                        <Badge variant="outline" className="text-[10px]">Low volume</Badge>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div><span className="text-muted-foreground">Impressions</span><p className="font-semibold tabular-nums">{r.impressions}</p></div>
                      <div><span className="text-muted-foreground">Qualified views</span><p className="font-semibold tabular-nums">{r.qualified_views}</p></div>
                      <div><span className="text-muted-foreground">Avg watch</span><p className="font-semibold tabular-nums">{r.avg_watch_seconds}s</p></div>
                      <div><span className="text-muted-foreground">Completion</span><p className="font-semibold tabular-nums">{formatRate(r.completion_rate)}</p></div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-4">
                      <FunnelBar label="25%" value={r.w25} base={r.qualified_views} />
                      <FunnelBar label="50%" value={r.w50} base={r.qualified_views} />
                      <FunnelBar label="75%" value={r.w75} base={r.qualified_views} />
                      <FunnelBar label="Completed" value={r.completions} base={r.qualified_views} />
                    </div>
                    {(r.replays > 0 || r.shares > 0) && (
                      <p className="text-[11px] text-muted-foreground">
                        {r.replays} replay{r.replays === 1 ? "" : "s"} · {r.shares} share click{r.shares === 1 ? "" : "s"}
                      </p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {engagement?.totals && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Engagement</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Metric label="Saves" value={Number(engagement.totals.saves ?? 0).toLocaleString()} hint="People who bookmarked your reels" />
                  <Metric label="Likes" value={Number(engagement.totals.likes ?? 0).toLocaleString()} />
                  <Metric label="Share clicks" value={Number(engagement.totals.shares ?? 0).toLocaleString()} hint="Share button taps, not confirmed shares" />
                  <Metric
                    label="Save rate"
                    value={formatRate(Number(engagement.totals.save_rate ?? 0))}
                    hint="Saves ÷ qualified views"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Deliberate actions only — separate from watch behaviour above. Saves and likes are
                  totals; DesiHerald never shows you who saved or liked a reel.
                </p>
              </CardContent>
            </Card>
          )}

          <p className="text-[11px] text-muted-foreground">
            Aggregate data only. DesiHerald never shares who watched your reels. Creator and staff
            previews are excluded from these numbers.
          </p>
        </>
      ) : null}
    </div>
  );
}
