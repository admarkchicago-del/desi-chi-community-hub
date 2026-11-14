import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { marketVerdict, type MarketReadinessRow } from "@/lib/directory/launch";

/**
 * Which markets are actually worth selling in. Supply, measured demand and
 * Featured capacity are shown together so nobody opens a market on optimism.
 * Activation is a deliberate staff action, never inferred from a score.
 */
export default function MarketReadinessPanel() {
  const [rows, setRows] = useState<MarketReadinessRow[] | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await (supabase as any).rpc("admin_market_readiness", { _days: 30 });
    if (error) toast.error(error.message);
    setRows((data as MarketReadinessRow[]) ?? []);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    const term = q.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) => `${r.city} ${r.state} ${r.category}`.toLowerCase().includes(term));
  }, [rows, q]);

  const toggleCity = async (r: MarketReadinessRow, active: boolean) => {
    setBusy(r.city_id);
    const { error } = await (supabase as any).rpc("admin_set_commercial_market", {
      _city_id: r.city_id, _active: active, _notes: null,
    });
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success(active ? `${r.city} opened for selling` : `${r.city} closed for selling`);
    load();
  };

  if (!rows) return <Skeleton className="h-64 rounded-xl" />;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Commercial markets are intentionally narrower than the markets the directory supports. A city is only worth
        opening where there is real supply and measured customer activity — the last 30 days of production data.
      </p>
      <Input placeholder="Filter by city, state or category" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="text-left p-3">Market</th>
                <th className="text-right p-3">Listings</th>
                <th className="text-right p-3">Claimed</th>
                <th className="text-right p-3">Searches</th>
                <th className="text-right p-3">Actions</th>
                <th className="text-right p-3">Leads</th>
                <th className="text-left p-3">Featured</th>
                <th className="text-left p-3">Verdict</th>
                <th className="text-right p-3">Selling</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={9} className="p-6 text-center text-muted-foreground">No markets match that filter.</td></tr>
              )}
              {filtered.map((r) => {
                const v = marketVerdict(r);
                return (
                  <tr key={`${r.city_id}:${r.category_id}`} className="border-t align-top">
                    <td className="p-3">
                      <div className="font-medium">{r.city}, {r.state}</div>
                      <div className="text-xs text-muted-foreground">{r.category}</div>
                    </td>
                    <td className="p-3 text-right">{r.published}</td>
                    <td className="p-3 text-right">{r.claimed}</td>
                    <td className="p-3 text-right">
                      {r.searches}
                      {r.zero_results > 0 && <div className="text-[11px] text-amber-700">{r.zero_results} empty</div>}
                    </td>
                    <td className="p-3 text-right">{r.customer_actions}</td>
                    <td className="p-3 text-right">{r.leads}</td>
                    <td className="p-3">
                      {r.sellable
                        ? <span className="text-xs">{r.active_campaigns}/{r.capacity} sold · {r.available_slots} open</span>
                        : <span className="text-xs text-muted-foreground">Not open for sale</span>}
                    </td>
                    <td className="p-3">
                      <Badge variant="outline" className={v.tone} title={v.why}>{v.label}</Badge>
                    </td>
                    <td className="p-3 text-right">
                      <Button size="sm" variant={r.commercial_market_active ? "secondary" : "outline"}
                        disabled={busy === r.city_id}
                        onClick={() => toggleCity(r, !r.commercial_market_active)}>
                        {r.commercial_market_active ? "Selling" : "Open city"}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
