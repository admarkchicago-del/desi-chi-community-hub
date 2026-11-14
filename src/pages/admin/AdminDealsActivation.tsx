import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { toast } from "sonner";
import {
  AlertTriangle, Building2, CheckCircle2, Copy, Link2, Loader2, Mail, Phone, Send, XCircle,
} from "lucide-react";
import {
  useDealsFollowUps, useDealsOverview, useDealsPilotReadiness, useDealsProspects,
  useDealsSupplyGaps, useDealsBusinessDetail,
} from "@/hooks/useDealsActivation";
import {
  activationErrorMessage, inviteBusiness, invitationLink, logOutreach, revokeInvitation,
  setLaunchSettings, upsertProspect, PIPELINE_STAGES, STAGE_LABEL,
  type ActivationStage, type GapRow, type OutreachChannel, type OutreachOutcome, type ProspectRow,
} from "@/lib/deals/activation";

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "—");
const days = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? `${v.toFixed(1)} d` : "—");
const when = (v: unknown) => (typeof v === "string" ? new Date(v).toLocaleDateString() : "—");

/* ---------------------------------------------------------------- shell */

export default function AdminDealsActivation() {
  const [selected, setSelected] = useState<string | null>(null);
  const [bump, setBump] = useState(0);

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Deals Activation Center"
        description="Recruit real Directory businesses into Deals: prospects, outreach, invitations, first-deal activation and pilot readiness — all from live data."
      />

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="overview">Supply overview</TabsTrigger>
          <TabsTrigger value="gaps">Supply gaps</TabsTrigger>
          <TabsTrigger value="pipeline">Prospect pipeline</TabsTrigger>
          <TabsTrigger value="followups">Follow-ups</TabsTrigger>
          <TabsTrigger value="pilot">Pilot readiness</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4"><OverviewPanel key={bump} /></TabsContent>
        <TabsContent value="gaps" className="mt-4"><GapsPanel /></TabsContent>
        <TabsContent value="pipeline" className="mt-4">
          <PipelinePanel key={bump} onOpen={setSelected} />
        </TabsContent>
        <TabsContent value="followups" className="mt-4">
          <FollowUpsPanel key={bump} onOpen={setSelected} />
        </TabsContent>
        <TabsContent value="pilot" className="mt-4"><PilotPanel key={bump} /></TabsContent>
      </Tabs>

      <BusinessDrawer
        businessId={selected}
        onClose={() => setSelected(null)}
        onChanged={() => setBump((b) => b + 1)}
      />
    </div>
  );
}

/* ------------------------------------------------------------- overview */

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="text-2xl font-bold mt-1">{value}</div>
        {hint && <div className="text-xs text-muted-foreground mt-0.5">{hint}</div>}
      </CardContent>
    </Card>
  );
}

