import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, HelpCircle, Mail, RefreshCw, ShieldAlert } from "lucide-react";
import { getJobsPilotReadiness, setJobsPilotState } from "@/lib/jobs/api";
import { parseReadiness, rate, QUEUE_LABELS, type ReadinessView } from "@/lib/jobs/readiness";
import ActivationStagePanel from "@/components/admin/jobs/ActivationStagePanel";

/**
 * Pilot readiness board.
 *
 * Renders ONLY what `jobs_pilot_readiness` reports. If the call fails, the
 * payload is malformed, or required counts are missing, the board shows
 * READINESS UNKNOWN — it can never fall back to a ready state.
 */

const Metric = ({ label, actual, target, ok }: { label: string; actual: number; target: number; ok: boolean }) => (
  <div className="rounded-xl border border-border/60 bg-card p-4">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className={`text-2xl font-bold mt-1 ${ok ? "text-emerald-600" : "text-destructive"}`}>
      {actual} <span className="text-base font-normal text-muted-foreground">/ {target}</span>
    </div>
    <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
      {ok ? <CheckCircle2 className="h-3 w-3 text-emerald-600" /> : <AlertTriangle className="h-3 w-3 text-destructive" />}
      {ok ? "threshold met" : "below pilot threshold"}
    </div>
  </div>
);

const EMAIL_COPY: Record<string, { label: string; tone: string; detail: string }> = {
  disabled: { label: "DISABLED", tone: "text-destructive border-destructive/40", detail: "Email delivery is switched off in Jobs launch settings. Notifications are recorded but never dispatched — distribute invitation links manually." },
  unverified: { label: "DOMAIN VERIFICATION REQUIRED", tone: "text-amber-600 border-amber-500/40", detail: "Messages are queued but nothing has been confirmed as sent. The sending domain/credentials still need to be verified." },
  degraded: { label: "DEGRADED", tone: "text-amber-600 border-amber-500/40", detail: "Recent sends failed. Treat delivery as unreliable and confirm invitations by another channel." },
  ready: { label: "READY", tone: "text-emerald-600 border-emerald-500/40", detail: "Delivery is enabled and mail is confirmed leaving the system." },
};

