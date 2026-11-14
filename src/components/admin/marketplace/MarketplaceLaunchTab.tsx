import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import {
  LAUNCH_STATE_HELP, LAUNCH_STATE_LABEL,
  fetchMarketplaceReadiness, setMarketplaceLaunchState, setMarketplaceLaunchSwitch,
  type MarketplaceLaunchState, type MarketplaceReadiness, type MarketplaceSwitchKey,
} from "@/lib/marketplace/launch";

const SWITCHES: { key: MarketplaceSwitchKey; label: string; help: string }[] = [
  { key: "submissions_enabled", label: "Accept new listings", help: "Sellers can submit listings for review. Staff are never blocked." },
  { key: "inquiries_enabled", label: "Buyer → seller contact", help: "Buyers can send inquiries from listing pages." },
  { key: "guest_inquiries_enabled", label: "Allow guest inquiries", help: "Off during a controlled pilot: buyers must sign in before contacting a seller." },
  { key: "checkout_enabled", label: "Promotion checkout", help: "Sellers can purchase featured placement." },
  { key: "live_billing_enabled", label: "Live billing", help: "Charge real cards instead of test mode." },
];

/** A reason is mandatory server-side; mirror the rule so the UI fails fast. */
const REASON_MIN = 10;

type Check = { label: string; ok: boolean; detail: string; blocking: boolean };

/** Gate integrity + supply truth. These decide whether a pilot may open at all. */
function coreChecks(r: MarketplaceReadiness): Check[] {
  return [
    { label: "Public listing table locked", ok: !r.anon_can_read_listings, blocking: true,
      detail: r.anon_can_read_listings
        ? "Anonymous visitors can still read the raw listing table — the launch gate is bypassable"
        : "Anonymous reads go through the gated endpoint only" },
    { label: "Seller accounts protected", ok: !r.anon_can_read_sellers, blocking: true,
      detail: r.anon_can_read_sellers ? "Seller profile table is anonymously readable" : "Account identifiers are never returned to the public" },
    { label: "No anonymous writes", ok: !r.anon_can_write_listings, blocking: true,
      detail: r.anon_can_write_listings ? "Anonymous role can write listings" : "Writes require an authenticated seller" },
    { label: "Gated read endpoint present", ok: r.public_detail_rpc_present, blocking: true,
      detail: "Listing detail, seller profile and sitemap all read through launch-aware endpoints" },
    { label: "Reason required on every change", ok: r.reason_required, blocking: true,
      detail: "Launch state and kill-switch changes are rejected without a written reason" },
    { label: "Ordered launch transitions", ok: r.ordered_transitions, blocking: true,
      detail: "Development → internal testing → pilot → live. Shortcuts are rejected" },
    { label: "Real supply", ok: r.live_listings > 0, blocking: true,
      detail: `${r.live_listings} real listing(s) live · ${r.seed_listings} seed listing(s) excluded · ${r.real_sellers} distinct seller(s)` },
    { label: "Seed data classified", ok: r.unclassified_seed === 0, blocking: true,
      detail: r.unclassified_seed === 0 ? "No unflagged placeholder inventory" : `${r.unclassified_seed} listing(s) still use placeholder contact details` },
    { label: "Taxonomy active", ok: r.categories_active > 0, blocking: true,
      detail: `${r.categories_active} active categories` },
    { label: "Moderation queue drained", ok: r.stale_pending === 0, blocking: true,
      detail: `${r.pending_review} pending · ${r.stale_pending} waiting over 48h` },
    { label: "Expiry job healthy", ok: r.expired_not_cleaned === 0, blocking: true,
      detail: `${r.expired_not_cleaned} expired listing(s) still marked active` },
    { label: "Reports triaged", ok: r.open_reports === 0, blocking: false,
      detail: `${r.open_reports} open report(s)` },
    { label: "Inquiries answered", ok: r.unanswered_48h === 0, blocking: false,
      detail: `${r.open_inquiries} new · ${r.unanswered_48h} unanswered over 48h` },
    { label: "Listing media", ok: r.listings_missing_media === 0, blocking: false,
      detail: `${r.listings_missing_media} live listing(s) without photos` },
    { label: "Analytics flowing", ok: r.events_last_24h > 0, blocking: false,
      detail: `${r.events_last_24h} event(s) in the last 24h` },
  ];
}

/** Paid Featured only. A failing commercial check must never block a free pilot. */
function commercialChecks(r: MarketplaceReadiness): Check[] {
  return [
    { label: "Production pricing approved", ok: r.products_production_ready === r.products_total && r.products_total > 0, blocking: false,
      detail: `${r.products_production_ready}/${r.products_total} promotion product(s) have a real price configured` },
    { label: "Placement inventory defined", ok: r.markets_sellable > 0, blocking: false,
      detail: `${r.markets_sellable} sellable market(s) of ${r.placement_inventory_rows} configured · ${r.promotions_active} active promotion(s)` },
    { label: "No stuck reservations", ok: r.stuck_reservations === 0, blocking: false,
      detail: `${r.stuck_reservations} reservation(s) unpaid for over 2h` },
    { label: "Checkout closed until pricing is signed off", ok: !r.checkout_enabled || r.products_production_ready > 0, blocking: false,
      detail: r.checkout_enabled ? "Checkout is open — confirm the price book is approved" : "Checkout is closed, so no seller can be charged" },
  ];
}


