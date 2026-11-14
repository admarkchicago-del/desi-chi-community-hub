import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, CheckCircle2, Users } from "lucide-react";
import MarketplaceSupplyBoard from "@/components/admin/marketplace/MarketplaceSupplyBoard";

/**
 * M10.3 — Pilot cohort & supply readiness.
 *
 * A registration is not supply. This board reads one server-authoritative
 * report that counts only sellers labelled `real` and listings that are not
 * seed inventory, so staff can see honestly how far the pilot actually is
 * from having a browsable marketplace.
 */

type Readiness = {
  state: string;
  thresholds: {
    min_sellers: number;
    min_active_per_category: number;
    min_active_total: number;
    pilot_category_slugs: string[];
    pilot_cities: string[];
  };
  cohorts: Record<string, number> | null;
  funnel: { recruited: number; started: number; submitted: number; active: number };
  listings: { active: number; pending: number; draft: number; expired: number; total: number };
  seed_listings: number;
  by_category: { slug: string; name: string; active: number; pending: number; sellers: number; ready: boolean }[];
  by_geography: { city: string; state: string; active: number; sellers: number }[];
  cohort_table: {
    seller_ref: string; display_name: string | null; type: string; city: string | null; state: string | null;
    started: number; submitted: number; active: number; pending: number; inquiry_ready: boolean; status: string;
  }[];
  moderation: {
    submitted: number; pending: number; rejected: number; renewed: number;
    oldest_pending_hours: number | null; avg_review_hours: number | null;
  };
  inquiries: { received: number; read: number; replied: number; closed: number };
};

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
}

function ReadyPill({ ok, label }: { ok: boolean; label?: string }) {
  return (
    <Badge variant={ok ? "default" : "secondary"} className="gap-1">
      {ok ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
      {label ?? (ok ? "Ready" : "Not ready")}
    </Badge>
  );
}

export default function MarketplacePilotTab() {
  const [data, setData] = useState<Readiness | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: d, error: e } = await supabase.rpc("admin_marketplace_pilot_readiness" as any);
      if (e) { setError(e.message); return; }
      setData(d as unknown as Readiness);
    })();
  }, []);

  if (error) {
    return <p className="text-sm text-destructive">Could not load pilot readiness: {error}</p>;
  }
  if (!data) {
    return <div className="grid gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>;
  }

  const t = data.thresholds;
  const sellersReady = data.funnel.active >= t.min_sellers;
  const inventoryReady = data.listings.active >= t.min_active_total;

  return (
    <div className="space-y-6">
      <MarketplaceSupplyBoard />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Real sellers recruited" value={data.funnel.recruited} sub={`threshold ${t.min_sellers}`} />
        <Stat label="Sellers publishing" value={data.funnel.active} sub="at least one active listing" />
        <Stat label="Real active listings" value={data.listings.active} sub={`threshold ${t.min_active_total}`} />
        <Stat label="Seed listings (excluded)" value={data.seed_listings} sub="never counted as supply" />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><Users className="h-4 w-4" /> Seller drop-off</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-4">
          <Stat label="Recruited" value={data.funnel.recruited} />
          <Stat label="Started a listing" value={data.funnel.started} />
          <Stat label="Submitted" value={data.funnel.submitted} />
          <Stat label="Active" value={data.funnel.active} />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Supply by category</CardTitle></CardHeader>
          <CardContent>
            {data.by_category.length === 0 ? (
              <p className="text-sm text-muted-foreground">No real listings in any category yet.</p>
            ) : (
              <ul className="space-y-2">
                {data.by_category.map((c) => (
                  <li key={c.slug} className="flex items-center justify-between text-sm">
                    <span>{c.name} <span className="text-muted-foreground">· {c.sellers} seller(s)</span></span>
                    <span className="flex items-center gap-2">
                      <span className="tabular-nums text-muted-foreground">{c.active} active / {c.pending} pending</span>
                      <ReadyPill ok={c.ready} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted-foreground">A category needs {t.min_active_per_category} active listings to give buyers a real browse experience.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Supply by geography</CardTitle></CardHeader>
          <CardContent>
            {data.by_geography.length === 0 ? (
              <p className="text-sm text-muted-foreground">No real listings mapped to a city yet.</p>
            ) : (
              <ul className="space-y-2">
                {data.by_geography.map((g) => (
                  <li key={`${g.city}-${g.state}`} className="flex items-center justify-between text-sm">
                    <span>{g.city}, {g.state}</span>
                    <span className="tabular-nums text-muted-foreground">{g.active} active · {g.sellers} seller(s)</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base">Pilot cohort</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {data.cohort_table.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sellers are labelled as real recruits yet.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-muted-foreground">
                  <th className="py-2 pr-4">Seller</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Location</th>
                  <th className="py-2 pr-4">Started</th>
                  <th className="py-2 pr-4">Submitted</th>
                  <th className="py-2 pr-4">Active</th>
                  <th className="py-2 pr-4">Inquiry ready</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.cohort_table.map((r) => (
                  <tr key={r.seller_ref} className="border-t">
                    <td className="py-2 pr-4">
                      {r.display_name || (
                        <span className="text-muted-foreground">
                          Profile not completed
                          <span className="ml-1 font-mono text-[11px]">{String(r.seller_ref).slice(0, 8)}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-4 capitalize">{r.type}</td>
                    <td className="py-2 pr-4">{r.city ? `${r.city}, ${r.state ?? ""}` : "—"}</td>
                    <td className="py-2 pr-4 tabular-nums">{r.started}</td>
                    <td className="py-2 pr-4 tabular-nums">{r.submitted}</td>
                    <td className="py-2 pr-4 tabular-nums">{r.active}</td>
                    <td className="py-2 pr-4">{r.inquiry_ready ? "Yes" : "No"}</td>
                    <td className="py-2 capitalize">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Moderation turnaround</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Stat label="Submitted" value={data.moderation.submitted} />
            <Stat label="Pending" value={data.moderation.pending} />
            <Stat label="Rejected" value={data.moderation.rejected} />
            <Stat
              label="Avg review time"
              value={data.moderation.avg_review_hours != null ? `${data.moderation.avg_review_hours.toFixed(1)}h` : "—"}
              sub={data.moderation.oldest_pending_hours != null ? `oldest pending ${data.moderation.oldest_pending_hours.toFixed(1)}h` : "nothing waiting"}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Inquiry response</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Stat label="Received" value={data.inquiries.received} />
            <Stat label="Read" value={data.inquiries.read} />
            <Stat label="Replied" value={data.inquiries.replied} />
            <Stat
              label="Reply rate"
              value={data.inquiries.received ? `${Math.round((data.inquiries.replied / data.inquiries.received) * 100)}%` : "—"}
              sub={`${data.inquiries.closed} closed`}
            />
          </CardContent>
        </Card>
      </div>

      <div className="rounded-xl border bg-muted/30 p-4 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium">Pilot supply verdict</span>
          <ReadyPill ok={sellersReady} label={sellersReady ? "Seller cohort ready" : "Seller cohort short"} />
          <ReadyPill ok={inventoryReady} label={inventoryReady ? "Inventory ready" : "Inventory short"} />
          <span className="text-muted-foreground">Launch state: {data.state}</span>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Thresholds are configurable in launch settings — they are targets for a browsable pilot, not production limits.
        </p>
      </div>
    </div>
  );
}