export default function PilotReadinessBoard() {
  const [view, setView] = useState<ReadinessView | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "unknown">("loading");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const parsed = parseReadiness(await getJobsPilotReadiness());
      if (!parsed) { setView(null); setState("unknown"); return; }
      setView(parsed); setState("ok");
    } catch {
      setView(null); setState("unknown"); // fail closed — never assume readiness
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const changeState = async (next: string) => {
    setSaving(true);
    try { await setJobsPilotState(next); toast.success("Pilot stage updated"); await load(); }
    catch (e: any) { toast.error(e?.message ?? "Could not change the pilot stage."); }
    finally { setSaving(false); }
  };

  if (state === "loading") {
    return <div className="grid gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>;
  }

  if (state === "unknown" || !view) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="p-6 space-y-2">
          <Badge variant="outline" className="border-destructive/40 text-destructive gap-1">
            <HelpCircle className="h-3 w-3" />READINESS UNKNOWN
          </Badge>
          <p className="text-sm text-muted-foreground">
            The activation status could not be established. Pilot readiness requires explicit positive
            evidence from the server, so nothing is assumed to be ready.
          </p>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const email = EMAIL_COPY[view.email.state] ?? { label: view.email.state.toUpperCase(), tone: "text-muted-foreground", detail: "Delivery state reported by the server." };
  const groups = Array.from(new Set(view.checklist.map((c) => c.group)));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge
            variant="outline"
            className={view.status === "controlled_pilot_active" ? "border-emerald-500/40 text-emerald-600"
              : view.status === "eligible_for_pilot_review" ? "border-primary/40 text-primary"
              : "border-destructive/40 text-destructive"}
          >
            {view.statusLabel}
          </Badge>
          <span className="text-xs text-muted-foreground">
            Supply: {view.supplyReady ? "ready" : "not ready"} · Communication: {view.communicationReady ? "ready" : "blocked"} ·
            {" "}Stage: {view.pilotState.replace(/_/g, " ")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Select value={view.pilotState} onValueChange={(v) => void changeState(v)} disabled={saving}>
            <SelectTrigger className="h-8 w-[210px] text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="internal_activation">Internal activation</SelectItem>
              <SelectItem value="employer_supply_activation">Employer supply activation</SelectItem>
              <SelectItem value="eligible_for_review">Eligible for pilot review</SelectItem>
              <SelectItem value="controlled_pilot">Controlled pilot active</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={() => void load()}><RefreshCw className="h-3.5 w-3.5 mr-1.5" />Refresh</Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground -mt-3">
        Meeting the thresholds never opens the pilot by itself — a staff member has to move the stage deliberately.
      </p>

      <ActivationStagePanel />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {view.coverage.map((c) => <Metric key={c.key} label={c.label} actual={c.actual} target={c.target} ok={c.ok} />)}
      </div>

      {view.blockingReasons.length > 0 && (
        <Card className="border-destructive/30">
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-destructive" />Why the pilot is blocked</CardTitle></CardHeader>
          <CardContent>
            <ul className="text-sm space-y-1 list-disc pl-5 text-muted-foreground">
              {view.blockingReasons.map((r) => <li key={r}>{r}</li>)}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2">
            <Mail className="h-4 w-4" />Communication readiness</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Badge variant="outline" className={email.tone}>{email.label}</Badge>
            <p className="text-sm text-muted-foreground">{email.detail}</p>
            <p className="text-xs text-muted-foreground">
              Last 30 days — sent {view.email.sent30d} · queued {view.email.queued30d} · failed {view.email.failed30d}
            </p>
            <p className="text-xs text-muted-foreground">
              Manual fallback is active: staff can create an invitation and copy a secure link even while email is unavailable.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Activation queues</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {Object.entries(QUEUE_LABELS).map(([k, label]) => (
              <div key={k} className="flex justify-between border-b border-border/30 py-1">
                <span className="text-muted-foreground">{label}</span>
                <span className="font-semibold tabular-nums">{Number(view.queues[k] ?? 0)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">City coverage</CardTitle></CardHeader>
          <CardContent>
            {view.cities.length === 0 ? (
              <p className="text-sm text-muted-foreground">No city has legitimate active supply yet, so no city counts toward the threshold.</p>
            ) : view.cities.map((c) => (
              <div key={c.label} className="flex justify-between text-sm border-b border-border/30 py-1.5">
                <span>{c.label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {c.active_jobs} jobs · {c.employers} employers · {c.searches} searches ({c.zero_result} zero-result) · {c.applications} apps
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Category coverage</CardTitle></CardHeader>
          <CardContent>
            {view.categories.length === 0 ? (
              <p className="text-sm text-muted-foreground">No category has legitimate active supply yet.</p>
            ) : view.categories.map((c) => (
              <div key={c.label} className="flex justify-between text-sm border-b border-border/30 py-1.5">
                <span className="capitalize">{c.label.replace(/-/g, " ")}</span>
                <span className="text-muted-foreground tabular-nums">
                  {c.active_jobs} jobs · {c.employers} employers · {c.searches} searches ({c.zero_result} zero-result)
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Supply concentration</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              Largest employer holds {view.distribution.maxJobsSingleEmployer} active job(s)
              {view.distribution.topEmployerShare != null ? ` — ${view.distribution.topEmployerShare}% of live supply` : ""}.
              {" "}Average {view.distribution.jobsPerEmployer ?? "—"} jobs per active employer.
            </p>
            {view.distribution.byEmployer.slice(0, 8).map((e) => (
              <div key={e.employer} className="flex justify-between border-b border-border/30 py-1">
                <span>{e.employer}</span><span className="tabular-nums">{e.active_jobs}</span>
              </div>
            ))}
            {view.distribution.byEmployer.length === 0 && (
              <p className="text-muted-foreground">No active employers contributing supply yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Activation performance</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {[
              ["Prospects created", Number(view.funnel.prospects ?? 0)],
              ["Invitations created", Number(view.funnel.invited ?? 0)],
              ["Invitations accepted", Number(view.funnel.accepted ?? 0)],
              ["Employers", Number(view.funnel.employers ?? 0)],
              ["Employers with any job", Number(view.funnel.employers_with_any_job ?? 0)],
              ["Jobs submitted", Number(view.funnel.submitted ?? 0)],
              ["Jobs published & live", Number(view.funnel.published_active ?? 0)],
              ["Applications", Number(view.funnel.applications ?? 0)],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex justify-between border-b border-border/30 py-1">
                <span className="text-muted-foreground">{label}</span><span className="tabular-nums font-medium">{value}</span>
              </div>
            ))}
            <div className="pt-2 text-xs text-muted-foreground space-y-0.5">
              <div>Invitation acceptance: {rate(Number(view.funnel.accepted ?? 0), Number(view.funnel.invited ?? 0))}</div>
              <div>Employer → first job: {rate(Number(view.funnel.employers_with_any_job ?? 0), Number(view.funnel.employers ?? 0))}</div>
              <div>Median invite → published: {view.funnel.median_invite_to_publish_hours != null ? `${view.funnel.median_invite_to_publish_hours}h` : "Not enough data"}</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Candidate demand (last 30 days)</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {[
              ["Searches", view.demand.searches_30d ?? 0],
              ["Searches with no results", view.demand.zero_result_30d ?? 0],
              ["Job views", view.demand.job_views_30d ?? 0],
              ["Apply clicks", view.demand.apply_clicks_30d ?? 0],
              ["Applications", view.demand.applications_30d ?? 0],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex justify-between border-b border-border/30 py-1">
                <span className="text-muted-foreground">{label}</span>
                <span className="tabular-nums font-medium">{value}</span>
              </div>
            ))}
            <div className="pt-2 text-xs text-muted-foreground space-y-0.5">
              <div>View → apply click: {rate(view.demand.apply_clicks_30d ?? 0, view.demand.job_views_30d ?? 0)}</div>
              <div>Search → view: {rate(view.demand.job_views_30d ?? 0, view.demand.searches_30d ?? 0)}</div>
              <div>All time: {view.demand.searches_total ?? 0} searches · {view.demand.applications_total ?? 0} applications</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Operational risks</CardTitle></CardHeader>
          <CardContent className="text-sm">
            {view.risks.length === 0 ? (
              <p className="text-muted-foreground">No supply concentration or measurement risks detected.</p>
            ) : (
              <ul className="space-y-1.5">
                {view.risks.map((r) => (
                  <li key={r} className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground mt-3">
              Risks are advisory. They do not block the pilot, but a pilot built on one employer, one city or one
              category will not produce trustworthy demand signals.
            </p>
          </CardContent>
        </Card>
      </div>



      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Controlled pilot start checklist</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {groups.map((g) => (
            <div key={g}>
              <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">{g}</div>
              {view.checklist.filter((c) => c.group === g).map((c) => (
                <div key={c.label} className="flex items-center justify-between text-sm border-b border-border/30 py-1.5">
                  <span className="flex items-center gap-2">
                    {c.ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4 text-destructive" />}
                    {c.label}
                  </span>
                  <span className="text-muted-foreground">{c.detail}</span>
                </div>
              ))}
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            Excluded from every count: {view.exclusions.test_jobs} test job(s) and {view.exclusions.test_employers} test
            employer(s). Counting rule — {view.exclusions.rule}.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
