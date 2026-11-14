/**
 * DesiHerald Reels — R9 activation center (staff only).
 *
 * The pilot gate is server-authored: `reels_pilot_readiness` computes every
 * metric, compares it against the centrally configured targets and returns the
 * verdict. This component renders that result and never derives readiness of
 * its own. Prospect, outreach and invitation data are equally server-gated.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Loader2, RefreshCw, Users, Film, MapPin, Layers, AlertTriangle, CheckCircle2,
  Circle, HelpCircle, Send, Plus, Copy, Trash2, Ban,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  reelsActivation, activationError, invitationUrl, PROSPECT_STAGES, STAGE_LABEL,
  type PilotReadiness, type Prospect, type Invitation, type SupplyGaps, type Criterion,
} from "@/lib/reels/activation";

const STATUS_TONE: Record<string, string> = {
  PASS: "bg-emerald-600 text-primary-foreground",
  "NOT READY": "bg-amber-500 text-primary-foreground",
  BLOCKED: "bg-destructive text-destructive-foreground",
  "NOT ENOUGH DATA": "bg-muted text-muted-foreground",
};

const VERDICT_TONE: Record<string, string> = {
  "PILOT GO": "border-emerald-600/50 text-emerald-600",
  "CONDITIONAL PILOT GO": "border-amber-500/50 text-amber-600",
  "NO-GO": "border-destructive/50 text-destructive",
};

const StatusIcon = ({ status }: { status: string }) =>
  status === "PASS" ? <CheckCircle2 className="h-3.5 w-3.5" />
    : status === "BLOCKED" ? <AlertTriangle className="h-3.5 w-3.5" />
      : status === "NOT ENOUGH DATA" ? <HelpCircle className="h-3.5 w-3.5" />
        : <Circle className="h-3.5 w-3.5" />;

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Film; label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs font-medium">{label}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

const fmt = (v: number | string | null | undefined) =>
  v === null || v === undefined ? "—" : typeof v === "number" ? String(v) : v;

export default function ReelsActivationCenter() {
  const { toast } = useToast();
  const [readiness, setReadiness] = useState<PilotReadiness | null>(null);
  const [gaps, setGaps] = useState<SupplyGaps | null>(null);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [stage, setStage] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState<Prospect | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [outreachFor, setOutreachFor] = useState<Prospect | null>(null);
  const [outreach, setOutreach] = useState<{ channel: string; status: string; notes: string; next_action: string }>({
    channel: "email", status: "sent", notes: "", next_action: "",
  });

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [r, g, p, i] = await Promise.all([
        reelsActivation.readiness(),
        reelsActivation.supplyGaps(10),
        reelsActivation.prospects(stage === "all" ? undefined : stage),
        reelsActivation.invitations(),
      ]);
      setReadiness(r); setGaps(g); setProspects(p ?? []); setInvites(i ?? []);
    } catch (e) {
      setError(activationError(e));
    } finally { setLoading(false); }
  }, [stage]);

  useEffect(() => { void load(); }, [load]);

  const grouped = useMemo(() => {
    const out = new Map<string, Criterion[]>();
    (readiness?.criteria ?? []).forEach((c) => {
      out.set(c.group, [...(out.get(c.group) ?? []), c]);
    });
    return [...out.entries()];
  }, [readiness]);

  const openProspect = (p: Prospect | null) => {
    setEditing(p); setCreating(!p);
    setForm(p ? {
      display_name: p.display_name, organization: p.organization ?? "", kind: p.kind,
      city: p.city ?? "", state: p.state ?? "", category: p.category ?? "",
      contact_email: p.contact_email ?? "", contact_phone: p.contact_phone ?? "",
      notes: p.notes ?? "", next_action: p.next_action ?? "", stage: p.stage,
    } : { display_name: "", organization: "", kind: "business", city: "", state: "", category: "", contact_email: "", contact_phone: "", notes: "", next_action: "", stage: "prospect" });
  };

  const saveProspect = async () => {
    setSaving(true);
    try {
      await reelsActivation.upsertProspect(form, editing?.id);
      toast({ title: creating ? "Prospect added" : "Prospect updated" });
      setEditing(null); setCreating(false); await load();
    } catch (e) {
      toast({ title: "Couldn’t save", description: activationError(e), variant: "destructive" });
    } finally { setSaving(false); }
  };

  const saveOutreach = async () => {
    if (!outreachFor) return;
    setSaving(true);
    try {
      await reelsActivation.logOutreach({
        prospectId: outreachFor.id, channel: outreach.channel, status: outreach.status,
        notes: outreach.notes || undefined, nextAction: outreach.next_action || undefined,
      });
      toast({ title: "Outreach logged" });
      setOutreachFor(null); setOutreach({ channel: "email", status: "sent", notes: "", next_action: "" });
      await load();
    } catch (e) {
      toast({ title: "Couldn’t log outreach", description: activationError(e), variant: "destructive" });
    } finally { setSaving(false); }
  };

  const invite = async (p: Prospect) => {
    try {
      const res = await reelsActivation.createInvitation({ prospectId: p.id, name: p.display_name, email: p.contact_email ?? undefined });
      await navigator.clipboard.writeText(invitationUrl(res.token)).catch(() => undefined);
      toast({ title: "Invitation created", description: "The single-use link has been copied to your clipboard." });
      await load();
    } catch (e) {
      toast({ title: "Couldn’t invite", description: activationError(e), variant: "destructive" });
    }
  };

  const remove = async (p: Prospect) => {
    try { await reelsActivation.deleteProspect(p.id); await load(); }
    catch (e) { toast({ title: "Couldn’t delete", description: activationError(e), variant: "destructive" }); }
  };

  if (loading) return <div className="grid gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>;
  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!readiness) return null;

  const s = readiness.supply, c = readiness.creators, m = readiness.pilot_market, ops = readiness.operations;

  return (
    <div className="space-y-6">
      <Card className={VERDICT_TONE[readiness.verdict]?.split(" ")[0]}>
        <CardHeader className="pb-3">
          <CardTitle className="flex flex-wrap items-center gap-2 text-base">
            Pilot readiness
            <Badge variant="outline" className={VERDICT_TONE[readiness.verdict]}>{readiness.verdict}</Badge>
            <Button size="sm" variant="ghost" onClick={() => void load()}>
              <RefreshCw className="mr-1 h-3.5 w-3.5" />Refresh
            </Button>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Computed on the server from real production data against the configured pilot targets. A technically working
            product is not a pilot: supply, creator diversity and operations all have to hold.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={Film} label="Approved Reels" value={s.approved} hint={`${s.quality_passing} pass the quality gate`} />
          <Stat icon={Send} label="Published last 7 days" value={s.last_7d} hint={`${s.prior_7d} in the prior 7 days`} />
          <Stat icon={Users} label="Creators active (30d)" value={c.active_30d} hint={`${c.repeat_2} repeat · ${c.external} external`} />
          <Stat icon={MapPin} label={`Pilot market${m.city ? `: ${m.city}` : ""}`} value={m.approved}
            hint={m.city ? `${m.creators} creator(s)` : `Strongest: ${m.strongest_city ?? "none"} (${m.strongest_approved})`} />
        </CardContent>
      </Card>

      <Tabs defaultValue="gate">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="gate">Pilot gate</TabsTrigger>
          <TabsTrigger value="pipeline">Creator pipeline</TabsTrigger>
          <TabsTrigger value="gaps">Supply gaps</TabsTrigger>
          <TabsTrigger value="coverage">Coverage & operations</TabsTrigger>
        </TabsList>

        {/* ---------------------------------------------------------- gate */}
        <TabsContent value="gate" className="mt-4 space-y-4">
          {grouped.map(([group, items]) => (
            <Card key={group}>
              <CardHeader className="pb-2"><CardTitle className="text-base">{group}</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {items.map((cr) => (
                  <div key={cr.key} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0">
                    <div>
                      <p className="text-sm font-medium">{cr.label}</p>
                      {cr.note && <p className="text-xs text-muted-foreground">{cr.note}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm tabular-nums text-muted-foreground">
                        {fmt(cr.actual)} <span className="opacity-60">/ target {fmt(cr.target)}</span>
                      </span>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_TONE[cr.status] ?? "bg-muted"}`}>
                        <StatusIcon status={cr.status} />{cr.status}
                      </span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
          {readiness.quality_issues.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Quality gate exceptions</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Internal operations only — never a public ranking signal. Use it to coach creators, not to rank them.
                </p>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                {readiness.quality_issues.map((q) => (
                  <div key={q.id} className="flex justify-between gap-3 border-b py-1.5 last:border-0">
                    <span className="font-medium">{q.title}</span>
                    <span className="text-xs text-muted-foreground">{q.issues.join(", ")}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ------------------------------------------------------ pipeline */}
        <TabsContent value="pipeline" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Activation funnel</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
              {PROSPECT_STAGES.filter((st) => st.value !== "declined").map((st) => (
                <div key={st.value} className="rounded-lg border p-2 text-center">
                  <p className="text-xl font-semibold tabular-nums">{readiness.funnel[st.value] ?? 0}</p>
                  <p className="text-[11px] text-muted-foreground">{st.label}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 pb-2">
              <CardTitle className="text-base">Creator prospects</CardTitle>
              <div className="flex items-center gap-2">
                <Select value={stage} onValueChange={setStage}>
                  <SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All stages</SelectItem>
                    {PROSPECT_STAGES.map((st) => <SelectItem key={st.value} value={st.value}>{st.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button size="sm" onClick={() => openProspect(null)}><Plus className="mr-1 h-3.5 w-3.5" />Add prospect</Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {prospects.length === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">
                  No prospects yet. Start with people already inside DesiHerald — verified business owners, deal merchants,
                  event organizers and newsroom staff are the fastest to activate.
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase text-muted-foreground">
                      <th className="py-2 pr-3">Prospect</th><th className="py-2 pr-3">Market</th>
                      <th className="py-2 pr-3">Category</th><th className="py-2 pr-3">Stage</th>
                      <th className="py-2 pr-3">Approved</th><th className="py-2 pr-3">Last outreach</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prospects.map((p) => (
                      <tr key={p.id} className="border-t">
                        <td className="py-2 pr-3">
                          <p className="font-medium">{p.display_name}</p>
                          <p className="text-xs text-muted-foreground">{p.organization ?? p.kind}</p>
                        </td>
                        <td className="py-2 pr-3">{p.city ? `${p.city}${p.state ? `, ${p.state}` : ""}` : "—"}</td>
                        <td className="py-2 pr-3">{p.category ?? "—"}</td>
                        <td className="py-2 pr-3"><Badge variant="secondary">{STAGE_LABEL[p.stage] ?? p.stage}</Badge></td>
                        <td className="py-2 pr-3 tabular-nums">{p.approved_reels}</td>
                        <td className="py-2 pr-3 text-xs text-muted-foreground">
                          {p.last_outreach_at ? new Date(p.last_outreach_at).toLocaleDateString() : "never"}
                        </td>
                        <td className="py-2">
                          <div className="flex flex-wrap gap-1">
                            <Button size="sm" variant="outline" onClick={() => openProspect(p)}>Edit</Button>
                            <Button size="sm" variant="outline" onClick={() => setOutreachFor(p)}>Log outreach</Button>
                            <Button size="sm" variant="outline" onClick={() => void invite(p)}>
                              <Send className="mr-1 h-3 w-3" />Invite
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => void remove(p)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Invitations</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              {invites.length === 0 ? (
                <p className="py-4 text-sm text-muted-foreground">No invitations issued yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase text-muted-foreground">
                      <th className="py-2 pr-3">Invitee</th><th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Expires</th><th className="py-2">Link</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invites.map((i) => (
                      <tr key={i.id} className="border-t">
                        <td className="py-2 pr-3">
                          <p className="font-medium">{i.invited_name}</p>
                          <p className="text-xs text-muted-foreground">{i.prospect_name ?? i.invited_email ?? "—"}</p>
                        </td>
                        <td className="py-2 pr-3"><Badge variant="secondary">{i.status}</Badge></td>
                        <td className="py-2 pr-3 text-xs text-muted-foreground">{new Date(i.expires_at).toLocaleDateString()}</td>
                        <td className="py-2">
                          <div className="flex gap-1">
                            <Button size="sm" variant="outline"
                              onClick={() => { void navigator.clipboard.writeText(invitationUrl(i.token)); toast({ title: "Link copied" }); }}>
                              <Copy className="mr-1 h-3 w-3" />Copy
                            </Button>
                            {i.status === "pending" && (
                              <Button size="sm" variant="ghost"
                                onClick={async () => { await reelsActivation.revokeInvitation(i.id); await load(); }}>
                                <Ban className="mr-1 h-3 w-3" />Revoke
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------------------------------------------------- gaps */}
        <TabsContent value="gaps" className="mt-4 grid gap-4 lg:grid-cols-2">
          {[
            { title: "Upcoming events without a Reel", rows: (gaps?.events ?? []).map((e) => ({ id: e.id, a: e.title, b: `${e.city ?? "—"} · ${new Date(e.starts_at).toLocaleDateString()}` })) },
            { title: "Active deals without a Reel", rows: (gaps?.deals ?? []).map((d) => ({ id: d.id, a: d.title, b: d.city ?? "—" })) },
            { title: "Verified businesses without a Reel", rows: (gaps?.businesses ?? []).map((b) => ({ id: b.id, a: b.name, b: `${b.city ?? "—"}${b.state ? `, ${b.state}` : ""}` })) },
            { title: "Recent stories without a Reel", rows: (gaps?.news ?? []).map((n) => ({ id: n.id, a: n.title, b: n.published_at ? new Date(n.published_at).toLocaleDateString() : "—" })) },
          ].map((panel) => (
            <Card key={panel.title}>
              <CardHeader className="pb-2"><CardTitle className="text-base">{panel.title}</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                {panel.rows.length === 0 ? (
                  <p className="text-muted-foreground">Nothing waiting here.</p>
                ) : panel.rows.map((r) => (
                  <div key={r.id} className="flex justify-between gap-3 border-b py-1.5 last:border-0">
                    <span className="truncate">{r.a}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{r.b}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* ------------------------------------------------------ coverage */}
        <TabsContent value="coverage" className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Layers className="h-4 w-4" />Categories</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              {readiness.categories.length === 0 ? <p className="text-muted-foreground">No approved Reels yet.</p> :
                readiness.categories.map((cat) => (
                  <div key={cat.category} className="flex justify-between border-b py-1.5 last:border-0">
                    <span>{cat.category}</span>
                    <span className="tabular-nums text-muted-foreground">{cat.approved} approved · {cat.last_7d} last 7d</span>
                  </div>
                ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><MapPin className="h-4 w-4" />Markets</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              {readiness.markets.map((mk) => (
                <div key={`${mk.city}-${mk.state}`} className="flex justify-between border-b py-1.5 last:border-0">
                  <span>{mk.city}{mk.state && mk.state !== "--" ? `, ${mk.state}` : ""}</span>
                  <span className="tabular-nums text-muted-foreground">{mk.approved} approved · {mk.creators} creator(s)</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Supply concentration</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>Top creator share: {readiness.concentration.top_creator_share ?? "—"}%</p>
              <p>Top three creators: {readiness.concentration.top3_creator_share ?? "—"}%</p>
              <p>Staff/editorial Reels: {readiness.concentration.staff_reels} · external: {readiness.concentration.external_reels}</p>
              <p className="text-xs text-muted-foreground">
                A high staff share means DesiHerald is producing the feed, not a creator ecosystem.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Operations & commercial</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>{ops.pending} pending review · oldest {ops.oldest_pending_hours ?? "—"}h</p>
              <p>{ops.reviewed_last_7d} reviewed in the last 7 days · average {ops.avg_review_hours ?? "not enough data"}h</p>
              <p>{ops.open_reports} open report(s) · oldest {ops.oldest_open_report_hours ?? "—"}h</p>
              <p className="pt-1">
                {readiness.commercial.requests} promotion request(s) · {readiness.commercial.active} active placement(s) ·
                {" "}{readiness.commercial.sponsored_share ?? "—"}% of the feed
              </p>
              <p className="text-xs text-muted-foreground">
                Owners — moderation: {readiness.settings.moderation_owner ?? "UNASSIGNED"} · commercial:{" "}
                {readiness.settings.commercial_owner ?? "UNASSIGNED"} · escalation:{" "}
                {readiness.settings.escalation_owner ?? "UNASSIGNED"}
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* prospect editor */}
      <Dialog open={editing !== null || creating} onOpenChange={(o) => { if (!o) { setEditing(null); setCreating(false); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{creating ? "Add creator prospect" : "Edit prospect"}</DialogTitle>
            <DialogDescription>Store only what outreach needs. No sensitive personal data.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {([
              ["display_name", "Name"], ["organization", "Organization"], ["city", "City"], ["state", "State"],
              ["category", "Category"], ["contact_email", "Email"], ["contact_phone", "Phone"], ["next_action", "Next action"],
            ] as const).map(([key, label]) => (
              <div key={key} className={key === "next_action" ? "sm:col-span-2" : ""}>
                <Label className="text-xs">{label}</Label>
                <Input value={form[key] ?? ""} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
              </div>
            ))}
            <div>
              <Label className="text-xs">Kind</Label>
              <Select value={form.kind ?? "business"} onValueChange={(v) => setForm((f) => ({ ...f, kind: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["business", "restaurant", "event_organizer", "community_group", "journalist", "influencer", "editorial"].map((k) => (
                    <SelectItem key={k} value={k}>{k.replace("_", " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Stage</Label>
              <Select value={form.stage ?? "prospect"} onValueChange={(v) => setForm((f) => ({ ...f, stage: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PROSPECT_STAGES.map((st) => <SelectItem key={st.value} value={st.value}>{st.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs">Notes</Label>
              <Textarea rows={3} value={form.notes ?? ""} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => void saveProspect()} disabled={saving}>
              {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* outreach logger */}
      <Dialog open={outreachFor !== null} onOpenChange={(o) => { if (!o) setOutreachFor(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Log outreach</DialogTitle>
            <DialogDescription>{outreachFor?.display_name}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Channel</Label>
                <Select value={outreach.channel} onValueChange={(v) => setOutreach((o) => ({ ...o, channel: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["email", "phone", "whatsapp", "in_person", "social", "referral"].map((ch) => (
                      <SelectItem key={ch} value={ch}>{ch.replace("_", " ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Outcome</Label>
                <Select value={outreach.status} onValueChange={(v) => setOutreach((o) => ({ ...o, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["sent", "replied", "meeting", "interested", "no_response", "declined"].map((st) => (
                      <SelectItem key={st} value={st}>{st.replace("_", " ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs">Notes</Label>
              <Textarea rows={3} value={outreach.notes} onChange={(e) => setOutreach((o) => ({ ...o, notes: e.target.value }))} />
            </div>
            <div>
              <Label className="text-xs">Next action</Label>
              <Input value={outreach.next_action} onChange={(e) => setOutreach((o) => ({ ...o, next_action: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => void saveOutreach()} disabled={saving}>
              {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}Log
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