export default function MarketplaceLaunchTab() {
  const [data, setData] = useState<MarketplaceReadiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const confirm = useConfirm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fetchMarketplaceReadiness());
      setError(null);
    } catch (e: any) {
      setError(e?.message || "Could not load launch readiness.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const reasonValid = reason.trim().length >= REASON_MIN;

  const toggle = async (key: MarketplaceSwitchKey, value: boolean) => {
    if (!reasonValid) {
      toast.error(`Write a reason (at least ${REASON_MIN} characters) before changing a control.`);
      return;
    }
    setSaving(true);
    try {
      const s = await setMarketplaceLaunchSwitch(key, value, reason.trim());
      setData((d) => (d ? { ...d, ...s } : d));
      toast.success("Control updated");
      setReason("");
      void load();
    } catch (e: any) {
      toast.error(e?.message || "You are not allowed to change launch controls.");
    } finally {
      setSaving(false);
    }
  };

  const applyState = async (nextState: MarketplaceLaunchState) => {
    if (!reasonValid) {
      toast.error(`Write a reason (at least ${REASON_MIN} characters) before changing the launch state.`);
      return;
    }
    const ok = await confirm({
      title: `Switch Marketplace to ${LAUNCH_STATE_LABEL[nextState]}?`,
      description:
        nextState === "live"
          ? "This opens Marketplace to every visitor. Confirm the readiness checks are acceptable."
          : nextState === "paused"
            ? "This immediately hides Marketplace and stops submissions, inquiries and checkout."
            : LAUNCH_STATE_HELP[nextState],
      irreversible: nextState === "live",
      confirmLabel: nextState === "live" ? "Go live" : "Apply",
      destructive: nextState === "paused",
    });
    if (!ok) return;
    setSaving(true);
    try {
      const s = await setMarketplaceLaunchState(nextState, reason.trim());
      setData((d) => (d ? { ...d, ...s } : d));
      toast.success(`Marketplace is now ${LAUNCH_STATE_LABEL[nextState]}`);
      setReason("");
      void load();
    } catch (e: any) {
      toast.error(e?.message || "You are not allowed to change the launch state.");
    } finally {
      setSaving(false);
    }
  };


  if (loading && !data) {
    return <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading launch readiness…</div>;
  }
  if (error || !data) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-6 text-sm">
        <p className="font-medium">Launch console unavailable</p>
        <p className="text-muted-foreground">{error}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>Try again</Button>
      </div>
    );
  }

  const core = coreChecks(data);
  const commercial = commercialChecks(data);
  const blockers = core.filter((c) => c.blocking && !c.ok);
  // The server is the authority on which states are reachable from here.
  const transitions = data.allowed_transitions ?? [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              Launch state
              <Badge variant={data.public_enabled ? "default" : "secondary"}>
                {LAUNCH_STATE_LABEL[data.state]}
              </Badge>
            </CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{LAUNCH_STATE_HELP[data.state]}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
            <Select
              value={data.state}
              disabled={saving || !reasonValid || transitions.length === 0}
              onValueChange={(v) => void applyState(v as MarketplaceLaunchState)}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={data.state} disabled>{LAUNCH_STATE_LABEL[data.state]} (current)</SelectItem>
                {transitions.map((s) => <SelectItem key={s} value={s}>{LAUNCH_STATE_LABEL[s]}</SelectItem>)}
              </SelectContent>
            </Select>
            <div>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for this change (required, recorded in the audit trail)"
                rows={2}
              />
              <p className={`mt-1 text-xs ${reasonValid ? "text-muted-foreground" : "text-amber-600"}`}>
                {reasonValid
                  ? "Every launch change is written to the audit trail with this reason."
                  : `A reason of at least ${REASON_MIN} characters is required before any launch change.`}
              </p>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Marketplace can only progress Development → Internal testing → Pilot → Live. Shortcuts are rejected by
            the database, not just hidden here.
          </p>


          {blockers.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                {blockers.length} readiness check(s) are still failing. Going live is possible but not recommended
                until they clear.
              </span>
            </div>
          )}

          {data.went_live_at && (
            <p className="text-xs text-muted-foreground">Went live {new Date(data.went_live_at).toLocaleString()}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Operational kill switches</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {SWITCHES.map((s) => (
            <div key={s.key} className="flex items-start justify-between gap-4 rounded-lg border border-border/60 p-3">
              <div>
                <Label className="text-sm font-medium">{s.label}</Label>
                <p className="text-xs text-muted-foreground">{s.help}</p>
              </div>
              <Switch
                checked={Boolean((data as any)[s.key])}
                disabled={saving || !reasonValid}
                onCheckedChange={(v) => void toggle(s.key, v)}
              />
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            Every switch is enforced in the database, so pausing here immediately stops the action for all
            visitors — not just in this browser. A reason is required for each change.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Core readiness</CardTitle>
          <p className="text-sm text-muted-foreground">
            Gate integrity, supply and operations. These decide whether a controlled pilot may open.
          </p>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {core.map((c) => (
            <div key={c.label} className="flex items-start gap-2 rounded-lg border border-border/60 p-3 text-sm">
              {c.ok
                ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                : <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${c.blocking ? "text-destructive" : "text-amber-600"}`} />}
              <div>
                <p className="font-medium">{c.label}{!c.ok && c.blocking ? " · blocking" : ""}</p>
                <p className="text-xs text-muted-foreground">{c.detail}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Commercial readiness</CardTitle>
          <p className="text-sm text-muted-foreground">
            Paid Featured only. A pilot can run entirely free — nothing here blocks the launch decision.
          </p>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          {commercial.map((c) => (
            <div key={c.label} className="flex items-start gap-2 rounded-lg border border-border/60 p-3 text-sm">
              {c.ok
                ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
              <div>
                <p className="font-medium">{c.label}</p>
                <p className="text-xs text-muted-foreground">{c.detail}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>


    </div>
  );
}