function OverviewPanel() {
  const { data, loading, error } = useDealsOverview(30);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error} />;

  const f = data.funnel || {};
  const steps: { label: string; value: number; of?: number }[] = [
    { label: "Identified", value: num(f.identified) },
    { label: "Qualified", value: num(f.qualified), of: num(f.identified) },
    { label: "Contacted", value: num(f.contacted), of: num(f.qualified) },
    { label: "Invited", value: num(f.invited), of: num(f.contacted) },
    { label: "Accepted", value: num(f.accepted), of: num(f.invited) },
    { label: "First deal submitted", value: num(f.first_deal_submitted), of: num(f.accepted) },
    { label: "First deal active", value: num(f.first_deal_active), of: num(f.first_deal_submitted) },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Active deals" value={num(data.supply?.active_deals)} hint="live, test records excluded" />
        <Stat label="Active businesses" value={num(data.supply?.active_businesses)} hint="publishing at least one deal" />
        <Stat label="Invitations pending" value={num(data.invitations?.pending)} />
        <Stat label="Eligible Directory businesses" value={num(f.eligible_businesses)} hint="published businesses" />
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Activation funnel</CardTitle></CardHeader>
        <CardContent className="p-4 pt-0">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {steps.map((s) => (
              <div key={s.label} className="rounded-lg border border-border/60 p-3">
                <div className="text-xs text-muted-foreground">{s.label}</div>
                <div className="text-xl font-bold">{s.value}</div>
                {s.of !== undefined && (
                  <div className="text-[11px] text-muted-foreground">
                    {s.value} of {s.of} previous step · {pct(s.value, s.of)}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="grid sm:grid-cols-4 gap-3 mt-4 text-sm">
            <TimingCell label="Invite → accept" value={days(data.timing?.invite_to_accept_days)} />
            <TimingCell label="Accept → submit" value={days(data.timing?.accept_to_submit_days)} />
            <TimingCell label="Submit → approve" value={days(data.timing?.submit_to_approve_days)} />
            <TimingCell label="Invite → active deal" value={days(data.timing?.invite_to_active_days)} />
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-2 gap-3">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Recently activated</CardTitle></CardHeader>
          <CardContent className="p-4 pt-0">
            {(data.recently_activated || []).length === 0
              ? <Empty text="No business has published a first deal yet." />
              : (
                <ul className="space-y-2 text-sm">
                  {data.recently_activated.map((r) => (
                    <li key={r.business_id} className="flex justify-between gap-3">
                      <span className="truncate">{r.business_name}</span>
                      <span className="text-xs text-muted-foreground">{when(r.first_deal_active_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Post-activation traffic (last {data.window_days} days)</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            {(data.business_performance || []).length === 0
              ? <Empty text="No active publishers yet." />
              : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr><th className="text-left py-1">Business</th><th>Deals</th><th>Impr.</th><th>Views</th><th>Claims</th><th>Redeem</th></tr>
                    </thead>
                    <tbody>
                      {data.business_performance.map((b) => (
                        <tr key={b.business_id} className="border-t border-border/50">
                          <td className="py-1.5 pr-2 truncate max-w-[180px]">{b.business_name}</td>
                          <td className="text-center">{b.active_deals}</td>
                          <td className="text-center">{b.impressions}</td>
                          <td className="text-center">{b.detail_views}</td>
                          <td className="text-center">{b.claims}</td>
                          <td className="text-center">{b.redemptions}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

const TimingCell = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg bg-muted/40 p-3">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className="font-semibold">{value}</div>
  </div>
);

/* ----------------------------------------------------------------- gaps */

function GapsTable({ rows, keyLabel }: { rows: GapRow[]; keyLabel: string }) {
  if (!rows?.length) return <Empty text="No Directory inventory in this dimension yet." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th className="text-left py-1">{keyLabel}</th>
            <th>Directory</th><th>Qualified</th><th>Contacted</th><th>Invited</th>
            <th>Accepted</th><th>Publishers</th><th>Active deals</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-border/50">
              <td className="py-1.5 pr-2">
                {[r.city, r.category].filter(Boolean).join(" · ") || "—"}
                {r.publishers === 0 && r.eligible > 0 && (
                  <Badge variant="outline" className="ml-2 text-[10px] border-amber-500/50 text-amber-600">no supply</Badge>
                )}
              </td>
              <td className="text-center">{r.eligible}</td>
              <td className="text-center">{r.qualified}</td>
              <td className="text-center">{r.contacted}</td>
              <td className="text-center">{r.invited}</td>
              <td className="text-center">{r.accepted}</td>
              <td className="text-center font-semibold">{r.publishers}</td>
              <td className="text-center">{r.active_deals}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GapsPanel() {
  const { data, loading, error } = useDealsSupplyGaps();
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error} />;
  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">By city</CardTitle></CardHeader>
        <CardContent className="p-4 pt-0"><GapsTable rows={data.by_city} keyLabel="City" /></CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">By category</CardTitle></CardHeader>
        <CardContent className="p-4 pt-0"><GapsTable rows={data.by_category} keyLabel="Category" /></CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">City × category (top 40)</CardTitle></CardHeader>
        <CardContent className="p-4 pt-0"><GapsTable rows={data.by_city_category} keyLabel="City · category" /></CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------- pipeline */

function PipelinePanel({ onOpen }: { onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [stage, setStage] = useState<string>("all");
  const [onlyQualified, setOnlyQualified] = useState(false);
  const filters = useMemo(() => ({
    q: q.trim() || null,
    city: city.trim() || null,
    stage: stage === "all" ? null : stage,
    onlyQualified,
    excludeActive: false,
    limit: 60,
  }), [q, city, stage, onlyQualified]);

  const { data, loading, error } = useDealsProspects(filters);

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap gap-2 items-end">
          <div className="min-w-[180px] flex-1">
            <Label className="text-xs">Business name</Label>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Directory" className="mt-1" />
          </div>
          <div className="w-40">
            <Label className="text-xs">City</Label>
            <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Any" className="mt-1" />
          </div>
          <div className="w-48">
            <Label className="text-xs">Stage</Label>
            <Select value={stage} onValueChange={setStage}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All stages</SelectItem>
                {Object.entries(STAGE_LABEL).map(([k, v]) => (
                  <SelectItem key={k} value={k}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <label className="flex items-center gap-2 text-sm pb-2">
            <Checkbox checked={onlyQualified} onCheckedChange={(v) => setOnlyQualified(!!v)} />
            Strong prospects only
          </label>
        </div>

        {loading ? <Loading /> : error ? <ErrorBox message={error} /> : !data?.rows?.length ? (
          <Empty text="No Directory businesses match these filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="text-left py-1">Business</th>
                  <th className="text-left">Why it qualifies</th>
                  <th>Signals</th><th>Active deals</th><th>Stage</th><th>Last contact</th><th />
                </tr>
              </thead>
              <tbody>
                {data.rows.map((p: ProspectRow) => (
                  <tr key={p.id} className="border-t border-border/50 align-top">
                    <td className="py-2 pr-2">
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {[p.city, p.category].filter(Boolean).join(" · ") || "—"}
                      </div>
                    </td>
                    <td className="pr-2">
                      <div className="flex flex-wrap gap-1 max-w-[320px]">
                        {(p.reasons || []).map((r) => (
                          <Badge key={r} variant="secondary" className="text-[10px] font-normal">{r}</Badge>
                        ))}
                      </div>
                    </td>
                    <td className="text-center font-semibold">{p.score}/8</td>
                    <td className="text-center">{p.active_deals}</td>
                    <td className="text-center">
                      {p.stage ? <Badge variant="outline">{STAGE_LABEL[p.stage]}</Badge>
                               : <span className="text-xs text-muted-foreground">not in pipeline</span>}
                    </td>
                    <td className="text-center text-xs text-muted-foreground">{when(p.last_contacted_at)}</td>
                    <td className="text-right">
                      <Button size="sm" variant="outline" onClick={() => onOpen(p.id)}>Open</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-muted-foreground mt-2">
              Showing {data.rows.length} of {data.total}. Signals are transparent Directory facts — they prioritise
              outreach, they do not make the decision.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------ follow-up */

const FOLLOWUP_SECTIONS: { key: string; title: string; hint: string }[] = [
  { key: "due_today", title: "Follow-up due", hint: "Scheduled during outreach" },
  { key: "invitation_stale", title: "Invitation pending too long", hint: "No acceptance yet" },
  { key: "accepted_no_deal", title: "Accepted but no deal started", hint: "Needs a nudge to create the first deal" },
  { key: "draft_not_submitted", title: "Draft never submitted", hint: "Deal drafted but not sent for review" },
  { key: "rejected_awaiting_resubmit", title: "Rejected, awaiting resubmission", hint: "Help them fix and resubmit" },
  { key: "activated_no_active_deal", title: "Activated but nothing live now", hint: "Supply churn risk" },
];

function FollowUpsPanel({ onOpen }: { onOpen: (id: string) => void }) {
  const { data, loading, error } = useDealsFollowUps();
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error} />;

  return (
    <div className="grid lg:grid-cols-2 gap-3">
      {FOLLOWUP_SECTIONS.map((s) => {
        const rows = (Array.isArray(data[s.key]) ? data[s.key] : []) as FollowUpRowLike[];
        return (
          <Card key={s.key}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                {s.title}
                <Badge variant={rows.length ? "default" : "secondary"}>{rows.length}</Badge>
              </CardTitle>
              <p className="text-xs text-muted-foreground">{s.hint}</p>
            </CardHeader>
            <CardContent className="p-4 pt-0">
              {rows.length === 0 ? <Empty text="Nothing queued." /> : (
                <ul className="space-y-1.5 text-sm">
                  {rows.map((r) => (
                    <li key={String(r.business_id)} className="flex items-center justify-between gap-2">
                      <span className="truncate">{r.business_name}</span>
                      <Button size="sm" variant="ghost" onClick={() => onOpen(String(r.business_id))}>Open</Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

type FollowUpRowLike = { business_id: string; business_name: string };

/* ---------------------------------------------------------------- pilot */

const STAGE_COPY: Record<string, string> = {
  internal_testing: "Internal testing",
  supply_building: "Supply building",
  limited_pilot: "Limited pilot",
  public_launch: "Public launch",
};

function PilotPanel() {
  const { data, loading, error, refresh } = useDealsPilotReadiness();
  const [saving, setSaving] = useState(false);

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error} />;

  const changeStage = async (v: string) => {
    setSaving(true);
    try { await setLaunchSettings({ launch_stage: v }); toast.success("Launch stage updated"); refresh(); }
    catch (e) { toast.error(activationErrorMessage(e, "Could not update the launch stage.")); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Deals launch stage</div>
            <div className="text-xl font-bold">{STAGE_COPY[data.launch_stage] ?? data.launch_stage}</div>
          </div>
          <div className="flex items-center gap-3">
            <Badge
              className={data.ready ? "bg-emerald-600 hover:bg-emerald-600" : "bg-amber-600 hover:bg-amber-600"}
            >
              {data.ready ? "PILOT GATE: READY" : "PILOT GATE: NOT READY"}
            </Badge>
            <Select value={data.launch_stage} onValueChange={changeStage} disabled={saving}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(STAGE_COPY).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Gates (current / target)</CardTitle></CardHeader>
        <CardContent className="p-4 pt-0">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {data.gates.map((g) => (
              <div key={g.key} className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2">
                <div className="text-sm">{g.label}</div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold tabular-nums">{g.actual} / {g.target}</span>
                  {g.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        : <XCircle className="h-4 w-4 text-amber-600" />}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">{data.exclusion_rule}</p>
        </CardContent>
      </Card>

      <PilotTargetsForm current={data.targets} onSaved={refresh} />
    </div>
  );
}

function PilotTargetsForm({ current, onSaved }: { current: Record<string, number>; onSaved: () => void }) {
  const [form, setForm] = useState({
    target_active_deals: String(current.active_deals ?? 25),
    target_active_businesses: String(current.active_businesses ?? 10),
    target_categories: String(current.categories ?? 5),
    target_cities: String(current.cities ?? 3),
    target_image_coverage: String(current.image_coverage ?? 90),
    max_single_business_share: String(current.max_single_business_share ?? 20),
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await setLaunchSettings(Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, Number(v)]).filter(([, v]) => Number.isFinite(v as number)),
      ));
      toast.success("Pilot targets updated");
      onSaved();
    } catch (e) { toast.error(activationErrorMessage(e, "Could not save the targets.")); }
    finally { setSaving(false); }
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base">Pilot targets</CardTitle></CardHeader>
      <CardContent className="p-4 pt-0 space-y-3">
        <div className="grid sm:grid-cols-3 gap-3">
          {Object.entries(form).map(([k, v]) => (
            <div key={k}>
              <Label className="text-xs">{k.replace(/^target_/, "").replace(/_/g, " ")}</Label>
              <Input
                className="mt-1" inputMode="numeric" value={v}
                onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save targets"}</Button>
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------- drawer */

function BusinessDrawer({
  businessId, onClose, onChanged,
}: { businessId: string | null; onClose: () => void; onChanged: () => void }) {
  const { data, loading, refresh } = useDealsBusinessDetail(businessId);
  const [channel, setChannel] = useState<OutreachChannel>("phone");
  const [outcome, setOutcome] = useState<OutreachOutcome>("reached");
  const [note, setNote] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const act = async (fn: () => Promise<unknown>, ok: string, fallback: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); await refresh(); onChanged(); }
    catch (e) { toast.error(activationErrorMessage(e, fallback)); }
    finally { setBusy(false); }
  };

  const biz = data?.business;
  const act_ = data?.activation;

  return (
    <Sheet open={!!businessId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Building2 className="h-4 w-4" /> {biz?.name ?? "Business"}
          </SheetTitle>
        </SheetHeader>

        {loading || !data ? <Loading /> : (
          <div className="mt-4 space-y-5 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{act_?.stage ? STAGE_LABEL[act_.stage as ActivationStage] : "Not in pipeline"}</Badge>
              {biz?.verified && <Badge variant="secondary">Verified</Badge>}
              {biz?.phone && <Badge variant="secondary" className="gap-1"><Phone className="h-3 w-3" />{biz.phone}</Badge>}
            </div>

            {/* stage */}
            <section className="space-y-2">
              <Label className="text-xs uppercase tracking-wide text-muted-foreground">Pipeline stage</Label>
              <Select
                value={(act_?.stage as string) || "identified"}
                onValueChange={(v) => act(
                  () => upsertProspect(businessId!, { stage: v as ActivationStage }),
                  "Stage updated", "Could not update the stage.")}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(STAGE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Deal-driven stages ({PIPELINE_STAGES.slice(5).map((s) => STAGE_LABEL[s]).join(", ")}) are set
                automatically from the real deal lifecycle.
              </p>
            </section>

            {/* outreach */}
            <section className="space-y-2 rounded-xl border border-border/60 p-3">
              <div className="font-semibold">Log outreach</div>
              <div className="grid grid-cols-2 gap-2">
                <Select value={channel} onValueChange={(v) => setChannel(v as OutreachChannel)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["phone", "email", "message", "in_person", "other"].map((c) => (
                      <SelectItem key={c} value={c}>{c.replace("_", " ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={outcome} onValueChange={(v) => setOutcome(v as OutreachOutcome)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["reached", "interested", "follow_up", "no_answer", "not_interested", "invalid_contact"].map((c) => (
                      <SelectItem key={c} value={c}>{c.replace("_", " ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Textarea rows={2} placeholder="What happened?" value={note} onChange={(e) => setNote(e.target.value)} />
              <div>
                <Label className="text-xs">Next follow-up (optional)</Label>
                <Input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className="mt-1" />
              </div>
              <Button
                size="sm" disabled={busy}
                onClick={() => act(() => logOutreach({
                  businessId: businessId!, channel, outcome,
                  note: note.trim() || undefined,
                  nextFollowUp: followUp ? new Date(followUp).toISOString() : null,
                }).then(() => { setNote(""); setFollowUp(""); }), "Outreach logged", "Could not log outreach.")}
              >
                Save outreach
              </Button>
            </section>

            {/* invitation */}
            <section className="space-y-2 rounded-xl border border-border/60 p-3">
              <div className="font-semibold">Invite to Deals</div>
              <Input placeholder="Recipient email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Button
                size="sm" disabled={busy}
                onClick={() => act(async () => {
                  const inv = await inviteBusiness({ businessId: businessId!, email: email.trim() || undefined });
                  await navigator.clipboard.writeText(invitationLink(inv.token)).catch(() => {});
                }, "Invitation created — link copied", "Could not create the invitation.")}
              >
                <Send className="h-3.5 w-3.5 mr-1" /> Create invitation link
              </Button>
              <p className="text-[11px] text-amber-600 inline-flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" /> Email delivery is not configured — send this link manually.
              </p>

              {(data.invitations || []).length > 0 && (
                <ul className="space-y-1.5 pt-2">
                  {data.invitations.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5">
                        <Badge variant="outline">{i.status}</Badge>
                        <span className="text-muted-foreground">expires {when(i.expires_at)}</span>
                      </span>
                      <span className="flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => {
                          navigator.clipboard.writeText(invitationLink(i.token));
                          toast.success("Link copied");
                        }}><Copy className="h-3 w-3" /></Button>
                        {i.status === "pending" && (
                          <Button size="sm" variant="ghost" className="text-destructive"
                            onClick={() => act(() => revokeInvitation(i.id), "Invitation revoked", "Could not revoke.")}>
                            Revoke
                          </Button>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* deals + history */}
            <section>
              <div className="font-semibold mb-1">Deals</div>
              {(data.deals || []).length === 0 ? <Empty text="No deals created yet." /> : (
                <ul className="space-y-1 text-xs">
                  {data.deals.map((d) => (
                    <li key={d.id} className="flex justify-between gap-2">
                      <Link to={`/deals/${d.slug}`} className="truncate hover:underline">{d.title}</Link>
                      <Badge variant="outline">{d.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <div className="font-semibold mb-1">Outreach history</div>
              {(data.outreach || []).length === 0 ? <Empty text="No outreach recorded." /> : (
                <ul className="space-y-1.5 text-xs">
                  {data.outreach.map((o: any) => (
                    <li key={o.id} className="rounded-lg bg-muted/40 px-2.5 py-1.5">
                      <div className="flex justify-between">
                        <span className="font-medium">{o.channel} · {o.outcome}</span>
                        <span className="text-muted-foreground">{when(o.occurred_at)}</span>
                      </div>
                      {o.note && <div className="text-muted-foreground mt-0.5">{o.note}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/* ------------------------------------------------------------- shared */

const Loading = () => (
  <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
    <Loader2 className="h-4 w-4 animate-spin" /> Loading live data…
  </div>
);

const Empty = ({ text }: { text: string }) => (
  <p className="text-sm text-muted-foreground py-3">{text}</p>
);

const ErrorBox = ({ message }: { message: string | null }) => (
  <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
    <div className="font-semibold text-destructive flex items-center gap-2">
      <AlertTriangle className="h-4 w-4" /> Could not load activation data
    </div>
    <p className="text-muted-foreground mt-1">{message || "Unknown error."}</p>
  </div>
);
