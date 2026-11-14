import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { money, type LaunchHealth } from "@/lib/directory/launch";

interface Signal { label: string; value: number | string; bad: boolean; why: string }

/**
 * Operational monitoring for the commercial layer: billing, Featured inventory,
 * analytics ingestion, claims and support. Problems are surfaced with the
 * reason they matter — a red number that nobody can act on is not monitoring.
 */
export default function LaunchMonitoringPanel() {
  const [h, setH] = useState<LaunchHealth | null>(null);
  const [failures, setFailures] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [health, webhooks] = await Promise.all([
      (supabase as any).rpc("admin_launch_health", { _days: 30 }),
      (supabase as any).rpc("admin_webhook_failures", { _limit: 25 }),
    ]);
    if (health.error) toast.error(health.error.message);
    setH((health.data as LaunchHealth) ?? null);
    setFailures((webhooks.data as any[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading || !h) return <Skeleton className="h-64 rounded-xl" />;

  const signals: { group: string; items: Signal[] }[] = [
    {
      group: "Billing",
      items: [
        { label: "Payment failures", value: h.billing_health.payment_failures, bad: h.billing_health.payment_failures > 0, why: "Businesses keep access during grace; they need outreach before it lapses." },
        { label: "In grace", value: h.billing_health.grace, bad: h.billing_health.grace > 0, why: "Paid access continues for now and will downgrade if payment is not recovered." },
        { label: "Webhook sync failed", value: h.billing_health.webhook_sync_failed, bad: h.billing_health.webhook_sync_failed > 0, why: "Provider state may not have reached the directory. Never delete these — investigate." },
        { label: "Reconciliation issues", value: h.billing_health.reconciliation_issues, bad: h.billing_health.reconciliation_issues > 0, why: "Local entitlements and provider state disagree." },
        { label: "Live prices missing", value: h.billing_health.live_prices_missing, bad: h.billing_health.live_prices_missing > 0, why: "Live checkout is refused for any product without a mapped live price." },
      ],
    },
    {
      group: "Featured inventory",
      items: [
        { label: "Sellable markets", value: h.featured_inventory.sellable_markets, bad: false, why: "Markets staff have opened for sale." },
        { label: "Sold out", value: h.featured_inventory.sold_out_markets, bad: false, why: "Capacity reached — the owner sees the next opening date, not a purchase button." },
        { label: "Ending in 7 days", value: h.featured_inventory.expiring_7d, bad: false, why: "Renewal conversations should happen before the campaign ends." },
        { label: "Expired but still flagged", value: h.featured_inventory.expired_still_flagged, bad: h.featured_inventory.expired_still_flagged > 0, why: "A business is showing as Featured without a paid campaign." },
        { label: "Paid without placement", value: h.featured_inventory.paid_without_placement, bad: h.featured_inventory.paid_without_placement > 0, why: "Someone paid and is not being placed. Fix immediately." },
      ],
    },
    {
      group: "Marketplace & analytics",
      items: [
        { label: "Published listings", value: h.marketplace.published, bad: false, why: "Directory supply." },
        { label: "Claimed", value: h.marketplace.claimed, bad: false, why: "Businesses with an owner who can be sold to." },
        { label: "Selling cities", value: h.marketplace.commercial_markets, bad: h.marketplace.commercial_markets === 0, why: "No city is open for commerce yet." },
        { label: "Events (24h)", value: h.analytics.events_24h, bad: h.analytics.ingestion_stalled, why: "Analytics feed business value reporting; a stall makes results unprovable." },
      ],
    },
    {
      group: "Commercial & queues",
      items: [
        { label: "Monthly recurring", value: money(h.commercial.mrr_cents), bad: false, why: `Measured in the ${h.environment} environment.` },
        { label: "Premium active", value: h.commercial.premium_active, bad: false, why: "Paying subscriptions." },
        { label: "Follow-ups due", value: h.pipeline.follow_up_due, bad: h.pipeline.follow_up_due > 0, why: "Committed follow-ups that have come due." },
        { label: "Claims pending", value: h.claims.pending, bad: h.claims.stale_7d > 0, why: `${h.claims.stale_7d} waiting more than 7 days.` },
        { label: "Support open", value: h.support.open, bad: h.support.urgent > 0, why: `${h.support.urgent} high or urgent.` },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Badge variant="outline" className={h.environment === "live"
          ? "bg-emerald-500/15 text-emerald-700 border-emerald-500/30"
          : "bg-sky-500/10 text-sky-700 border-sky-500/30"}>
          Reporting on {h.environment} billing
        </Badge>
        <Button size="sm" variant="outline" onClick={load}><RefreshCw className="h-4 w-4 mr-1.5" />Refresh</Button>
      </div>

      {signals.map((g) => (
        <Card key={g.group}>
          <CardContent className="p-4">
            <div className="font-semibold mb-3">{g.group}</div>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              {g.items.map((s) => (
                <div key={s.label} className={`rounded-lg border p-3 ${s.bad ? "border-rose-500/30 bg-rose-500/5" : "border-border"}`}>
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                  <div className={`text-xl font-bold ${s.bad ? "text-rose-700" : ""}`}>{s.value}</div>
                  <div className="text-[11px] text-muted-foreground mt-1">{s.why}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardContent className="p-4">
          <div className="font-semibold mb-2">Failed provider events</div>
          {!failures?.length ? (
            <p className="text-sm text-muted-foreground">No failed billing events. Every event the provider sent was processed.</p>
          ) : (
            <div className="space-y-2">
              {failures.map((f) => (
                <div key={f.id} className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-sm">
                  <div className="flex justify-between gap-3 flex-wrap">
                    <span className="font-medium">{f.event_type}</span>
                    <span className="text-xs text-muted-foreground">{new Date(f.received_at).toLocaleString()} · {f.environment}</span>
                  </div>
                  {f.business_name && <div className="text-xs">{f.business_name}</div>}
                  {f.error && <div className="text-xs text-rose-700 mt-1">{f.error}</div>}
                  <div className="text-[11px] text-muted-foreground mt-1 font-mono">{f.provider_event_id}</div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
