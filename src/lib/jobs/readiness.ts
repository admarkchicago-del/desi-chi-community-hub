/**
 * Jobs pilot readiness — presentation layer only.
 *
 * The backend RPC `jobs_pilot_readiness` is the single source of truth for
 * whether DesiHerald Jobs is ready for a controlled pilot. This module never
 * recomputes readiness: it validates that the payload actually contains the
 * evidence, and fails CLOSED when it does not.
 *
 * A previous defect rendered "PILOT READY" on an empty marketplace because the
 * UI read field names the RPC never returned and every missing number defaulted
 * to 0 >= 0. Readiness now requires explicit positive evidence.
 */

export type PilotStatus =
  | "unknown"
  | "supply_not_ready"
  | "communication_blocked"
  | "internal_activation"
  | "eligible_for_pilot_review"
  | "controlled_pilot_active"
  | "paused";

export type CoverageRow = {
  label: string;
  active_jobs: number;
  employers: number;
  searches: number;
  zero_result: number;
  applications?: number;
};

export type ReadinessView = {
  status: PilotStatus;
  statusLabel: string;
  supplyReady: boolean;
  communicationReady: boolean;
  pilotState: string;
  blockingReasons: string[];
  coverage: { key: string; label: string; actual: number; target: number; ok: boolean }[];
  email: { state: string; deliveryEnabled: boolean; sent30d: number; queued30d: number; failed30d: number };
  cities: CoverageRow[];
  categories: CoverageRow[];
  distribution: {
    maxJobsSingleEmployer: number;
    topEmployerShare: number | null;
    jobsPerEmployer: number | null;
    byEmployer: { employer: string; active_jobs: number }[];
  };
  queues: Record<string, number>;
  checklist: { group: string; label: string; ok: boolean; detail: string }[];
  funnel: Record<string, number | null>;
  demand: Record<string, number>;
  risks: string[];
  exclusions: { test_jobs: number; test_employers: number; rule: string };
  pending: number;
  expiring7d: number;
  openReports: number;
  generatedAt: string | null;
};

const STATUS_LABEL: Record<PilotStatus, string> = {
  unknown: "READINESS UNKNOWN",
  supply_not_ready: "SUPPLY NOT READY",
  communication_blocked: "COMMUNICATION BLOCKED",
  internal_activation: "INTERNAL ACTIVATION",
  eligible_for_pilot_review: "ELIGIBLE FOR PILOT REVIEW",
  controlled_pilot_active: "CONTROLLED PILOT ACTIVE",
  paused: "PILOT PAUSED",
};

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

/**
 * Returns null when the payload cannot be trusted. Callers must render an
 * explicit unknown/unavailable state — never a ready state.
 */
