import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";

/**
 * M10.4 — Pilot supply readiness.
 *
 * Registrations are not supply. This board reads one server-authoritative
 * report that counts only genuine (non-seed) inventory, classifies each active
 * listing for pilot quality, and answers the two questions that decide the
 * pilot: is any category browsable, and is the Chicago metro dense enough.
 */

type Verdict = "READY" | "NEEDS SELLER CORRECTION" | "NOT SUITABLE";

type Board = {
  state: string;
  pilot_started_at: string | null;
  paid_featured_off: boolean;
  live_billing_off: boolean;
  guest_inquiries_off: boolean;
  targets: { sellers: number; per_category: number; total_active: number };
  proposed_pilot_categories: string[];
  activation: { recruited: number; activated: number; with_pending: number; with_drafts: number };
  quality: { ready: number; needs_correction: number; not_suitable: number; total_active: number };
  quality_rows: { id: string; title: string; category: string | null; city: string | null; state: string | null; verdict: Verdict; issues: string[] }[];
  categories: { slug: string; name: string; active: number; quality_active: number; sellers: number; pending: number; rejected: number; status: string }[];
  metro: { cities: { city: string; active: number; quality_active: number }[]; active: number; quality_active: number; status: string };
  outside_metro_active: number;
  moderation: { pending: number; rejected: number; stale_pending: number; oldest_pending_hours: number | null; avg_review_hours: number | null };
  inquiries: { received: number; read: number; replied: number; sellers_replied: number };
  organic_baseline: { impressions: number; views: number; inquiry_starts: number; zero_result_searches: number; total: number };
  seed_excluded: number;
};

const TONE: Record<string, string> = {
  READY: "bg-emerald-600 text-white",
  "NEAR READY": "bg-amber-500 text-white",
  THIN: "bg-amber-500 text-white",
  "NOT READY": "bg-destructive text-destructive-foreground",
  "NEEDS SELLER CORRECTION": "bg-amber-500 text-white",
  "NOT SUITABLE": "bg-destructive text-destructive-foreground",
};

