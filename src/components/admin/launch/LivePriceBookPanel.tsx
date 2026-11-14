import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { money, type PriceBookRow } from "@/lib/directory/launch";

/**
 * Test vs live price book. Environments are read side by side on purpose: a
 * missing live mapping must be visible, because checkout fails closed rather
 * than quietly charging a test price.
 */
export default function LivePriceBookPanel() {
  const [rows, setRows] = useState<PriceBookRow[] | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await (supabase as any).rpc("admin_launch_price_book");
      if (error) toast.error(error.message);
      setRows((data as PriceBookRow[]) ?? []);
    })();
  }, []);

  if (!rows) return <Skeleton className="h-48 rounded-xl" />;

  const missing = rows.filter((r) => r.required_live && !(r.live?.price_id && r.live?.active && r.live?.purchasable));

  return (
    <div className="space-y-4">
      <div className={`rounded-lg border p-3 text-sm ${missing.length
        ? "border-amber-500/30 bg-amber-500/10 text-amber-900"
        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-900"}`}>
        {missing.length
          ? `${missing.length} required live price${missing.length > 1 ? "s are" : " is"} not configured. Live checkout stays refused until they exist — no test price is ever substituted.`
          : "Every required live price is mapped. Live checkout can resolve an authorised amount for each sellable product."}
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="text-left p-3">Product</th>
                <th className="text-left p-3">Test</th>
                <th className="text-left p-3">Live</th>
                <th className="text-left p-3">Required live</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.plan_code}:${r.billing_interval}`} className="border-t">
                  <td className="p-3 capitalize font-medium">{r.plan_code} · {r.billing_interval}</td>
                  <td className="p-3">
                    {r.test?.price_id
                      ? <div><div>{money(r.test.amount_cents)}</div>
                          <div className="text-[11px] text-muted-foreground font-mono">{r.test.price_id}</div></div>
                      : <span className="text-muted-foreground">Not configured</span>}
                  </td>
                  <td className="p-3">
                    {r.live?.price_id
                      ? <div><div>{money(r.live.amount_cents)}</div>
                          <div className="text-[11px] text-muted-foreground font-mono">{r.live.price_id}</div>
                          {!(r.live.active && r.live.purchasable) && (
                            <Badge variant="outline" className="mt-1 bg-amber-500/15 text-amber-700 border-amber-500/30">Not purchasable</Badge>
                          )}
                        </div>
                      : <span className="text-muted-foreground">Not configured</span>}
                  </td>
                  <td className="p-3">
                    <Badge variant="outline" className={r.required_live
                      ? "bg-sky-500/10 text-sky-700 border-sky-500/30"
                      : "bg-muted text-muted-foreground border-border"}>
                      {r.required_live ? "Required" : "Not for launch"}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
