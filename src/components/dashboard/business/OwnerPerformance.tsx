import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Eye, MousePointerClick, Phone, Globe, Navigation, MessageSquare, TrendingUp, TrendingDown,
  Minus, BarChart3, Search as SearchIcon, Info,
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { RANGE_OPTIONS, useOwnerDaily, useOwnerMetrics, useOwnerTopQueries } from "@/hooks/useDirectoryAnalytics";
import type { OwnerBusiness } from "@/hooks/useOwnerBusinesses";
import { useBusinessEntitlements } from "@/hooks/useBusinessEntitlements";

const pctChange = (now: number, prev: number): number | null => {
  if (!prev) return now > 0 ? 100 : null;
  return Math.round(((now - prev) / prev) * 100);
};

const Trend = ({ change }: { change: number | null }) => {
  if (change === null) return <span className="text-xs text-muted-foreground flex items-center gap-1"><Minus className="h-3 w-3" />no prior data</span>;
  const up = change >= 0;
  return (
    <span className={`text-xs flex items-center gap-1 ${up ? "text-emerald-600" : "text-rose-600"}`}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {up ? "+" : ""}{change}% vs previous period
    </span>
  );
};

const Metric = ({
  icon: Icon, label, value, hint, change,
}: { icon: any; label: string; value: number; hint?: string; change?: number | null }) => (
  <Card>
    <CardContent className="p-4">
      <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wide">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className="text-2xl font-bold mt-1">{value.toLocaleString()}</div>
      {change !== undefined && change !== null && <Trend change={change} />}
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </CardContent>
  </Card>
);

/**
 * Owner-facing performance. Every number answers "is Desi Herald working
 * for my business?" — exposure, interest, contact intent and inquiries.
 */
export default function OwnerPerformance({ business }: { business: OwnerBusiness }) {
  const [days, setDays] = useState<number>(30);
  const { can, limit } = useBusinessEntitlements(business.id);
  // Analytics collection never depends on plan — only the reporting window and
  // the advanced breakdowns do. Free owners always keep core reporting.
  const maxRange = limit("analytics.range_days");
  const showTrends = can("analytics.trends");
  const showBreakdowns = can("analytics.breakdowns");
  const rangeOptions = RANGE_OPTIONS.filter((r) => r.value <= maxRange);
  const effectiveDays = Math.min(days, maxRange);
  const { data: metrics, isLoading, isError, error } = useOwnerMetrics(business.id, effectiveDays);
  const { data: daily = [] } = useOwnerDaily(business.id, effectiveDays);
  const { data: queries = [] } = useOwnerTopQueries(business.id, effectiveDays);

  const chartData = useMemo(
    () => daily.map((d) => ({
      day: new Date(d.day).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      Views: Number(d.profile_views),
      Impressions: Number(d.impressions),
      Actions: Number(d.actions),
    })),
    [daily],
  );

  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
      </div>
    );
  }

  if (isError) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="p-6 text-sm">
          <p className="font-medium text-destructive">We couldn't load your performance data</p>
          <p className="text-muted-foreground mt-1">{(error as Error)?.message}</p>
        </CardContent>
      </Card>
    );
  }

  const m = metrics;
  const totalEvents = m ? m.impressions + m.profile_views + m.leads : 0;
  const contactActions = m ? m.phone_clicks + m.website_clicks + m.directions_clicks + m.other_actions : 0;
  const started = m?.started_at ? new Date(m.started_at) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-semibold">Performance</h2>
          <p className="text-sm text-muted-foreground">How people found and contacted {business.name}.</p>
        </div>
        <Select value={String(effectiveDays)} onValueChange={(v) => setDays(Number(v))}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            {rangeOptions.map((r) => <SelectItem key={r.value} value={String(r.value)}>{r.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {!started && (
        <Card>
          <CardContent className="p-4 text-sm flex gap-3">
            <Info className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
            <p className="text-muted-foreground">
              Analytics has just been switched on. Numbers start collecting from today — this is
              "no data yet", not zero performance.
            </p>
          </CardContent>
        </Card>
      )}

      {started && totalEvents === 0 && (
        <Card>
          <CardContent className="p-4 text-sm flex gap-3">
            <Info className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
            <p className="text-muted-foreground">
              No activity recorded in this period. Analytics has been collecting since{" "}
              {started.toLocaleDateString()}. Completing your profile, adding photos and hours
              usually increases how often you appear in search.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric icon={Eye} label="Search appearances" value={m?.impressions ?? 0} change={showTrends ? pctChange(m?.impressions ?? 0, m?.prev_impressions ?? 0) : undefined} hint="Times your listing was seen in results" />
        <Metric icon={MousePointerClick} label="Profile views" value={m?.profile_views ?? 0} change={showTrends ? pctChange(m?.profile_views ?? 0, m?.prev_profile_views ?? 0) : undefined} />
        <Metric icon={Navigation} label="Contact actions" value={contactActions} change={showTrends ? pctChange(contactActions, m?.prev_actions ?? 0) : undefined} hint="Calls, website, directions" />
        <Metric icon={MessageSquare} label="Inquiries" value={m?.leads ?? 0} change={showTrends ? pctChange(m?.leads ?? 0, m?.prev_leads ?? 0) : undefined} />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2"><BarChart3 className="h-4 w-4" />Activity over time</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {chartData.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing to chart yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Area type="monotone" dataKey="Impressions" stroke="hsl(var(--muted-foreground))" fill="hsl(var(--muted))" />
                <Area type="monotone" dataKey="Views" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.2)" />
                <Area type="monotone" dataKey="Actions" stroke="hsl(var(--success))" fill="hsl(var(--success) / 0.2)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">How people contacted you</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {[
              { icon: Phone, label: "Phone taps", value: m?.phone_clicks ?? 0 },
              { icon: Globe, label: "Website clicks", value: m?.website_clicks ?? 0 },
              { icon: Navigation, label: "Directions", value: m?.directions_clicks ?? 0 },
              { icon: MessageSquare, label: "Inquiry forms opened", value: m?.lead_forms_opened ?? 0 },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between border rounded-lg p-2.5">
                <span className="flex items-center gap-2 text-muted-foreground"><row.icon className="h-3.5 w-3.5" />{row.label}</span>
                <span className="font-semibold">{row.value.toLocaleString()}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><SearchIcon className="h-4 w-4" />Searches that found you</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {!showBreakdowns ? (
              <p className="text-muted-foreground">
                Keyword breakdowns are available with Premium. Your core reporting above stays free — talk to the
                Desi Herald team to unlock search and channel detail.
              </p>
            ) : queries.length === 0 ? (
              <p className="text-muted-foreground">No keyword data for this period yet.</p>
            ) : (
              queries.map((q) => (
                <div key={q.query} className="flex items-center justify-between border rounded-lg p-2.5">
                  <span className="truncate">{q.query}</span>
                  <span className="text-xs text-muted-foreground shrink-0 ml-3">
                    {Number(q.impressions).toLocaleString()} shown · {Number(q.profile_views).toLocaleString()} opened
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-muted-foreground">
        Counts are de-duplicated per visitor session and exclude Desi Herald staff testing traffic.
        Search appearances only count when your listing was actually visible on screen.
        {maxRange < 365 && " Your plan reports the last " + maxRange + " days; nothing older is deleted."}
      </p>
    </div>
  );
}