export function parseReadiness(payload: unknown): ReadinessView | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, any>;
  const a = p.actual;
  const t = p.targets;
  if (!a || !t || typeof a !== "object" || typeof t !== "object") return null;

  const pairs: [string, string, string][] = [
    ["active_jobs", "active_jobs", "Jobs"],
    ["activated_employers", "activated_employers", "Employers"],
    ["cities", "cities", "Cities"],
    ["categories", "categories", "Categories"],
  ];
  const coverage = [];
  for (const [aKey, tKey, label] of pairs) {
    if (!isNum(a[aKey]) || !isNum(t[tKey])) return null; // missing evidence → unknown
    coverage.push({ key: aKey, label, actual: a[aKey], target: t[tKey], ok: a[aKey] >= t[tKey] });
  }

  const email = p.email;
  if (!email || typeof email !== "object" || typeof email.state !== "string") return null;
  if (typeof p.supply_ready !== "boolean" || typeof p.communication_ready !== "boolean") return null;
  if (typeof p.overall_status !== "string") return null;

  const status = (STATUS_LABEL as Record<string, string>)[p.overall_status]
    ? (p.overall_status as PilotStatus)
    : "unknown";
  // A ready-looking status is only accepted when the coverage evidence agrees.
  const supplyReady = p.supply_ready === true && coverage.every((c) => c.ok);
  const resolved: PilotStatus =
    (status === "eligible_for_pilot_review" || status === "controlled_pilot_active") && !supplyReady
      ? "supply_not_ready"
      : status;

  return {
    status: resolved,
    statusLabel: STATUS_LABEL[resolved],
    supplyReady,
    communicationReady: p.communication_ready === true,
    pilotState: typeof p.pilot_state === "string" ? p.pilot_state : "unknown",
    blockingReasons: arr(p.blocking_reasons).map(String),
    coverage,
    email: {
      state: email.state,
      deliveryEnabled: email.delivery_enabled === true,
      sent30d: Number(email.sent_30d ?? 0),
      queued30d: Number(email.queued_30d ?? 0),
      failed30d: Number(email.failed_30d ?? 0),
    },
    cities: arr(p.cities).map((c) => ({
      label: [c.city, c.state].filter(Boolean).join(", ") || "—",
      active_jobs: Number(c.active_jobs ?? 0),
      employers: Number(c.employers ?? 0),
      searches: Number(c.searches ?? 0),
      zero_result: Number(c.zero_result ?? 0),
      applications: Number(c.applications ?? 0),
    })),
    categories: arr(p.categories).map((c) => ({
      label: String(c.slug ?? "—"),
      active_jobs: Number(c.active_jobs ?? 0),
      employers: Number(c.employers ?? 0),
      searches: Number(c.searches ?? 0),
      zero_result: Number(c.zero_result ?? 0),
    })),
    distribution: {
      maxJobsSingleEmployer: Number(p.distribution?.max_jobs_single_employer ?? 0),
      topEmployerShare: isNum(Number(p.distribution?.top_employer_share)) && p.distribution?.top_employer_share !== null
        ? Number(p.distribution.top_employer_share) : null,
      jobsPerEmployer: p.distribution?.jobs_per_employer != null ? Number(p.distribution.jobs_per_employer) : null,
      byEmployer: arr(p.distribution?.by_employer).map((e) => ({
        employer: String(e.employer ?? "—"), active_jobs: Number(e.active_jobs ?? 0),
      })),
    },
    queues: (p.queues && typeof p.queues === "object" ? p.queues : {}) as Record<string, number>,
    checklist: arr(p.checklist).map((c) => ({
      group: String(c.group ?? ""), label: String(c.label ?? ""),
      ok: c.ok === true, detail: String(c.detail ?? ""),
    })),
    funnel: (p.funnel && typeof p.funnel === "object" ? p.funnel : {}) as Record<string, number | null>,
    demand: Object.fromEntries(
      Object.entries((p.demand && typeof p.demand === "object" ? p.demand : {}) as Record<string, unknown>)
        .map(([k, v]) => [k, Number(v ?? 0)]),
    ),
    risks: arr(p.risks).map(String),
    exclusions: {
      test_jobs: Number(p.exclusions?.test_jobs ?? 0),
      test_employers: Number(p.exclusions?.test_employers ?? 0),
      rule: String(p.exclusions?.rule ?? ""),
    },
    pending: Number(a.pending_review ?? 0),
    expiring7d: Number(a.expiring_7d ?? 0),
    openReports: Number(a.open_reports ?? 0),
    generatedAt: typeof p.generated_at === "string" ? p.generated_at : null,
  };
}

/** Conversion rate that refuses to lie when the denominator is zero. */
export function rate(numerator: number, denominator: number): string {
  if (!denominator) return "Not enough data";
  return `${Math.round((numerator / denominator) * 100)}%`;
}

export const QUEUE_LABELS: Record<string, string> = {
  ready_to_invite: "Ready to invite",
  invited_no_response: "Invited — no response",
  accepted_no_employer: "Accepted — no employer setup",
  employer_no_job: "Employer active — no job",
  draft_created: "Draft created",
  pending_review: "Pending review",
  published_no_application: "Published — no application",
  published_active: "Published — active",
  expiring_soon: "Expiring soon",
};
