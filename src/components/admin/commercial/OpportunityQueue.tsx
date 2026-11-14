import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Award, Flame, PhoneCall, RefreshCw, Star, Ticket } from "lucide-react";
import {
  ACTIVITY_KINDS, COMMERCIAL_POLICY, OPPORTUNITY_STATUS_LABELS, SCORE_GROUPS,
  TIER_STYLES, dateOnly, type Opportunity, type OpportunityStatus,
} from "@/lib/directory/commercial";

const ANY = "__any__";

/**
 * Sales queue. Every row is a real published listing scored 0–100 from
 * measured directory demand — never a guess. The score breakdown is always
 * visible so a salesperson can explain *why* they are calling.
 */
export default function OpportunityQueue() {
  const [rows, setRows] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tier, setTier] = useState(ANY);
  const [status, setStatus] = useState(ANY);
  const [plan, setPlan] = useState(ANY);
  const [q, setQ] = useState("");

  const [active, setActive] = useState<Opportunity | null>(null);
  const [dialog, setDialog] = useState<"activity" | "founding" | "comp" | "featured" | null>(null);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<string>("call");
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [compKind, setCompKind] = useState("premium");
  const [compDays, setCompDays] = useState("30");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error } = await (supabase as any).rpc("admin_directory_opportunities", {
      _days: 30, _limit: 100,
      _tier: tier === ANY ? null : tier,
      _status: status === ANY ? null : status,
      _plan: plan === ANY ? null : plan,
    });
    if (error) setError(error.message);
    setRows((data as Opportunity[]) ?? []);
    setLoading(false);
  }, [tier, status, plan]);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) =>
      [r.name, r.city, r.category].some((v) => (v ?? "").toLowerCase().includes(needle)));
  }, [rows, q]);

  const run = async (fn: () => Promise<any>, ok: string) => {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) { toast.error(error.message); return false; }
    toast.success(ok);
    setDialog(null); setNote(""); setOutcome(""); setReason(""); setFollowUp("");
    await load();
    return true;
  };

  const setOppStatus = (o: Opportunity, next: OpportunityStatus) =>
    run(() => (supabase as any).rpc("admin_set_opportunity_status", {
      _business_id: o.id, _status: next,
    }), `Marked ${OPPORTUNITY_STATUS_LABELS[next].toLowerCase()}`);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[180px] flex-1">
          <Label className="text-xs">Search</Label>
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Business, city or category" />
        </div>
        <div>
          <Label className="text-xs">Tier</Label>
          <Select value={tier} onValueChange={setTier}>
            <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>All tiers</SelectItem>
              <SelectItem value="HOT">Hot</SelectItem>
              <SelectItem value="WARM">Warm</SelectItem>
              <SelectItem value="COLD">Cold</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Stage</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>All stages</SelectItem>
              {Object.entries(OPPORTUNITY_STATUS_LABELS).map(([v, l]) => (
                <SelectItem key={v} value={v}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Plan</Label>
          <Select value={plan} onValueChange={setPlan}>
            <SelectTrigger className="w-[130px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>All plans</SelectItem>
              <SelectItem value="free">Free</SelectItem>
              <SelectItem value="premium">Premium</SelectItem>
              <SelectItem value="featured">Featured</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />Refresh
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-800">
          Could not load the sales queue: {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-xl" />)}</div>
      ) : visible.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">
          No listings match these filters. Opportunity scores are built from real directory activity, so a brand-new
          market can legitimately be empty until traffic accumulates.
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {visible.map((o) => {
            const inv = o.featured_inventory;
            return (
              <Card key={o.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold truncate">{o.name}</span>
                        <Badge variant="outline" className={TIER_STYLES[o.tier]}>
                          {o.tier === "HOT" && <Flame className="h-3 w-3 mr-1" />}{o.tier} · {o.score}
                        </Badge>
                        <Badge variant="secondary" className="capitalize">{o.plan}</Badge>
                        {o.featured && <Badge className="bg-amber-500 hover:bg-amber-500"><Star className="h-3 w-3 mr-1" />Featured</Badge>}
                        {o.founding && <Badge variant="outline" className="border-emerald-500/40 text-emerald-700"><Award className="h-3 w-3 mr-1" />Founding</Badge>}
                        {!o.owner_id && <Badge variant="outline">Unclaimed</Badge>}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {[o.category, o.city, o.state].filter(Boolean).join(" · ")}
                        {o.last_contact_at && ` · last contact ${dateOnly(o.last_contact_at)}`}
                        {o.next_follow_up_at && ` · follow up ${dateOnly(o.next_follow_up_at)}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select value={o.status} onValueChange={(v) => setOppStatus(o, v as OpportunityStatus)}>
                        <SelectTrigger className="h-8 w-[150px] text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(OPPORTUNITY_STATUS_LABELS).map(([v, l]) => (
                            <SelectItem key={v} value={v}>{l}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/admin/directory?business=${o.id}`}>Open</Link>
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-4">
                    {SCORE_GROUPS.map((g) => (
                      <div key={g.key} title={g.why}>
                        <div className="flex justify-between text-[11px] text-muted-foreground">
                          <span>{g.label}</span><span>{o.groups?.[g.key] ?? 0}/{g.max}</span>
                        </div>
                        <Progress value={((o.groups?.[g.key] ?? 0) / g.max) * 100} className="h-1.5 mt-1" />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(o.drivers ?? []).map((d, i) => (
                      <span key={i} className="text-[11px] px-2 py-0.5 rounded bg-muted">{d}</span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" className="h-7 text-xs"
                      onClick={() => { setActive(o); setDialog("activity"); }}>
                      <PhoneCall className="h-3 w-3 mr-1" />Log outreach
                    </Button>
                    {!o.founding && (
                      <Button size="sm" variant="outline" className="h-7 text-xs"
                        onClick={() => { setActive(o); setDialog("founding"); }}>
                        <Award className="h-3 w-3 mr-1" />Enrol as founding
                      </Button>
                    )}
                    <Button size="sm" variant="outline" className="h-7 text-xs"
                      onClick={() => { setActive(o); setDialog("comp"); }}>
                      <Ticket className="h-3 w-3 mr-1" />Complimentary access
                    </Button>
                    <span className="text-[11px] text-muted-foreground">
                      {inv?.market_exists && inv?.sellable
                        ? inv.available > 0
                          ? `${inv.available} of ${inv.capacity} Featured positions open in this market`
                          : `Featured sold out here${inv.next_availability ? ` — next opening ${dateOnly(inv.next_availability)}` : ""}`
                        : "Featured inventory not yet opened for this market"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Log outreach */}
      <Dialog open={dialog === "activity"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log outreach — {active?.name}</DialogTitle>
            <DialogDescription>Recorded against this listing and written to the audit trail.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Type</Label>
              <Select value={kind} onValueChange={setKind}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ACTIVITY_KINDS.map((k) => <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label className="text-xs">Notes</Label>
              <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Outcome</Label>
              <Input value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Interested in Featured for Diwali" /></div>
            <div className="space-y-1.5"><Label className="text-xs">Next follow-up</Label>
              <Input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialog(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => active && run(() => (supabase as any).rpc("admin_log_opportunity_activity", {
              _business_id: active.id, _kind: kind, _note: note || null, _outcome: outcome || null,
              _contacted_at: new Date().toISOString(),
              _follow_up_at: followUp ? new Date(followUp).toISOString() : null,
            }), "Outreach logged")}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Founding enrolment */}
      <Dialog open={dialog === "founding"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enrol {active?.name} in the Founding Business programme</DialogTitle>
            <DialogDescription>{COMMERCIAL_POLICY.founding}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label className="text-xs">Founding offer</Label>
              <Select value={compKind} onValueChange={setCompKind}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="founding_premium_monthly">Founding Premium — monthly</SelectItem>
                  <SelectItem value="founding_premium_annual">Founding Premium — annual</SelectItem>
                  <SelectItem value="founding_featured_first">Founding Featured — first campaign</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label className="text-xs">Reason</Label>
              <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Signed founding agreement" /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialog(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => active && run(() => (supabase as any).rpc("admin_enroll_founding_business", {
              _business_id: active.id,
              _offer_code: compKind.startsWith("founding_") ? compKind : null,
              _reason: reason || null,
            }), "Enrolled as a Founding Business")}>Enrol</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complimentary access */}
      <Dialog open={dialog === "comp"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Grant complimentary access — {active?.name}</DialogTitle>
            <DialogDescription>{COMMERCIAL_POLICY.complimentary}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5"><Label className="text-xs">What to grant</Label>
              <Select value={compKind} onValueChange={setCompKind}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="premium">Premium plan</SelectItem>
                  <SelectItem value="featured">Featured campaign (uses a real position)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label className="text-xs">Days</Label>
              <Input type="number" min={1} max={365} value={compDays} onChange={(e) => setCompDays(e.target.value)} /></div>
            <div className="space-y-1.5"><Label className="text-xs">Reason (required)</Label>
              <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialog(null)}>Cancel</Button>
            <Button disabled={busy || !reason.trim()} onClick={() => active && run(() => (supabase as any).rpc("admin_grant_complimentary_access", {
              _business_id: active.id, _kind: compKind === "featured" ? "featured" : "premium",
              _days: Number(compDays) || 30, _reason: reason,
            }), "Complimentary access granted")}>Grant</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
