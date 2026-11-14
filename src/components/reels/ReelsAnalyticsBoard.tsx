/**
 * Staff Reels analytics board (R5).
 *
 * Operational aggregates only — consumption health, supply health, top
 * performers and traffic mix. All numbers are server-computed by
 * `admin_reels_analytics`; nothing is derived from raw client state and no
 * viewer identity is ever surfaced.
 */
import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router-dom";
import {
  LOW_VOLUME_THRESHOLD, RANGE_OPTIONS, formatRate, formatWatchTime, reelsAnalytics, type RangeKey,
} from "@/lib/reels/analytics";

const n = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0) || 0);

const Stat = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <Card>
    <CardContent className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </CardContent>
  </Card>
);

const RankTable = ({
  title, rows, labelKey, emptyText,
}: { title: string; rows: any[]; labelKey: string; emptyText: string }) => (
  <Card>
    <CardHeader className="pb-2"><CardTitle className="text-base">{title}</CardTitle></CardHeader>
    <CardContent>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r, i) => (
            <li key={`${r[labelKey] ?? i}`} className="flex items-center justify-between gap-3 text-sm">
              <span className="truncate">{r[labelKey] || "Unspecified"}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {n(r.qualified_views).toLocaleString()} views
              </span>
            </li>
          ))}
        </ul>
      )}
    </CardContent>
  </Card>
);

export default function ReelsAnalyticsBoard() {
  const [range, setRange] = useState<RangeKey>("30d");
  const [data, setData] = useState<any | null>(null);
  const [engagement, setEngagement] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [core, eng] = await Promise.all([
        reelsAnalytics.admin(range),
        reelsAnalytics.adminEngagement(range).catch(() => null),
      ]);
      setData(core);
      setEngagement(eng);
    } catch (e: any) {
      setError(e?.message ?? "We couldn’t load analytics.");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { void load(); }, [load]);

  const c = data?.consumption ?? {};
  const s = data?.supply ?? {};
  const top: any[] = data?.top_reels ?? [];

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

      {error && <Card><CardContent className="p-4 text-sm text-destructive">{error}</CardContent></Card>}

      {loading && !data ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Impressions" value={n(c.impressions).toLocaleString()} />
            <Stat label="Qualified views" value={n(c.qualified_views).toLocaleString()} hint="≥3s of playback" />
            <Stat label="Viewing sessions" value={n(c.unique_sessions).toLocaleString()} hint="Sessions, not people" />
            <Stat label="Watch time" value={formatWatchTime(n(c.watch_seconds))} />
            <Stat label="Avg watch" value={`${n(c.avg_watch_seconds)}s`} />
            <Stat
              label="Completion rate"
              value={formatRate(n(c.completion_rate))}
              hint={n(c.qualified_views) < LOW_VOLUME_THRESHOLD ? "Low volume — indicative only" : undefined}
            />
            <Stat label="Published reels" value={n(s.approved).toLocaleString()} hint={`${n(s.pending)} awaiting review`} />
            <Stat label="Active creators" value={n(s.active_creators).toLocaleString()} hint="Creators with a reel in this window" />
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4" /> Top performing reels
              </CardTitle>
            </CardHeader>
            <CardContent>
              {top.length === 0 ? (
                <p className="text-sm text-muted-foreground">No watch activity recorded in this period.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr className="text-left">
                        <th className="py-1.5 pr-3 font-medium">Reel</th>
                        <th className="py-1.5 pr-3 font-medium text-right">Views</th>
                        <th className="py-1.5 pr-3 font-medium text-right">Avg watch</th>
                        <th className="py-1.5 font-medium text-right">Completion</th>
                      </tr>
                    </thead>
                    <tbody>
                      {top.map((r) => (
                        <tr key={r.id} className="border-t">
                          <td className="py-2 pr-3">
                            <Link to={`/admin/reels/${r.id}`} className="hover:underline">{r.title}</Link>
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">{n(r.qualified_views).toLocaleString()}</td>
                          <td className="py-2 pr-3 text-right tabular-nums">{n(r.avg_watch_seconds)}s</td>
                          <td className="py-2 text-right tabular-nums">{formatRate(n(r.completion_rate))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {engagement?.totals && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Engagement (deliberate actions)</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Stat label="Saves" value={n(engagement.totals.saves).toLocaleString()} hint={`${n(engagement.totals.saving_users)} distinct users`} />
                  <Stat label="Likes" value={n(engagement.totals.likes).toLocaleString()} hint={`${n(engagement.totals.liking_users)} distinct users`} />
                  <Stat label="Share clicks" value={n(engagement.totals.shares).toLocaleString()} hint="Taps on share, not confirmed shares" />
                  <Stat
                    label="Save rate"
                    value={formatRate(n(engagement.totals.qualified_views) > 0
                      ? (100 * n(engagement.totals.saves)) / n(engagement.totals.qualified_views) : 0)}
                    hint="Saves ÷ qualified views"
                  />
                </div>
                {(engagement.reels ?? []).some((r: any) => n(r.saves) + n(r.likes) + n(r.shares) > 0) && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-xs text-muted-foreground">
                        <tr className="text-left">
                          <th className="py-1.5 pr-3 font-medium">Reel</th>
                          <th className="py-1.5 pr-3 font-medium text-right">Saves</th>
                          <th className="py-1.5 pr-3 font-medium text-right">Likes</th>
                          <th className="py-1.5 font-medium text-right">Shares</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(engagement.reels ?? []).slice(0, 10).map((r: any) => (
                          <tr key={r.id} className="border-t">
                            <td className="py-2 pr-3">
                              <Link to={`/admin/reels/${r.id}`} className="hover:underline">{r.title}</Link>
                            </td>
                            <td className="py-2 pr-3 text-right tabular-nums">{n(r.saves)}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{n(r.likes)}</td>
                            <td className="py-2 text-right tabular-nums">{n(r.shares)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="text-[11px] text-muted-foreground">
                  Engagement is reported separately from consumption. Viewer identities are never exposed.
                </p>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-3 lg:grid-cols-3">
            <RankTable title="Categories" rows={data.categories ?? []} labelKey="category" emptyText="No category activity yet." />
            <RankTable title="Locations" rows={data.locations ?? []} labelKey="location" emptyText="No location activity yet." />
            <RankTable title="Traffic sources" rows={data.sources ?? []} labelKey="surface" emptyText="No traffic recorded yet." />
          </div>

          <p className="text-[11px] text-muted-foreground">
            Creator and staff preview playback is flagged and excluded from every figure above.
          </p>
        </>
      ) : null}
    </div>
  );
}