function StatusPill({ status }: { status: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE[status] ?? "bg-muted"}`}>{status}</span>;
}

function TargetStat({ label, value, target, sub }: { label: string; value: number; target: number; sub?: string }) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">
        {value} <span className="text-sm font-normal text-muted-foreground">/ {target}</span>
      </p>
      <Progress value={pct} className="mt-2 h-1.5" />
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

export default function MarketplaceSupplyBoard() {
  const [data, setData] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: d, error: e } = await supabase.rpc("admin_marketplace_supply_board" as any);
      if (e) { setError(e.message); return; }
      setData(d as unknown as Board);
    })();
  }, []);

  if (error) return <p className="text-sm text-destructive">Could not load the supply board: {error}</p>;
  if (!data) return <div className="grid gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>;

  const qualityActive = data.quality.ready;
  const supplyReady =
    data.activation.recruited >= data.targets.sellers &&
    qualityActive >= data.targets.total_active &&
    data.categories.every((c) => c.status === "READY") &&
    data.metro.status === "READY";

  return (
    <div className="space-y-6">
      <Card className={supplyReady ? "border-emerald-600/40" : "border-amber-500/40"}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            Pilot supply status
            <StatusPill status={supplyReady ? "READY" : "NOT READY"} />
            <Badge variant="secondary" className="capitalize">{data.state.replace("_", " ")}</Badge>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Only genuine listings that pass the quality gate count. {data.seed_excluded} seed listing(s) are excluded, and
            paid Featured is {data.paid_featured_off ? "off" : "ON — this should be off during a pilot"}.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TargetStat label="Real sellers" value={data.activation.recruited} target={data.targets.sellers} sub={`${data.activation.activated} activated (have a live listing)`} />
          <TargetStat label="Quality active listings" value={qualityActive} target={data.targets.total_active} sub={`${data.quality.total_active} active before the quality gate`} />
          {data.categories.map((c) => (
            <TargetStat key={c.slug} label={`${c.name} listings`} value={c.quality_active} target={data.targets.per_category} sub={c.status} />
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Pilot categories</CardTitle></CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-muted-foreground">
                  <th className="py-2 pr-3">Category</th><th className="py-2 pr-3">Sellers</th>
                  <th className="py-2 pr-3">Quality</th><th className="py-2 pr-3">Pending</th>
                  <th className="py-2 pr-3">Rejected</th><th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.categories.map((c) => (
                  <tr key={c.slug} className="border-t">
                    <td className="py-2 pr-3">{c.name}</td>
                    <td className="py-2 pr-3 tabular-nums">{c.sellers}</td>
                    <td className="py-2 pr-3 tabular-nums">{c.quality_active} / {data.targets.per_category}</td>
                    <td className="py-2 pr-3 tabular-nums">{c.pending}</td>
                    <td className="py-2 pr-3 tabular-nums">{c.rejected}</td>
                    <td className="py-2"><StatusPill status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted-foreground">
              A category is only activated for the pilot when it can be browsed without feeling empty.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">Chicago metro density <StatusPill status={data.metro.status} /></CardTitle>
          </CardHeader>
          <CardContent>
            {data.metro.cities.length === 0 ? (
              <p className="text-sm text-muted-foreground">No genuine active listings in the Chicago metro yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {data.metro.cities.map((c) => (
                  <li key={c.city} className="flex items-center justify-between">
                    <span>{c.city}</span>
                    <span className="tabular-nums text-muted-foreground">{c.quality_active} quality · {c.active} active</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              {data.outside_metro_active} active listing(s) sit outside the metro and do not count towards pilot density.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Listing quality gate</CardTitle>
          <p className="text-sm text-muted-foreground">
            {data.quality.ready} ready · {data.quality.needs_correction} need seller correction · {data.quality.not_suitable} not suitable.
            Internal pilot operations only — never shown to buyers.
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {data.quality_rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No genuine active listings to review.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-muted-foreground">
                  <th className="py-2 pr-3">Listing</th><th className="py-2 pr-3">Category</th>
                  <th className="py-2 pr-3">Location</th><th className="py-2 pr-3">Verdict</th><th className="py-2">Issues</th>
                </tr>
              </thead>
              <tbody>
                {data.quality_rows.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="py-2 pr-3 font-medium">{r.title}</td>
                    <td className="py-2 pr-3">{r.category ?? "—"}</td>
                    <td className="py-2 pr-3">{r.city ? `${r.city}, ${r.state ?? ""}` : "—"}</td>
                    <td className="py-2 pr-3"><StatusPill status={r.verdict} /></td>
                    <td className="py-2 text-xs text-muted-foreground">{r.issues?.length ? r.issues.join(", ") : "none"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Moderation capacity</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>{data.moderation.pending} pending · {data.moderation.stale_pending} waiting over a day</p>
            <p>{data.moderation.rejected} rejected and awaiting correction</p>
            <p className="text-muted-foreground">
              Average review {data.moderation.avg_review_hours != null ? `${data.moderation.avg_review_hours.toFixed(1)}h` : "—"}
              {data.moderation.oldest_pending_hours != null ? ` · oldest waiting ${data.moderation.oldest_pending_hours.toFixed(1)}h` : ""}
            </p>
            <p className="text-xs text-muted-foreground">Internal target: review new pilot listings within one business day.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Inquiry readiness</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>{data.inquiries.received} received · {data.inquiries.read} read · {data.inquiries.replied} replied</p>
            <p>{data.inquiries.sellers_replied} seller(s) have replied at least once</p>
            <p className="text-xs text-muted-foreground">
              Guest inquiries are {data.guest_inquiries_off ? "off, as recommended for the pilot" : "ON — pilot policy expects them off"}.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Organic baseline</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>{data.organic_baseline.impressions} impressions · {data.organic_baseline.views} listing views</p>
            <p>{data.organic_baseline.inquiry_starts} inquiry starts · {data.organic_baseline.zero_result_searches} zero-result searches</p>
            <p className="text-xs text-muted-foreground">
              Every event now records the launch stage it happened in, so pilot results can be compared against this
              pre-paid baseline. {data.pilot_started_at ? `Pilot started ${new Date(data.pilot_started_at).toLocaleString()}.` : "Pilot has not started."}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
