import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, CheckCircle2, Circle, HelpCircle, RefreshCw } from "lucide-react";
import { getJobsActivationSnapshot } from "@/lib/jobs/api";

/**
 * J2C — live employer acquisition & supply validation.
 *
 * Everything here comes from `jobs_activation_snapshot`. The activation stage,
 * thresholds, velocity and demand figures are computed on the server; this
 * component never derives readiness or recomputes a threshold. A malformed or
 * failed payload renders an explicit unknown state.
 */

type Snapshot = {
  activation_stage?: string;
  pilot_state?: string;
  milestones?: Record<string, unknown>;
  velocity?: Record<string, number | null>;
  demand?: Record<string, any>;
  retention?: Record<string, number>;
  concentration?: Record<string, number | null>;
  supply?: { active_jobs: number; employers: number; cities: number; categories: number; targets: Record<string, number> };
  invitation_fix_at?: string;
};

const STAGE: Record<string, { label: string; tone: string; detail: string }> = {
  supply_building: {
    label: "STAGE A — SUPPLY BUILDING",
    tone: "border-amber-500/40 text-amber-600",
    detail: "Fewer than 10 qualifying jobs. Priority is acquiring legitimate employers and publishing real jobs.",
  },
  early_demand_test: {
    label: "STAGE B — EARLY DEMAND TEST",
    tone: "border-primary/40 text-primary",
    detail: "Useful initial supply exists across multiple employers. Begin controlled candidate learning while employer acquisition continues.",
  },
  eligible_for_pilot_review: {
    label: "STAGE C — ELIGIBLE FOR PILOT REVIEW",
    tone: "border-emerald-500/40 text-emerald-600",
    detail: "Canonical thresholds are satisfied. Eligibility is not approval — staff must review supply quality, demand and operations before any pilot is opened.",
  },
};

const MILESTONES: [string, string][] = [
  ["employer_1", "Employer #1"],
  ["published_job_1", "Published job #1"],
  ["employers_5", "5 employers with live supply"],
  ["useful_supply_10", "10 useful active jobs"],
  ["candidate_search_1", "Candidate search #1"],
  ["apply_click_1", "Apply click #1"],
  ["application_1", "Application #1"],
  ["employers_8", "8 qualifying employers"],
  ["jobs_25", "25 qualifying active jobs"],
];

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const hours = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? `${v}h` : "Not enough data");
const pct = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? `${v}%` : "Not enough data");

const Row = ({ label, value }: { label: string; value: string | number }) => (
  <div className="flex justify-between border-b border-border/30 py-1">
    <span className="text-muted-foreground">{label}</span>
    <span className="tabular-nums font-medium">{value}</span>
  </div>
);

