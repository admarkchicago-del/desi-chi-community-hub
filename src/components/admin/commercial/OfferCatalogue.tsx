import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { COMMERCIAL_POLICY, money } from "@/lib/directory/commercial";

interface Offer {
  code: string; environment: string; plan_code: string;
  billing_interval: string | null; offer_kind: string;
  display_name: string; description: string | null;
  amount_cents: number; intro_amount_cents: number | null; intro_periods: number | null;
  campaign_days: number | null; requires_founding: boolean;
  active: boolean; purchasable: boolean; sort_order: number; notes: string | null;
}

/**
 * The published price book. Prices are data, not code — changing an amount is
 * a configuration change, and production offers stay unpurchasable until the
 * business explicitly approves go-live.
 */
export default function OfferCatalogue() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      // `notes` is staff-only and not readable through the table API.
      const [rows, internal] = await Promise.all([
        (supabase as any)
          .from("directory_offers")
          .select(
            "code, environment, plan_code, billing_interval, offer_kind, display_name, description, amount_cents, intro_amount_cents, intro_periods, campaign_days, requires_founding, active, purchasable, sort_order",
          )
          .order("sort_order"),
        (supabase as any).rpc("admin_directory_offers_internal"),
      ]);
      const notes = new Map<string, string | null>(
        ((internal?.data as { code: string; notes: string | null }[]) ?? []).map((n) => [n.code, n.notes]),
      );
      setOffers(((rows.data as Offer[]) ?? []).map((o) => ({ ...o, notes: notes.get(o.code) ?? null })));
      setLoading(false);
    })();
  }, []);

  if (loading) return <Skeleton className="h-56 rounded-xl" />;

  const groups = [
    { env: "test", label: "Test environment (in use now)" },
    { env: "live", label: "Production environment" },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Launch price book</CardTitle></CardHeader>
        <CardContent className="text-xs text-muted-foreground space-y-1">
          <p>Free listings stay free forever — discovery is never paywalled.</p>
          <p>{COMMERCIAL_POLICY.featuredScope}</p>
          <p>{COMMERCIAL_POLICY.featuredLabelling}</p>
        </CardContent>
      </Card>

      {groups.map(({ env, label }) => {
        const rows = offers.filter((o) => o.environment === env);
        if (rows.length === 0) return null;
        return (
          <Card key={env}>
            <CardHeader className="pb-3"><CardTitle className="text-base">{label}</CardTitle></CardHeader>
            <CardContent className="p-0">
              <ul className="divide-y">
                {rows.map((o) => (
                  <li key={`${o.code}-${o.environment}`} className="p-4 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{o.display_name}</span>
                        {o.offer_kind === "founding" && (
                          <Badge variant="outline" className="border-emerald-500/40 text-emerald-700">Founding</Badge>
                        )}
                        {!o.purchasable && <Badge variant="outline">Not purchasable</Badge>}
                        {!o.active && <Badge variant="outline">Inactive</Badge>}
                      </div>
                      {o.description && <p className="text-xs text-muted-foreground mt-0.5">{o.description}</p>}
                      {o.notes && <p className="text-[11px] text-muted-foreground mt-0.5">{o.notes}</p>}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold">
                        {o.intro_amount_cents != null ? money(o.intro_amount_cents) : money(o.amount_cents)}
                        <span className="text-xs font-normal text-muted-foreground">
                          {o.campaign_days ? ` / ${o.campaign_days} days` : o.billing_interval === "annual" ? " / year" : o.billing_interval === "monthly" ? " / month" : ""}
                        </span>
                      </div>
                      {o.intro_amount_cents != null && (
                        <div className="text-[11px] text-muted-foreground">
                          then {money(o.amount_cents)}
                          {o.intro_periods ? ` after ${o.intro_periods} ${o.billing_interval === "annual" ? "year" : o.campaign_days ? "campaign" : "month"}${o.intro_periods > 1 ? "s" : ""}` : ""}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
