import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";

const RANGES = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

type CountRow = { label: string; value: number };

async function countByDay(table: string, dateCol: string, days: number, extra?: (q: any) => any) {
  const since = new Date(Date.now() - days * 86400000).toISOString();
  let q: any = supabase.from(table as any).select(`id, ${dateCol}`).gte(dateCol, since).limit(5000);
  if (extra) q = extra(q);
  const { data } = await q;
  const map = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    map.set(d, 0);
  }
  (data as any[] || []).forEach((r) => {
    const d = String(r[dateCol]).slice(0, 10);
    map.set(d, (map.get(d) || 0) + 1);
  });
  return Array.from(map.entries()).map(([day, value]) => ({ day, value }));
}

function Sparkline({ series, color = "hsl(var(--primary))" }: { series: { day: string; value: number }[]; color?: string }) {
  if (!series.length) return null;
  const max = Math.max(1, ...series.map((s) => s.value));
  const w = 100, h = 32;
  const step = w / Math.max(1, series.length - 1);
  const points = series.map((s, i) => `${i * step},${h - (s.value / max) * h}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-12">
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

export default function AdminReports() {
  const [days, setDays] = useState<number>(30);
  const [tab, setTab] = useState<"content" | "moderation" | "revenue">("content");
  const [loading, setLoading] = useState(true);
  const [series, setSeries] = useState<Record<string, { day: string; value: number }[]>>({});
  const [audit, setAudit] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [news, events, deals, jobs, listings, reels, audits] = await Promise.all([
        countByDay("news_articles", "created_at", days),
        countByDay("events", "created_at", days),
        countByDay("deals", "created_at", days),
        countByDay("jobs", "created_at", days),
        countByDay("classifieds_listings", "created_at", days),
        countByDay("reels", "created_at", days),
        supabase.from("admin_audit_log").select("action, module, actor_id, created_at")
          .gte("created_at", new Date(Date.now() - days * 86400000).toISOString()).limit(5000),
      ]);
      setSeries({ news, events, deals, jobs, listings, reels });
      setAudit(((audits.data as any[]) || []));
      setLoading(false);
    })();
  }, [days]);

  const moderationStats = useMemo(() => {
    const buckets = { approved: 0, rejected: 0, spam: 0, other: 0 };
    audit.forEach((a) => {
      if (a.action === "approved") buckets.approved++;
      else if (a.action === "rejected") buckets.rejected++;
      else if (a.action === "spam") buckets.spam++;
      else buckets.other++;
    });
    return buckets;
  }, [audit]);

  const topActors: CountRow[] = useMemo(() => {
    const m = new Map<string, number>();
    audit.forEach((a) => { if (a.actor_id) m.set(a.actor_id, (m.get(a.actor_id) || 0) + 1); });
    return Array.from(m.entries()).map(([label, value]) => ({ label: label.slice(0, 8), value }))
      .sort((a, b) => b.value - a.value).slice(0, 5);
  }, [audit]);

  const topModules: CountRow[] = useMemo(() => {
    const m = new Map<string, number>();
    audit.forEach((a) => { if (a.module) m.set(a.module, (m.get(a.module) || 0) + 1); });
    return Array.from(m.entries()).map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value).slice(0, 8);
  }, [audit]);

  const moduleCards: { key: string; label: string; color: string }[] = [
    { key: "news", label: "News", color: "hsl(217 91% 60%)" },
    { key: "events", label: "Events", color: "hsl(262 83% 58%)" },
    { key: "deals", label: "Deals", color: "hsl(346 87% 56%)" },
    { key: "jobs", label: "Jobs", color: "hsl(35 90% 55%)" },
    { key: "listings", label: "Marketplace", color: "hsl(24 90% 55%)" },
    { key: "reels", label: "Reels", color: "hsl(330 80% 60%)" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="text-sm text-muted-foreground">Cross-module operational metrics and content velocity.</p>
        </div>
        <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
          <SelectTrigger className="w-44 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>{RANGES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList>
          <TabsTrigger value="content">Content velocity</TabsTrigger>
          <TabsTrigger value="moderation">Moderation</TabsTrigger>
          <TabsTrigger value="revenue">Staff & modules</TabsTrigger>
        </TabsList>
      </Tabs>

      {loading ? (
        <Card className="p-12 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></Card>
      ) : tab === "content" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {moduleCards.map((m) => {
            const s = series[m.key] || [];
            const total = s.reduce((a, b) => a + b.value, 0);
            const prev = s.slice(0, Math.floor(s.length / 2)).reduce((a, b) => a + b.value, 0);
            const curr = s.slice(Math.floor(s.length / 2)).reduce((a, b) => a + b.value, 0);
            const delta = prev === 0 ? (curr > 0 ? 100 : 0) : Math.round(((curr - prev) / prev) * 100);
            return (
              <Card key={m.key} className="p-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">{m.label}</div>
                  <span className={`text-xs font-semibold ${delta >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {delta >= 0 ? "+" : ""}{delta}%
                  </span>
                </div>
                <div className="mt-1 text-2xl font-semibold">{total}</div>
                <div className="text-[11px] text-muted-foreground">created in window</div>
                <div className="mt-2"><Sparkline series={s} color={m.color} /></div>
              </Card>
            );
          })}
        </div>
      ) : tab === "moderation" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-5">
            <div className="text-sm font-semibold mb-3">Moderation outcomes</div>
            <div className="space-y-2">
              {[
                { k: "approved", label: "Approved", v: moderationStats.approved, color: "bg-emerald-500" },
                { k: "rejected", label: "Rejected", v: moderationStats.rejected, color: "bg-rose-500" },
                { k: "spam", label: "Marked spam", v: moderationStats.spam, color: "bg-amber-500" },
                { k: "other", label: "Other actions", v: moderationStats.other, color: "bg-slate-400" },
              ].map((row) => {
                const total = Math.max(1, moderationStats.approved + moderationStats.rejected + moderationStats.spam + moderationStats.other);
                return (
                  <div key={row.k}>
                    <div className="flex justify-between text-xs"><span>{row.label}</span><span className="font-medium">{row.v}</span></div>
                    <div className="h-2 bg-muted rounded mt-1"><div className={`h-full rounded ${row.color}`} style={{ width: `${(row.v / total) * 100}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </Card>
          <Card className="p-5">
            <div className="text-sm font-semibold mb-3">Activity by module</div>
            <div className="space-y-2">
              {topModules.length === 0 && <div className="text-xs text-muted-foreground">No activity in this window.</div>}
              {topModules.map((row) => {
                const max = topModules[0]?.value || 1;
                return (
                  <div key={row.label}>
                    <div className="flex justify-between text-xs"><span>{row.label}</span><span className="font-medium">{row.value}</span></div>
                    <div className="h-2 bg-muted rounded mt-1"><div className="h-full rounded bg-primary" style={{ width: `${(row.value / max) * 100}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      ) : (
        <Card className="p-5">
          <div className="text-sm font-semibold mb-3">Top staff by actions</div>
          {topActors.length === 0 ? (
            <div className="text-xs text-muted-foreground">No staff activity in this window.</div>
          ) : (
            <div className="space-y-2">
              {topActors.map((row) => {
                const max = topActors[0]?.value || 1;
                return (
                  <div key={row.label}>
                    <div className="flex justify-between text-xs"><code>{row.label}</code><span className="font-medium">{row.value}</span></div>
                    <div className="h-2 bg-muted rounded mt-1"><div className="h-full rounded bg-primary" style={{ width: `${(row.value / max) * 100}%` }} /></div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