export default function ActivationStagePanel() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "unknown">("loading");

  const load = useCallback(async () => {
    setState("loading");
    try {
      const data = (await getJobsActivationSnapshot()) as Snapshot | null;
      if (!data || typeof data !== "object" || typeof data.activation_stage !== "string") {
        setSnap(null); setState("unknown"); return;
      }
      setSnap(data); setState("ok");
    } catch {
      setSnap(null); setState("unknown");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  if (state === "loading") return <Skeleton className="h-40 rounded-xl" />;

  if (state === "unknown" || !snap) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="p-6 space-y-2">
          <Badge variant="outline" className="border-destructive/40 text-destructive gap-1">
            <HelpCircle className="h-3 w-3" />ACTIVATION STAGE UNKNOWN
          </Badge>
          <p className="text-sm text-muted-foreground">
            The activation snapshot could not be loaded, so no stage is assumed.
          </p>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const stage = STAGE[snap.activation_stage ?? ""] ?? {
    label: String(snap.activation_stage ?? "UNKNOWN").toUpperCase(),
    tone: "border-muted-foreground/40 text-muted-foreground",
    detail: "Stage reported by the server.",
  };
  const v = snap.velocity ?? {};
  const d = snap.demand ?? {};
  const r = snap.retention ?? {};
  const c = snap.concentration ?? {};
  const demandTested = d.tested === true;
  const zeroQueries: { query: string; count: number }[] = Array.isArray(d.top_zero_result_queries) ? d.top_zero_result_queries : [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-base flex items-center gap-2">
              <Badge variant="outline" className={stage.tone}>{stage.label}</Badge>
              <span className="text-xs font-normal text-muted-foreground">
                Operating state: {(snap.pilot_state ?? "unknown").replace(/_/g, " ")}
              </span>
            </CardTitle>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">{stage.detail}</p>
          <p className="text-xs text-muted-foreground">
            Employer supply activation is an internal operating state: employers may be onboarded and legitimate jobs
            published, but candidate marketing is not launched and monetization stays disabled. This is not a public
            Jobs launch.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-1 text-sm">
            {MILESTONES.map(([key, label]) => {
              const done = snap.milestones?.[key] === true;
              return (
                <div key={key} className="flex items-center gap-2 py-1">
                  {done
                    ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    : <Circle className="h-4 w-4 text-muted-foreground/50 shrink-0" />}
                  <span className={done ? "" : "text-muted-foreground"}>{label}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Activation velocity</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            <Row label="Prospects" value={num(v.prospects)} />
            <Row label="Contacted" value={num(v.contacted)} />
            <Row label="Interested" value={num(v.interested)} />
            <Row label="Invitations created (valid)" value={num(v.invitations_created)} />
            <Row label="Invitations shared (valid)" value={num(v.invitations_shared)} />
            <Row label="Invitations accepted (valid)" value={num(v.invitations_accepted)} />
            <Row label="Employers activated" value={num(v.employers_activated)} />
            <Row label="Employers with a published job" value={num(v.employers_with_published_job)} />
            <Row label="Employers with no job" value={num(v.employers_no_job)} />
            {((v.invitations_pre_fix ?? 0) > 0 || (v.prospects_needing_reinvite ?? 0) > 0) && (
              <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/5 p-2 text-xs text-amber-700">
                {num(v.invitations_pre_fix)} invitation(s) were created before the invitation path was repaired
                {snap.invitation_fix_at ? ` on ${new Date(snap.invitation_fix_at).toLocaleDateString()}` : ""} and are
                excluded from the funnel above. {num(v.prospects_needing_reinvite)} prospect(s) need a new invitation.
                Non-response to those links is a technical failure, not an employer decision.
              </div>
            )}
            <div className="pt-2 text-xs text-muted-foreground space-y-0.5">
              <div>Median prospect → contacted: {hours(v.median_prospect_to_contact_hours)}</div>

              <div>Median contacted → invitation shared: {hours(v.median_contact_to_share_hours)}</div>
              <div>Median invitation → accepted: {hours(v.median_invite_to_accept_hours)}</div>
              <div>Median accepted → first published job: {hours(v.median_accept_to_first_publish_hours)}</div>
              <div>Median employer → first published job: {hours(v.median_employer_to_first_publish_hours)}</div>
              <div>Sample size: {num(v.sample_first_publish)} employer(s) with a first published job. Medians are
                indicative only until the sample is meaningful — no SLA is implied.</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Candidate demand (all time)</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            {!demandTested && (
              <Badge variant="outline" className="border-amber-500/40 text-amber-600 mb-2">DEMAND UNTESTED</Badge>
            )}
            <Row label="Searches" value={num(d.searches)} />
            <Row label="Zero-result searches" value={num(d.zero_result_searches)} />
            <Row label="Job impressions" value={num(d.impressions)} />
            <Row label="Job views" value={num(d.job_views)} />
            <Row label="Apply clicks" value={num(d.apply_clicks)} />
            <Row label="Applications" value={num(d.applications)} />
            <div className="pt-2 text-xs text-muted-foreground space-y-0.5">
              <div>View → apply click: {pct(d.view_to_apply_click)}</div>
              <div>Apply click → application: {pct(d.apply_click_to_application)}</div>
              {!demandTested && <div>No candidate exposure has occurred yet — this is untested, not weak demand.</div>}
            </div>
            {zeroQueries.length > 0 && (
              <div className="pt-2">
                <div className="text-xs font-medium mb-1">Top zero-result queries</div>
                {zeroQueries.map((q) => (
                  <div key={q.query} className="flex justify-between text-xs border-b border-border/30 py-1">
                    <span>{q.query}</span><span className="tabular-nums">{q.count}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Employer retention</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            <Row label="Employers with more than one job" value={num(r.employers_with_multiple_jobs)} />
            <Row label="Renewals" value={num(r.renewals)} />
            <Row label="Reposts" value={num(r.reposts)} />
            <Row label="Expired without renewal" value={num(r.expired_not_renewed)} />
            <p className="text-xs text-muted-foreground pt-2">
              Repeat posting behaviour matters more than sign-up count. Retention is captured now so monetization is
              never designed on speculation.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600" />Concentration risk</CardTitle></CardHeader>
          <CardContent className="text-sm space-y-1">
            <Row label="Largest employer share of live supply" value={pct(c.top_employer_share)} />
            <Row label="Largest city share of live supply" value={pct(c.top_city_share)} />
            <Row label="Largest category share of live supply" value={pct(c.top_category_share)} />
            <p className="text-xs text-muted-foreground pt-2">
              Advisory. 25 jobs from 2 employers is materially weaker than 25 jobs across 8–12 employers, even when the
              raw threshold is met.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
