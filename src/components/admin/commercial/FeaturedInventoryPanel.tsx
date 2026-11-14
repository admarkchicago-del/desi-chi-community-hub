import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { COMMERCIAL_POLICY, dateOnly, type FeaturedMarketRow } from "@/lib/directory/commercial";

/**
 * Featured inventory console. Markets are deliberately closed until staff open
 * them, so we never sell visibility in a city × category that has no audience.
 */
export default function FeaturedInventoryPanel() {
  const [rows, setRows] = useState<FeaturedMarketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState<FeaturedMarketRow | null>(null);
  const [capacity, setCapacity] = useState("3");
  const [sellable, setSellable] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const { data, error } = await (supabase as any).rpc("admin_featured_inventory_overview", { _days: 30 });
    if (error) setError(error.message);
    setRows((data as FeaturedMarketRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!edit) return;
    setBusy(true);
    const { error } = await (supabase as any).rpc("admin_set_featured_market", {
      _city_id: edit.city_id, _category_id: edit.category_id,
      _capacity: Math.max(0, Math.min(Number(capacity) || 0, 10)), _sellable: sellable,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Market updated");
    setEdit(null);
    await load();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Featured inventory by market</CardTitle>
          <Button size="sm" variant="outline" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />Refresh
          </Button>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-muted-foreground">
          <p>{COMMERCIAL_POLICY.featuredScope}</p>
          <p>{COMMERCIAL_POLICY.featuredCapacity}</p>
          <p>{COMMERCIAL_POLICY.organicIndependence}</p>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-800">
          Could not load inventory: {error}
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-4 space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : rows.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No city × category markets exist yet. Markets appear once published listings resolve to a city and category.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground border-b">
                  <tr>
                    <th className="text-left p-3">Market</th>
                    <th className="text-right p-3">Demand (30d)</th>
                    <th className="text-right p-3">Listings</th>
                    <th className="text-right p-3">Sold</th>
                    <th className="text-right p-3">Available</th>
                    <th className="text-left p-3">State</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((r) => {
                    const soldOut = r.sellable && r.available === 0;
                    return (
                      <tr key={`${r.city_id}-${r.category_id}`}>
                        <td className="p-3">
                          <div className="font-medium">{r.category}</div>
                          <div className="text-xs text-muted-foreground">{r.city}, {r.state}</div>
                        </td>
                        <td className="p-3 text-right">{r.demand}</td>
                        <td className="p-3 text-right">{r.supply}</td>
                        <td className="p-3 text-right">{r.active}/{r.capacity}</td>
                        <td className="p-3 text-right">{r.sellable ? r.available : "—"}</td>
                        <td className="p-3">
                          {!r.sellable ? (
                            <Badge variant="outline">Not open for sale</Badge>
                          ) : soldOut ? (
                            <Badge variant="outline" className="bg-amber-500/15 text-amber-700 border-amber-500/30">
                              Sold out{r.next_opening ? ` · opens ${dateOnly(r.next_opening)}` : ""}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-emerald-500/15 text-emerald-700 border-emerald-500/30">
                              Selling
                            </Badge>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <Button size="sm" variant="outline" className="h-7 text-xs"
                            onClick={() => { setEdit(r); setCapacity(String(r.capacity)); setSellable(r.sellable); }}>
                            Manage
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{edit?.category} — {edit?.city}, {edit?.state}</DialogTitle>
            <DialogDescription>
              Opening a market makes Featured purchasable here. Reducing capacity never cancels campaigns that are
              already running; it only limits what can be sold next.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Positions available in this market</Label>
              <Input type="number" min={0} max={10} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
              <p className="text-[11px] text-muted-foreground">Launch policy is 3. More than that dilutes the value of the placement.</p>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <div className="text-sm font-medium">Open for sale</div>
                <p className="text-[11px] text-muted-foreground">Off means we will not sell Featured here yet.</p>
              </div>
              <Switch checked={sellable} onCheckedChange={setSellable} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            <Button disabled={busy} onClick={save}>Save market</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
