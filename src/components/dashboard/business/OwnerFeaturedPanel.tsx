import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDownRight, ArrowUpRight, Star } from "lucide-react";
import { COMMERCIAL_POLICY, dateOnly, type FeaturedInventory } from "@/lib/directory/commercial";

interface Campaign {
  id: string; starts_at: string; ends_at: string; status: string;
  city_id: string; category_id: string;
}
interface Report {
  campaign: Record<string, unknown>;
  during: Record<string, number>;
  before: Record<string, number>;
  [k: string]: unknown;
}

const METRICS: { key: string; label: string }[] = [
  { key: "impressions", label: "Search appearances" },
  { key: "profile_views", label: "Profile views" },
  { key: "customer_actions", label: "Customer actions" },
  { key: "leads", label: "Inquiries" },
];

/**
 * Owner view of Featured: what is available in their market, and — if they
 * have run a campaign — an honest before/during comparison rather than a
 * headline number with no baseline.
 */
export default function OwnerFeaturedPanel({ business }: { business: { id: string; name: string } }) {
  const [inv, setInv] = useState<(FeaturedInventory & { city?: string; category?: string }) | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [a, c] = await Promise.all([
      (supabase as any).rpc("owner_featured_availability", { _business_id: business.id }),
      (supabase as any).from("featured_campaigns")
        .select("id, starts_at, ends_at, status, city_id, category_id")
        .eq("business_id", business.id)
        .order("starts_at", { ascending: false })
        .limit(5),
    ]);
    setInv((a.data as any) ?? null);
    const list = (c.data as Campaign[]) ?? [];
    setCampaigns(list);
    if (list.length > 0) {
      const { data } = await (supabase as any).rpc("featured_campaign_report", { _campaign_id: list[0].id });
      setReport((data as Report) ?? null);
    } else {
      setReport(null);
    }
    setLoading(false);
  }, [business.id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Skeleton className="h-56 rounded-xl" />;

  const live = campaigns.find((c) => ["reserved", "active"].includes(c.status) && new Date(c.ends_at) > new Date());

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><Star className="h-4 w-4" />Featured placement</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {live ? (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
              <div className="font-medium">Your Featured campaign is running</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {dateOnly(live.starts_at)} – {dateOnly(live.ends_at)} · finishes automatically, nothing to cancel.
              </div>
            </div>
          ) : !inv?.market_exists || !inv?.sellable ? (
            <p className="text-muted-foreground">
              Featured placement isn’t available for {inv?.category ?? "your category"} in {inv?.city ?? "your city"} yet.
              We only sell it where there is enough customer demand for it to be worth your money.
            </p>
          ) : inv.available > 0 ? (
            <p>
              <strong>{inv.available} of {inv.capacity}</strong> Featured positions are open for{" "}
              {inv.category} in {inv.city}, as a 30-day campaign.
            </p>
          ) : (
            <p>
              Featured is <strong>sold out</strong> for {inv.category} in {inv.city}.
              {inv.next_availability && ` The next position opens on ${dateOnly(inv.next_availability)}.`}{" "}
              We won’t sell you a position that doesn’t exist.
            </p>
          )}

          <ul className="text-xs text-muted-foreground space-y-1">
            <li>{COMMERCIAL_POLICY.featuredScope}</li>
            <li>{COMMERCIAL_POLICY.featuredLabelling}</li>
            <li>{COMMERCIAL_POLICY.organicIndependence}</li>
          </ul>
        </CardContent>
      </Card>

      {report && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Campaign results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Compared with the same length of time immediately before the campaign started, so you can see the
              difference the placement actually made.
            </p>
            <div className="grid gap-3 sm:grid-cols-4">
              {METRICS.map((m) => {
                const now = Number(report.during?.[m.key] ?? 0);
                const prev = Number(report.before?.[m.key] ?? 0);
                const delta = now - prev;
                return (
                  <div key={m.key} className="rounded-lg border p-3">
                    <div className="text-xs text-muted-foreground">{m.label}</div>
                    <div className="text-xl font-bold">{now}</div>
                    <div className={`text-[11px] inline-flex items-center gap-1 ${delta >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {delta >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                      {delta >= 0 ? "+" : ""}{delta} vs before
                    </div>
                  </div>
                );
              })}
            </div>
            {campaigns[0] && (
              <Badge variant="outline" className="capitalize">{campaigns[0].status} campaign · ends {dateOnly(campaigns[0].ends_at)}</Badge>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
