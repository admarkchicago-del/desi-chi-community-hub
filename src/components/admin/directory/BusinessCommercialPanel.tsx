import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { BadgeCheck, CalendarClock, Gift, Star, StarOff, Undo2, Package } from "lucide-react";
import { useAdminPermissions } from "@/hooks/useAdminPermissions";
import { FEATURE_LABELS, PLAN_LABELS, type FeatureKey } from "@/lib/directory/entitlements";

type Commercial = {
  business_id: string;
  name: string;
  status: string;
  verified: boolean;
  stored_plan: string;
  effective_plan: string;
  plan_started_at: string | null;
  plan_expires_at: string | null;
  featured: boolean;
  featured_effective: boolean;
  featured_starts_at: string | null;
  featured_ends_at: string | null;
  featured_source: string | null;
  entitlements: Record<string, unknown>;
  overrides: any[];
  history: any[];
};

const GRANTABLE: { key: FeatureKey; value: any }[] = [
  { key: "profile.gallery_limit", value: 20 },
  { key: "profile.video", value: true },
  { key: "profile.extra_links", value: 3 },
  { key: "analytics.range_days", value: 365 },
  { key: "analytics.trends", value: true },
  { key: "analytics.breakdowns", value: true },
  { key: "leads.export", value: true },
  { key: "deals.create", value: true },
  { key: "events.create", value: true },
  { key: "promotion.featured_category", value: true },
  { key: "promotion.featured_city", value: true },
];

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : "—");
const iso = (d: string) => (d ? new Date(d).toISOString() : null);

/**
 * Staff commercial console for a single listing. Every mutation goes through a
 * permission-checked server RPC — the browser never writes plan, featured or
 * entitlement rows directly.
 */
