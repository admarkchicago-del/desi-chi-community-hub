import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Megaphone, Ban, Gift, RefreshCw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  fetchCommercialOverview, fetchAdminPromotions, fetchPlacementInventory,
  fetchPromotionReport, setPlacementInventory, grantPromotion, cancelPromotion,
  formatMoney, PROMOTION_STATUS_LABELS, PROMOTION_KIND_LABELS,
  type CommercialOverview, type AdminPromotionRow,
  type PlacementInventoryRow, type PromotionReportRow,
} from "@/lib/marketplace/commercial";

/**
 * Marketplace M9 — commercial operations console.
 *
 * Revenue is reported separately from grants, and every mutation is a
 * server-side RPC that re-checks `manage_featured` and writes the audit log.
 */
export default function MarketplaceCommercialTab() {
  const [overview, setOverview] = useState<CommercialOverview | null>(null);
  const [promotions, setPromotions] = useState<AdminPromotionRow[]>([]);
  const [inventory, setInventory] = useState<PlacementInventoryRow[]>([]);
  const [report, setReport] = useState<PromotionReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [grantListing, setGrantListing] = useState("");
  const [grantCode, setGrantCode] = useState("mkt_featured_7");
  const [grantReason, setGrantReason] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [o, p, i, r] = await Promise.all([
        fetchCommercialOverview(),
        fetchAdminPromotions(statusFilter || null),
        fetchPlacementInventory(),
        fetchPromotionReport(30),
      ]);
      setOverview(o); setPromotions(p); setInventory(i); setReport(r);
    } catch (e: any) {
      toast.error(e?.message || "Could not load commercial data");
    }
    setLoading(false);
  };

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [statusFilter]);

  const stats = useMemo(() => ([
    { label: "Running now", value: overview?.active_promotions ?? 0 },
    { label: "Awaiting payment", value: overview?.reserved ?? 0 },
    { label: "Ending in 7 days", value: overview?.ending_7d ?? 0 },
    { label: "Revenue (30d)", value: formatMoney(overview?.revenue_30d_cents ?? 0) },
    { label: "Granted (free)", value: overview?.complimentary_active ?? 0 },
    { label: "Sold-out markets", value: overview?.sold_out_markets ?? 0 },
  ]), [overview]);

  const act = async (key: string, fn: () => Promise<unknown>, msg: string) => {
    setBusy(key);
    try { await fn(); toast.success(msg); await load(); }
    catch (e: any) { toast.error(e?.message || "That action was not permitted."); }
    setBusy(null);
  };

  if (loading && !overview) {
    return <div className="py-12 grid place-items-center text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Megaphone className="h-4 w-4" /> Commercial</h2>
        <Button variant="outline" size="sm" onClick={() => void load()}><RefreshCw className="h-4 w-4 mr-1.5" />Refresh</Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        {stats.map((s) => (
          <Card key={s.label}><CardContent className="p-3">
            <div className="text-xs text-muted-foreground">{s.label}</div>
            <div className="text-xl font-bold">{s.value}</div>
          </CardContent></Card>
        ))}
      </div>

      {/* ------------------------- Placement inventory ------------------------ */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="font-medium">Placement inventory</div>
          <p className="text-xs text-muted-foreground">
            Slots are scoped to a category and market. Markets with no row default to 3 sellable slots.
          </p>
          {inventory.length === 0 && <div className="text-sm text-muted-foreground">No market overrides configured.</div>}
          <div className="space-y-2">
            {inventory.map((row) => (
              <div key={row.id} className="flex flex-wrap items-center gap-3 text-sm border-b border-border/50 pb-2">
                <span className="font-medium min-w-[10rem]">{row.category_name || "All categories"}</span>
                <span className="text-muted-foreground min-w-[9rem]">{[row.city, row.state].filter(Boolean).join(", ") || "All markets"}</span>
                <span>{row.used}/{row.capacity} used</span>
                <Badge variant={row.available > 0 ? "secondary" : "destructive"}>
                  {row.available > 0 ? `${row.available} free` : "Sold out"}
                </Badge>
                <div className="flex items-center gap-2 ml-auto">
                  <span className="text-xs text-muted-foreground">Sellable</span>
                  <Switch
                    checked={row.sellable}
                    disabled={busy === row.id}
                    onCheckedChange={(v) => act(row.id, () => setPlacementInventory({
                      categoryId: row.category_id, city: row.city, state: row.state,
                      capacity: row.capacity, sellable: v,
                    }), v ? "Market opened for sale" : "Market closed for sale")}
                  />
                  <Input
                    type="number" min={0} max={20} defaultValue={row.capacity}
                    className="h-8 w-20"
                    onBlur={(e) => {
                      const capacity = Number(e.target.value);
                      if (capacity === row.capacity || Number.isNaN(capacity)) return;
                      void act(row.id, () => setPlacementInventory({
                        categoryId: row.category_id, city: row.city, state: row.state,
                        capacity, sellable: row.sellable,
                      }), "Capacity updated");
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ---------------------------- Grant a promo --------------------------- */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="font-medium flex items-center gap-2"><Gift className="h-4 w-4" /> Grant a promotion</div>
          <p className="text-xs text-muted-foreground">
            Complimentary placements are recorded at zero revenue so paid and granted demand never mix in reporting.
          </p>
          <div className="flex flex-wrap gap-2">
            <Input placeholder="Listing ID" value={grantListing} onChange={(e) => setGrantListing(e.target.value)} className="w-80" />
            <Input placeholder="Product code" value={grantCode} onChange={(e) => setGrantCode(e.target.value)} className="w-48" />
            <Input placeholder="Reason" value={grantReason} onChange={(e) => setGrantReason(e.target.value)} className="w-64" />
            <Button
              disabled={!grantListing || busy === "grant"}
              onClick={() => act("grant", () => grantPromotion({
                listingId: grantListing.trim(), productCode: grantCode.trim(),
                source: "complimentary", reason: grantReason || undefined,
              }), "Promotion granted").then(() => { setGrantListing(""); setGrantReason(""); })}
            >
              Grant
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ------------------------------- Ledger ------------------------------- */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-medium">Promotions</div>
            <div className="flex gap-1">
              {["", "active", "reserved", "completed", "cancelled"].map((s) => (
                <Button key={s || "all"} size="sm" variant={statusFilter === s ? "default" : "outline"}
                  className="h-7 text-xs capitalize" onClick={() => setStatusFilter(s)}>
                  {s || "All"}
                </Button>
              ))}
            </div>
          </div>
          {promotions.length === 0 && <div className="text-sm text-muted-foreground">No promotions yet.</div>}
          <div className="space-y-2">
            {promotions.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-3 text-sm border-b border-border/50 pb-2">
                <span className="font-medium truncate max-w-[18rem]">{p.listing_title}</span>
                <Badge variant="outline">{PROMOTION_KIND_LABELS[p.kind]}</Badge>
                <Badge variant={p.status === "active" ? "default" : "secondary"}>{PROMOTION_STATUS_LABELS[p.status]}</Badge>
                {p.status === "active" && !p.effective && (
                  <Badge variant="destructive">Suppressed — listing {p.listing_status}</Badge>
                )}
                <span className="text-muted-foreground">{p.source === "stripe" ? formatMoney(p.price_cents) : `granted (${p.source})`}</span>
                <span className="text-muted-foreground">{[p.city, p.state].filter(Boolean).join(", ") || "—"}</span>
                <span className="text-xs text-muted-foreground">
                  {p.ends_at ? `ends ${new Date(p.ends_at).toLocaleDateString()}` : ""}
                </span>
                {(p.status === "active" || p.status === "reserved") && (
                  <Button size="sm" variant="ghost" className="ml-auto h-7 text-xs"
                    disabled={busy === p.id}
                    onClick={() => act(p.id, () => cancelPromotion(p.id, "admin_action"), "Promotion ended")}>
                    <Ban className="h-3.5 w-3.5 mr-1" /> End
                  </Button>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ------------------------------- Report ------------------------------- */}
      <Card>
        <CardContent className="p-4 space-y-2">
          <div className="font-medium">Last 30 days by product</div>
          {report.length === 0 && <div className="text-sm text-muted-foreground">No promotion activity in this window.</div>}
          {report.map((r) => (
            <div key={r.product_code} className="flex items-center gap-4 text-sm border-b border-border/50 pb-2">
              <span className="font-medium min-w-[12rem]">{r.product_code}</span>
              <span>{r.purchases} paid</span>
              <span className="text-muted-foreground">{r.granted} granted</span>
              <span className="font-semibold ml-auto">{formatMoney(Number(r.revenue_cents))}</span>
              <span className="text-muted-foreground">{r.active_now} running</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
