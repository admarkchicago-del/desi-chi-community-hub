/**
 * DesiHerald Reels — R8 commercial console (staff).
 *
 * Everything on this board is measured or ledgered: capacity comes from
 * `reel_placement_inventory`, revenue from the promotions ledger, and delivery
 * from real watch telemetry. Nothing is projected or estimated.
 *
 * Invariants surfaced here, deliberately:
 *  - a placement is *effective* only while its reel is publicly live, so
 *    moderation always suppresses paid visibility;
 *  - grants are recorded at zero revenue and consume real inventory, so paid
 *    demand stays measurable;
 *  - capacity cannot be oversold — the database locks the market on reserve.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, BadgeCheck, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { REEL_CATEGORIES } from "@/lib/reels/api";
import {
  commercialError, daysRemaining, money, reelsCommercialAdmin,
  PROMOTION_KIND_LABEL, PROMOTION_SOURCE_LABEL, PROMOTION_STATUS_LABEL,
  type AdminReelPromotionRow, type ReelCommercialOverview, type ReelPlacementInventoryRow,
  type ReelPromotionProduct, type ReelPromotionReportRow, type ReelPromotionSource,
} from "@/lib/reels/commercial";

const STATUS_FILTERS = ["active", "reserved", "completed", "cancelled", "all"] as const;

export default function ReelsCommercialBoard({ canCommercial }: { canCommercial: boolean }) {
  const [overview, setOverview] = useState<ReelCommercialOverview | null>(null);
  const [ledger, setLedger] = useState<AdminReelPromotionRow[]>([]);
  const [inventory, setInventory] = useState<ReelPlacementInventoryRow[]>([]);
  const [report, setReport] = useState<ReelPromotionReportRow[]>([]);
  const [catalogue, setCatalogue] = useState<ReelPromotionProduct[]>([]);
  const [status, setStatus] = useState<(typeof STATUS_FILTERS)[number]>("active");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [o, l, i, r, c] = await Promise.all([
        reelsCommercialAdmin.overview(),
        reelsCommercialAdmin.promotions(status),
        reelsCommercialAdmin.inventory(),
        reelsCommercialAdmin.report(30),
        reelsCommercialAdmin.catalogue(),
      ]);
      setOverview(o); setLedger(l); setInventory(i); setReport(r); setCatalogue(c);
    } catch (e) {
      setError(commercialError(e));
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { void load(); }, [load]);

  const kpis = useMemo(() => overview ? [
    { label: "Placements live", value: overview.active_promotions, sub: `${overview.ending_7d} ending in 7 days` },
    { label: "Awaiting payment", value: overview.reserved, sub: "slots held, not yet settled" },
    { label: "Revenue (30 days)", value: money(overview.revenue_30d_cents), sub: `${money(overview.revenue_all_cents)} all time` },
    { label: "Granted placements", value: overview.complimentary_active, sub: "recorded at zero revenue" },
    { label: "Markets configured", value: overview.markets_configured, sub: "default capacity 3 per market" },
    { label: "Suppressed by moderation", value: overview.suppressed, sub: "paid, but reel is not live" },
  ] : [], [overview]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground max-w-2xl">
          Paid placement is capped, labelled and time-boxed. A placement only runs while its reel is
          published — moderation always outranks money, and organic ranking is never for sale.
        </p>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {loading && !overview
          ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />)
          : kpis.map((k) => (
              <Card key={k.label}>
                <CardContent className="p-4">
                  <div className="text-xs text-muted-foreground">{k.label}</div>
                  <div className="text-2xl font-bold mt-1">{k.value}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{k.sub}</div>
                </CardContent>
              </Card>
            ))}
      </div>

      {overview && overview.suppressed > 0 && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 text-amber-600 shrink-0" />
          <span>
            {overview.suppressed} paid placement{overview.suppressed === 1 ? " is" : "s are"} currently not being
            delivered because the reel is no longer published. Resolve the moderation state or cancel the placement.
          </span>
        </div>
      )}

      <GrantPanel canCommercial={canCommercial} catalogue={catalogue} onDone={load} />

      <InventoryPanel canCommercial={canCommercial} rows={inventory} onDone={load} />

      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">Placement ledger</CardTitle>
          <Tabs value={status} onValueChange={(v) => setStatus(v as typeof status)}>
            <TabsList>
              {STATUS_FILTERS.map((s) => (
                <TabsTrigger key={s} value={s} className="capitalize">{s}</TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />)}
            </div>
          ) : ledger.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">No placements in this state.</div>
          ) : (
            <ul className="divide-y">
              {ledger.map((p) => {
                const left = daysRemaining(p.ends_at);
                return (
                  <li key={p.id} className="p-4 flex flex-wrap items-start gap-3">
                    <div className="flex-1 min-w-[16rem] space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/admin/reels/${p.reel_id}`} className="font-medium hover:underline truncate max-w-[22rem]">
                          {p.reel_title}
                        </Link>
                        <Badge variant="outline">{PROMOTION_KIND_LABEL[p.kind]}</Badge>
                        <Badge variant="outline">{PROMOTION_STATUS_LABEL[p.status]}</Badge>
                        <Badge variant="outline">{PROMOTION_SOURCE_LABEL[p.source]}</Badge>
                        {p.effective ? (
                          <Badge className="bg-emerald-600 hover:bg-emerald-600 gap-1">
                            <BadgeCheck className="h-3 w-3" /> Delivering
                          </Badge>
                        ) : p.status === "active" ? (
                          <Badge variant="destructive">Suppressed</Badge>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span>{p.creator_name || "Unnamed creator"}</span>
                        <span>{[p.category, p.city, p.state].filter(Boolean).join(" · ") || "All markets"}</span>
                        <span>{money(p.price_cents, p.currency)}</span>
                        {p.ends_at && <span>{left === 0 ? "Ends today" : `${left} day${left === 1 ? "" : "s"} left`}</span>}
                        {p.reason && <span className="italic">“{p.reason}”</span>}
                      </div>
                    </div>
                    {canCommercial && (p.status === "active" || p.status === "reserved") && (
                      <CancelButton promotionId={p.id} onDone={load} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Last 30 days by product</CardTitle></CardHeader>
        <CardContent className="p-0">
          {report.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No placements sold or granted yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b">
                    <th className="text-left p-3">Product</th>
                    <th className="text-left p-3">Type</th>
                    <th className="text-right p-3">Purchased</th>
                    <th className="text-right p-3">Granted</th>
                    <th className="text-right p-3">Revenue</th>
                    <th className="text-right p-3">Live now</th>
                  </tr>
                </thead>
                <tbody>
                  {report.map((r) => (
                    <tr key={`${r.product_code}-${r.kind}`} className="border-b last:border-0">
                      <td className="p-3">{r.product_code}</td>
                      <td className="p-3">{PROMOTION_KIND_LABEL[r.kind]}</td>
                      <td className="p-3 text-right">{r.purchases}</td>
                      <td className="p-3 text-right">{r.granted}</td>
                      <td className="p-3 text-right">{money(r.revenue_cents)}</td>
                      <td className="p-3 text-right">{r.active_now}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function CancelButton({ promotionId, onDone }: { promotionId: string; onDone: () => void }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const { reelsCommercial } = await import("@/lib/reels/commercial");
          await reelsCommercial.cancel(promotionId, "Cancelled from the commercial console");
          toast({ title: "Placement cancelled", description: "The slot has been returned to inventory." });
          onDone();
        } catch (e) {
          toast({ title: "Couldn't cancel", description: commercialError(e), variant: "destructive" });
        } finally { setBusy(false); }
      }}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cancel"}
    </Button>
  );
}

function GrantPanel({
  canCommercial, catalogue, onDone,
}: { canCommercial: boolean; catalogue: ReelPromotionProduct[]; onDone: () => void }) {
  const { toast } = useToast();
  const [reelId, setReelId] = useState("");
  const [product, setProduct] = useState("");
  const [source, setSource] = useState<Exclude<ReelPromotionSource, "stripe">>("complimentary");
  const [advertiser, setAdvertiser] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (!canCommercial) return null;

  const submit = async () => {
    setBusy(true);
    try {
      await reelsCommercialAdmin.grant({
        reelId: reelId.trim(), productCode: product,
        source, advertiser: advertiser || null, label: advertiser || null, reason,
      });
      toast({ title: "Placement granted", description: "Recorded at zero revenue and consuming real inventory." });
      setReelId(""); setAdvertiser(""); setReason("");
      onDone();
    } catch (e) {
      toast({ title: "Couldn't grant placement", description: commercialError(e), variant: "destructive" });
    } finally { setBusy(false); }
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base">Grant a placement</CardTitle></CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="grant-reel">Reel ID</Label>
          <Input id="grant-reel" value={reelId} onChange={(e) => setReelId(e.target.value)} placeholder="UUID of a published reel" />
        </div>
        <div className="space-y-1.5">
          <Label>Product</Label>
          <Select value={product} onValueChange={setProduct}>
            <SelectTrigger><SelectValue placeholder="Choose a placement product" /></SelectTrigger>
            <SelectContent>
              {catalogue.map((p) => (
                <SelectItem key={p.code} value={p.code}>
                  {p.name} — {money(p.price_cents, p.currency)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Source</Label>
          <Select value={source} onValueChange={(v) => setSource(v as typeof source)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="complimentary">Complimentary</SelectItem>
              <SelectItem value="service_recovery">Service recovery</SelectItem>
              <SelectItem value="admin">Staff placement</SelectItem>
              <SelectItem value="founding">Founding programme</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="grant-advertiser">Advertiser / disclosure label (optional)</Label>
          <Input id="grant-advertiser" value={advertiser} onChange={(e) => setAdvertiser(e.target.value)} placeholder="Shown to viewers as “Sponsored · …”" />
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="grant-reason">Reason (required, audited)</Label>
          <Textarea id="grant-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={2}
            placeholder="Why this placement is being granted" />
        </div>
        <div className="md:col-span-2">
          <Button onClick={() => void submit()} disabled={busy || !reelId.trim() || !product || !reason.trim()}>
            {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Grant placement
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function InventoryPanel({
  canCommercial, rows, onDone,
}: { canCommercial: boolean; rows: ReelPlacementInventoryRow[]; onDone: () => void }) {
  const { toast } = useToast();
  const [category, setCategory] = useState("all");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [capacity, setCapacity] = useState(3);
  const [sellable, setSellable] = useState(true);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await reelsCommercialAdmin.setInventory({
        category: category === "all" ? null : category,
        city: city.trim() || null,
        state: state.trim() || null,
        capacity, sellable,
      });
      toast({ title: "Capacity saved" });
      onDone();
    } catch (e) {
      toast({ title: "Couldn't save capacity", description: commercialError(e), variant: "destructive" });
    } finally { setBusy(false); }
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base">Placement capacity</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          A market is a category × city × state. Unset markets fall back to the default of three slots.
          Reservations lock the market, so capacity cannot be oversold even under simultaneous purchases.
        </p>

        {canCommercial && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {REEL_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-city">City</Label>
              <Input id="inv-city" className="w-[140px]" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Any" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-state">State</Label>
              <Input id="inv-state" className="w-[100px]" value={state} onChange={(e) => setState(e.target.value)} placeholder="Any" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-cap">Slots</Label>
              <Input id="inv-cap" type="number" min={0} max={20} className="w-[90px]"
                value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} />
            </div>
            <div className="flex items-center gap-2 pb-2">
              <Switch id="inv-sellable" checked={sellable} onCheckedChange={setSellable} />
              <Label htmlFor="inv-sellable">Selling</Label>
            </div>
            <Button onClick={() => void save()} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Save market
            </Button>
          </div>
        )}

        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No markets configured — every market uses the default of three slots.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b">
                  <th className="text-left p-2">Market</th>
                  <th className="text-right p-2">Capacity</th>
                  <th className="text-right p-2">Used</th>
                  <th className="text-right p-2">Available</th>
                  <th className="text-right p-2">Selling</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="p-2">{[r.category ?? "All categories", r.city, r.state].filter(Boolean).join(" · ")}</td>
                    <td className="p-2 text-right">{r.capacity}</td>
                    <td className="p-2 text-right">{r.used}</td>
                    <td className="p-2 text-right">{r.available === 0 ? <span className="text-destructive">Sold out</span> : r.available}</td>
                    <td className="p-2 text-right">{r.sellable ? "Yes" : "Paused"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