export default function BusinessCommercialPanel({ businessId }: { businessId: string }) {
  const { roles } = useAdminPermissions();
  const canAssignPlan = roles.some((r) => ["admin", "super_admin", "sales_admin", "owner"].includes(r));
  const canFeature = roles.some((r) => ["admin", "super_admin", "sales_admin", "moderator", "owner"].includes(r));

  const [data, setData] = useState<Commercial | null>(null);
  const [loading, setLoading] = useState(true);
  const [planDlg, setPlanDlg] = useState(false);
  const [grantDlg, setGrantDlg] = useState(false);
  const [featureDlg, setFeatureDlg] = useState(false);

  const [plan, setPlan] = useState("premium");
  const [planExpires, setPlanExpires] = useState("");
  const [planReason, setPlanReason] = useState("");
  const [grantKey, setGrantKey] = useState<string>(GRANTABLE[0].key);
  const [grantExpires, setGrantExpires] = useState("");
  const [grantReason, setGrantReason] = useState("");
  const [featEnds, setFeatEnds] = useState("");
  const [featReason, setFeatReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as any).rpc("admin_business_commercial", { _business_id: businessId });
    if (error) toast.error(error.message);
    setData((data as Commercial) || null);
    setLoading(false);
  }, [businessId]);

  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<any>, ok: string) => {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success(ok);
    await load();
  };

  if (loading) return <Skeleton className="h-40 rounded-xl" />;
  if (!data) return <p className="text-sm text-muted-foreground">Commercial details unavailable.</p>;

  const activeOverrides = (data.overrides || []).filter(
    (o) => !o.revoked_at && (!o.expires_at || new Date(o.expires_at) > new Date()),
  );

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge className="capitalize">{PLAN_LABELS[data.effective_plan] || data.effective_plan}</Badge>
        {data.stored_plan !== data.effective_plan && (
          <Badge variant="outline" className="text-rose-600 border-rose-300">stored: {data.stored_plan} · expired</Badge>
        )}
        {data.featured_effective
          ? <Badge className="bg-amber-500 hover:bg-amber-500"><Star className="h-3 w-3 mr-1" />Featured</Badge>
          : data.featured && <Badge variant="outline">Featured (not effective)</Badge>}
        {data.verified && <Badge variant="secondary" className="bg-sky-100 text-sky-700"><BadgeCheck className="h-3 w-3 mr-1" />Verified</Badge>}
        <Badge variant="outline" className="capitalize">{data.status}</Badge>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 text-xs text-muted-foreground">
        <div className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" />Plan expires: {fmt(data.plan_expires_at)}</div>
        <div className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" />Featured ends: {fmt(data.featured_ends_at)}</div>
      </div>

      <div className="flex flex-wrap gap-2">
        {canAssignPlan && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPlanDlg(true)}><Package className="h-3 w-3 mr-1" />Change plan</Button>}
        {canAssignPlan && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setGrantDlg(true)}><Gift className="h-3 w-3 mr-1" />Grant temporary access</Button>}
        {canFeature && (data.featured
          ? <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => run(() => (supabase as any).rpc("admin_set_business_featured", { _business_id: businessId, _featured: false, _reason: "Removed by staff" }), "Featured removed")}><StarOff className="h-3 w-3 mr-1" />Remove featured</Button>
          : <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setFeatureDlg(true)}><Star className="h-3 w-3 mr-1" />Feature</Button>)}
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Effective entitlements</div>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(data.entitlements || {}).map(([k, v]) => (
            <span key={k} className="text-[11px] px-2 py-0.5 rounded bg-muted">
              {FEATURE_LABELS[k as FeatureKey] || k}: <strong>{String(v)}</strong>
            </span>
          ))}
        </div>
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
          Overrides ({activeOverrides.length} active)
        </div>
        {(data.overrides || []).length === 0 ? (
          <p className="text-xs text-muted-foreground">No manual grants.</p>
        ) : (
          <ul className="space-y-1">
            {data.overrides.map((o) => {
              const expired = o.expires_at && new Date(o.expires_at) <= new Date();
              return (
                <li key={o.id} className="flex items-start justify-between gap-2 text-xs rounded-md bg-muted/50 p-2">
                  <span>
                    <strong>{FEATURE_LABELS[o.feature_key as FeatureKey] || o.feature_key}</strong> = {String(o.value)}
                    {" · "}{o.expires_at ? `until ${fmt(o.expires_at)}` : "ongoing"}
                    {o.revoked_at ? " · revoked" : expired ? " · expired" : ""}
                    {o.reason && <span className="block text-muted-foreground">{o.reason}</span>}
                  </span>
                  {!o.revoked_at && canAssignPlan && (
                    <Button size="sm" variant="ghost" className="h-6 text-[11px]" disabled={busy}
                      onClick={() => run(() => (supabase as any).rpc("admin_revoke_business_entitlement", { _override_id: o.id, _reason: "Revoked from admin panel" }), "Override revoked")}>
                      <Undo2 className="h-3 w-3 mr-1" />Revoke
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">History</div>
        {(data.history || []).length === 0 ? (
          <p className="text-xs text-muted-foreground">No commercial changes recorded.</p>
        ) : (
          <ul className="space-y-1 text-xs text-muted-foreground max-h-48 overflow-y-auto">
            {data.history.map((h) => (
              <li key={h.id}>
                {new Date(h.created_at).toLocaleString()} — <strong>{h.action}</strong>
                {h.previous_plan || h.new_plan ? ` (${h.previous_plan || "—"} → ${h.new_plan || "—"})` : ""}
                {h.reason ? ` · ${h.reason}` : ""}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Change plan */}
      <Dialog open={planDlg} onOpenChange={setPlanDlg}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change plan</DialogTitle>
            <DialogDescription>
              Downgrades never delete data: media, deals, inquiries and analytics history are retained; only new
              commercial capability is gated.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Plan</Label>
              <Select value={plan} onValueChange={setPlan}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="premium">Premium</SelectItem>
                  <SelectItem value="featured">Featured (legacy)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Expires (optional — blank means ongoing)</Label>
              <Input type="date" value={planExpires} onChange={(e) => setPlanExpires(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Reason</Label>
              <Textarea rows={2} value={planReason} onChange={(e) => setPlanReason(e.target.value)} placeholder="Launch promotion, signed agreement, downgrade request…" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPlanDlg(false)}>Cancel</Button>
            <Button disabled={busy} onClick={async () => {
              await run(() => (supabase as any).rpc("admin_set_business_plan", {
                _business_id: businessId, _plan: plan,
                _expires_at: planExpires ? iso(planExpires) : null, _reason: planReason || null,
              }), "Plan updated");
              setPlanDlg(false);
            }}>Apply plan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Temporary entitlement */}
      <Dialog open={grantDlg} onOpenChange={setGrantDlg}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Grant temporary access</DialogTitle>
            <DialogDescription>
              Grants a single capability without changing the plan. Complimentary access needs no subscription record.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Capability</Label>
              <Select value={grantKey} onValueChange={setGrantKey}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {GRANTABLE.map((g) => <SelectItem key={g.key} value={g.key}>{FEATURE_LABELS[g.key]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Expires</Label>
              <Input type="date" value={grantExpires} onChange={(e) => setGrantExpires(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Reason (required)</Label>
              <Textarea rows={2} value={grantReason} onChange={(e) => setGrantReason(e.target.value)} placeholder="30-day complimentary trial agreed with owner" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setGrantDlg(false)}>Cancel</Button>
            <Button disabled={busy} onClick={async () => {
              const g = GRANTABLE.find((x) => x.key === grantKey)!;
              await run(() => (supabase as any).rpc("admin_grant_business_entitlement", {
                _business_id: businessId, _feature_key: g.key, _value: g.value,
                _expires_at: grantExpires ? iso(grantExpires) : null, _reason: grantReason,
              }), "Temporary access granted");
              setGrantDlg(false);
            }}>Grant</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Feature */}
      <Dialog open={featureDlg} onOpenChange={setFeatureDlg}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Feature this listing</DialogTitle>
            <DialogDescription>
              Featured is labelled merchandising only. It never changes verification and never alters organic search ranking.
              It stops automatically at the end date, and suspended or archived listings are never promoted.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Ends (optional)</Label>
              <Input type="date" value={featEnds} onChange={(e) => setFeatEnds(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Reason</Label>
              <Textarea rows={2} value={featReason} onChange={(e) => setFeatReason(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setFeatureDlg(false)}>Cancel</Button>
            <Button disabled={busy} onClick={async () => {
              await run(() => (supabase as any).rpc("admin_set_business_featured", {
                _business_id: businessId, _featured: true,
                _ends_at: featEnds ? iso(featEnds) : null, _reason: featReason || null, _source: "admin",
              }), "Listing featured");
              setFeatureDlg(false);
            }}>Feature</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
