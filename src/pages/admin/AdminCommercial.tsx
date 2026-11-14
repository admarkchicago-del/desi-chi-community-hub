import { useCallback, useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { money, type CommercialKpis } from "@/lib/directory/commercial";
import OpportunityQueue from "@/components/admin/commercial/OpportunityQueue";
import FeaturedInventoryPanel from "@/components/admin/commercial/FeaturedInventoryPanel";
import FoundingProgramPanel from "@/components/admin/commercial/FoundingProgramPanel";
import RetentionQueue from "@/components/admin/commercial/RetentionQueue";
import OfferCatalogue from "@/components/admin/commercial/OfferCatalogue";

/**
 * D9 — Commercial operations console.
 *
 * One place that connects directory traffic to business performance, upgrade
 * opportunity, sales outreach, Featured inventory and renewal. Every number
 * here comes from measured production activity; nothing is projected.
 */
export default function AdminCommercial() {
  const [kpis, setKpis] = useState<CommercialKpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const { data, error } = await (supabase as any).rpc("admin_commercial_kpis", { _days: 30 });
    if (error) setError(error.message);
    setKpis((data as CommercialKpis) ?? null);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const stats = kpis ? [
    { label: "Published listings", value: kpis.acquisition.published, sub: `${kpis.acquisition.claim_rate}% claimed` },
    { label: "Paying listings", value: kpis.acquisition.paid, sub: `${kpis.acquisition.free} on Free` },
    { label: "Monthly recurring", value: money(kpis.monetization.mrr_cents), sub: `${money(kpis.monetization.arr_cents)} annualised` },
    { label: "Average per account", value: money(kpis.monetization.arpa_cents), sub: `${kpis.monetization.annual_share}% on annual` },
    { label: "Featured campaigns live", value: kpis.inventory.campaigns_live, sub: `${kpis.inventory.sellable_markets} markets selling · ${kpis.inventory.sold_out_markets} sold out` },
    { label: "Hot opportunities", value: kpis.pipeline.hot, sub: `${kpis.pipeline.converted} converted` },
    { label: "Payments needing attention", value: kpis.monetization.past_due, sub: `${kpis.monetization.canceled_in_period} cancelled in 30 days` },
    { label: "Founding members", value: kpis.founding?.enrolled ?? 0, sub: kpis.founding ? `${kpis.founding.target_slots} slots` : "programme off" },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Commercial operations</h1>
          <p className="text-sm text-muted-foreground">
            Directory demand → business performance → upgrade opportunity → outreach → Featured campaign → measured
            result → renewal. Scores and inventory are computed from real activity, not estimates.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />Refresh
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-800">
          Could not load commercial metrics: {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)
          : stats.map((s) => (
              <Card key={s.label}>
                <CardContent className="p-4">
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                  <div className="text-2xl font-bold mt-1">{s.value}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{s.sub}</div>
                </CardContent>
              </Card>
            ))}
      </div>

      <Tabs defaultValue="opportunities">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="opportunities">Sales queue</TabsTrigger>
          <TabsTrigger value="inventory">Featured inventory</TabsTrigger>
          <TabsTrigger value="founding">Founding programme</TabsTrigger>
          <TabsTrigger value="retention">Renewals & rescue</TabsTrigger>
          <TabsTrigger value="pricing">Pricing</TabsTrigger>
        </TabsList>
        <TabsContent value="opportunities" className="mt-4"><OpportunityQueue /></TabsContent>
        <TabsContent value="inventory" className="mt-4"><FeaturedInventoryPanel /></TabsContent>
        <TabsContent value="founding" className="mt-4"><FoundingProgramPanel /></TabsContent>
        <TabsContent value="retention" className="mt-4"><RetentionQueue /></TabsContent>
        <TabsContent value="pricing" className="mt-4"><OfferCatalogue /></TabsContent>
      </Tabs>
    </div>
  );
}
