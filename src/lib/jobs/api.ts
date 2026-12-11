/**
 * Canonical DesiHerald Jobs data layer.
 *
 * Every Jobs read/write in the app goes through this module. Public discovery
 * uses the `jobs_search` / `jobs_public_detail` RPCs (approved + unexpired only);
 * every privileged transition is a server-authoritative security-definer RPC.
 */
import { supabase } from "@/integrations/supabase/client";
import { categoryLabel, type JobModel } from "@/data/jobsTaxonomy";

const rpc = supabase.rpc.bind(supabase) as unknown as (
  fn: string,
  args?: Record<string, unknown>,
) => Promise<{ data: any; error: { message: string } | null }>;

const unwrap = <T,>(res: { data: any; error: { message: string } | null }): T => {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
};

/* ------------------------------------------------------------------ types */

export type JobSearchFilters = {
  q?: string;
  location?: string;
  city?: string;
  state?: string;
  publicDiscovery?: boolean;
  category?: string;
  type?: string;
  workMode?: string;
  experience?: string;
  urgent?: boolean;
  visaFriendly?: boolean;
  halalEmployer?: boolean;
  /** annual dollars, converted to cents for the backend */
  minSalary?: number;
  language?: string;
  limit?: number;
  offset?: number;
};

export type EmployerProfile = {
  id: string;
  name: string;
  slug: string;
  about: string | null;
  logo: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  verified: boolean;
};

export type MyJob = {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "pending" | "approved" | "rejected" | "archived" | "expired";
  moderation_status: string | null;
  rejection_reason: string | null;
  city: string | null;
  state: string | null;
  location: string | null;
  category_slug: string | null;
  type: string | null;
  work_mode: string | null;
  view_count: number | null;
  application_count: number | null;
  posted_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
};

export type JobDraft = Record<string, any>;

export type EmployerApplication = {
  id: string;
  job_id: string;
  job_title: string;
  applicant_name: string | null;
  applicant_email: string | null;
  applicant_phone: string | null;
  cover_letter: string | null;
  resume_url: string | null;
  resume_name: string | null;
  status: string;
  applied_at: string;
  personal_job: boolean;
};

export type CandidateApplication = {
  id: string;
  job_id: string;
  job_slug: string;
  job_title: string;
  employer_name: string | null;
  status: string;
  applied_at: string;
  updated_at: string;
};

export type AdminQueueJob = {
  id: string;
  slug: string;
  title: string;
  status: string;
  employer_id: string | null;
  employer_name: string | null;
  employer_email: string | null;
  employer_verified: boolean | null;
  city: string | null;
  state: string | null;
  category_slug: string | null;
  description: string | null;
  application_method: string | null;
  application_target: string | null;
  created_at: string;
  updated_at: string;
};

export type ModerationLogEntry = {
  id: string;
  action: string;
  notes: string | null;
  actor_id: string;
  created_at: string;
};

export type JobDetailRow = {
  id: string;
  slug: string;
  title: string;
  employer_id: string | null;
  employer_name: string | null;
  employer_logo: string | null;
  employer_about: string | null;
  employer_website: string | null;
  employer_slug: string | null;
  category_slug: string | null;
  type: JobModel["type"] | null;
  work_mode: JobModel["workMode"] | null;
  experience_level: JobModel["experience"] | null;
  schedule: string | null;
  salary_min_cents: number | null;
  salary_max_cents: number | null;
  salary_period: string | null;
  currency: string | null;
  description: string | null;
  responsibilities: string | null;
  qualifications: string | null;
  benefits: string | null;
  languages: string[] | null;
  visa_friendly: boolean | null;
  halal_employer: boolean | null;
  urgent: boolean | null;
  is_featured: boolean | null;
  is_sponsored: boolean | null;
  location: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  application_method: JobModel["applicationMethod"] | null;
  application_target: string | null;
  posted_at: string | null;
  expires_at: string | null;
  status: string;
  is_preview: boolean;
};

/* -------------------------------------------------------------- mappers */

const centsToUnits = (cents: number | null | undefined, period: string | null | undefined) => {
  if (cents == null) return undefined;
  return period === "hour" ? Math.round(cents / 100) : Math.round(cents / 100);
};

const lines = (v?: string | null): string[] =>
  (v ?? "")
    .split(/\r?\n/)
    .map((s) => s.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);

export const toJobModel = (r: any): JobModel => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  company: r.employer_name ?? "Employer",
  companySlug: r.employer_slug ?? undefined,
  logo: r.employer_logo ?? undefined,
  category: r.category_slug ?? "",
  categoryLabel: categoryLabel(r.category_slug),
  type: (r.type ?? "full_time") as JobModel["type"],
  workMode: (r.work_mode ?? "onsite") as JobModel["workMode"],
  experience: (r.experience_level ?? "mid") as JobModel["experience"],
  schedule: r.schedule ?? undefined,
  salaryMin: centsToUnits(r.salary_min_cents, r.salary_period),
  salaryMax: centsToUnits(r.salary_max_cents, r.salary_period),
  salaryPeriod: (r.salary_period ?? "year") as JobModel["salaryPeriod"],
  city: r.city ?? "",
  state: r.state ?? "",
  location: r.location ?? [r.city, r.state].filter(Boolean).join(", ") ?? "",
  languages: r.languages ?? [],
  visaFriendly: !!r.visa_friendly,
  halalEmployer: !!r.halal_employer,
  urgent: !!r.urgent,
  isFeatured: !!r.is_featured,
  isSponsored: !!r.is_sponsored,
  description: r.description ?? "",
  responsibilities: lines(r.responsibilities),
  qualifications: lines(r.qualifications),
  benefits: lines(r.benefits),
  applicationMethod: (r.application_method ?? "easy_apply") as JobModel["applicationMethod"],
  applicationTarget: r.application_target ?? undefined,
  postedAt: r.posted_at ?? r.created_at ?? "",
  tags: [],
});

/* ------------------------------------------------------- public discovery */

export async function searchJobs(
  f: JobSearchFilters = {},
): Promise<{ jobs: JobModel[]; total: number }> {
  const rows = unwrap<any[]>(
    await rpc(f.publicDiscovery || f.city || f.state ? "jobs_search_geo" : "jobs_search", {
      ...(f.publicDiscovery || f.city || f.state ? { _city: f.city ?? null, _state: f.state ?? null } : {}),
      _q: f.q ?? null,
      _location: f.location ?? null,
      _category: f.category ?? null,
      _type: f.type ?? null,
      _work_mode: f.workMode ?? null,
      _experience: f.experience ?? null,
      _urgent: f.urgent ?? null,
      _visa: f.visaFriendly ?? null,
      _halal: f.halalEmployer ?? null,
      _min_salary_cents: f.minSalary ? Math.round(f.minSalary * 100) : null,
      _language: f.language ?? null,
      _limit: f.limit ?? 24,
      _offset: f.offset ?? 0,
    }),
  );
  return {
    jobs: (rows ?? []).map(toJobModel),
    total: rows?.[0]?.total_count ? Number(rows[0].total_count) : 0,
  };
}

export async function getPublicJob(slug: string): Promise<JobDetailRow | null> {
  const rows = unwrap<any[]>(await rpc("jobs_public_detail", { _slug: slug }));
  return rows?.[0] ?? null;
}

/* ------------------------------------------------------ employer identity */

export async function getMyEmployer(): Promise<EmployerProfile | null> {
  const rows = unwrap<any[]>(await rpc("jobs_my_employer"));
  return rows?.[0] ?? null;
}

export async function upsertEmployer(payload: {
  name: string;
  about?: string;
  website?: string;
  email?: string;
  phone?: string;
  logo?: string;
}): Promise<string> {
  return unwrap<string>(await rpc("jobs_upsert_employer", { _payload: payload }));
}

/* -------------------------------------------------------- job lifecycle */

export async function saveJobDraft(jobId: string | null, payload: JobDraft): Promise<string> {
  return unwrap<string>(await rpc("jobs_save_draft", { _job_id: jobId, _payload: payload }));
}

export async function submitJobForReview(jobId: string): Promise<void> {
  unwrap(await rpc("jobs_submit_for_review", { _job_id: jobId }));
}

export async function closeJob(jobId: string): Promise<void> {
  unwrap(await rpc("jobs_close", { _job_id: jobId }));
}

export async function getMyJobs(): Promise<MyJob[]> {
  return unwrap<MyJob[]>(await rpc("jobs_my_jobs")) ?? [];
}

export async function getJobDraft(jobId: string): Promise<any | null> {
  const rows = unwrap<any[]>(await rpc("jobs_get_draft", { _job_id: jobId }));
  return rows?.[0] ?? null;
}

/* -------------------------------------------------------- admin moderation */

export async function getAdminJobQueue(status = "pending"): Promise<AdminQueueJob[]> {
  return unwrap<AdminQueueJob[]>(await rpc("jobs_admin_queue", { _status: status })) ?? [];
}

export async function reviewJob(
  jobId: string,
  action: "approve" | "reject",
  notes?: string,
): Promise<void> {
  unwrap(await rpc("jobs_admin_review", { _job_id: jobId, _action: action, _notes: notes ?? null }));
}

export async function getModerationLog(jobId: string): Promise<ModerationLogEntry[]> {
  return unwrap<ModerationLogEntry[]>(await rpc("jobs_moderation_log", { _job_id: jobId })) ?? [];
}

/* ------------------------------------------------------------ applications */

export async function applyToJob(
  jobId: string,
  payload: {
    applicant_name: string;
    applicant_email: string;
    applicant_phone?: string;
    cover_letter?: string;
    resume_id?: string | null;
    screener_answers?: unknown;
  },
): Promise<string> {
  return unwrap<string>(await rpc("jobs_apply", { _job_id: jobId, _payload: payload }));
}

export async function getMyApplications(): Promise<CandidateApplication[]> {
  return unwrap<CandidateApplication[]>(await rpc("jobs_my_applications")) ?? [];
}

export async function getEmployerApplications(jobId?: string): Promise<EmployerApplication[]> {
  if (jobId) {
    return unwrap<EmployerApplication[]>(
      await rpc("jobs_employer_applications_v2", { _job_id: jobId }),
    ) ?? [];
  }

  const personalApplications = unwrap<Omit<EmployerApplication, "personal_job">[]>(
    await rpc("jobs_employer_applications", { _job_id: null }),
  ) ?? [];
  return personalApplications.map((application) => ({ ...application, personal_job: true }));
}

export async function updateApplicationStatus(applicationId: string, status: string): Promise<void> {
  unwrap(await rpc("jobs_update_application_status", {
    _application_id: applicationId,
    _status: status,
  }));
}


/* ============================================================ J2 additions */

/* ---------------------------------------------------------- saved jobs */

export async function toggleSavedJob(jobId: string): Promise<boolean> {
  return unwrap<boolean>(await rpc("jobs_toggle_save", { _job_id: jobId }));
}

export async function getSavedJobIds(): Promise<string[]> {
  const rows = unwrap<any>(await rpc("jobs_saved_ids"));
  return ((rows as any[]) ?? []).map((r: any) => (typeof r === "string" ? r : r.jobs_saved_ids));
}

export type SavedJobRow = {
  job_id: string;
  slug: string;
  title: string;
  employer_name: string | null;
  city: string | null;
  state: string | null;
  category_slug: string | null;
  type: string | null;
  work_mode: string | null;
  salary_min_cents: number | null;
  salary_max_cents: number | null;
  salary_period: string | null;
  posted_at: string | null;
  expires_at: string | null;
  status: string;
  saved_at: string;
};

export async function getSavedJobs(): Promise<SavedJobRow[]> {
  return unwrap<SavedJobRow[]>(await rpc("jobs_saved_list")) ?? [];
}

/* -------------------------------------------------------------- alerts */

export type JobAlertRow = {
  id: string;
  keyword: string | null;
  category_slug: string | null;
  city: string | null;
  frequency: string;
  is_active: boolean;
  created_at: string;
};

export async function getMyJobAlerts(): Promise<JobAlertRow[]> {
  return unwrap<JobAlertRow[]>(await rpc("jobs_my_alerts")) ?? [];
}

export async function saveJobAlert(payload: {
  keyword?: string;
  category_slug?: string;
  city?: string;
  frequency?: string;
}): Promise<string> {
  return unwrap<string>(await rpc("jobs_save_alert", { _payload: payload }));
}

export async function deleteJobAlert(id: string): Promise<void> {
  unwrap(await rpc("jobs_delete_alert", { _id: id }));
}

/* ------------------------------------------------------------- reports */

export const JOB_REPORT_REASONS = [
  { value: "scam", label: "Suspected scam" },
  { value: "misleading", label: "Misleading information" },
  { value: "inappropriate", label: "Discriminatory or inappropriate" },
  { value: "expired", label: "Expired or already filled" },
  { value: "duplicate", label: "Duplicate posting" },
  { value: "other", label: "Something else" },
] as const;

export async function reportJob(jobId: string, reason: string, details?: string): Promise<string> {
  return unwrap<string>(await rpc("jobs_report", { _job_id: jobId, _reason: reason, _details: details ?? null }));
}

export type AdminJobReport = {
  id: string;
  job_id: string;
  job_slug: string;
  job_title: string;
  job_status: string;
  employer_id: string | null;
  employer_name: string | null;
  reason: string;
  details: string | null;
  status: string;
  resolution: string | null;
  created_at: string;
  resolved_at: string | null;
};

export async function getAdminJobReports(status = "open"): Promise<AdminJobReport[]> {
  return unwrap<AdminJobReport[]>(await rpc("jobs_admin_reports", { _status: status })) ?? [];
}

export async function resolveJobReport(
  reportId: string,
  resolution: string,
  action: "none" | "unpublish" = "none",
): Promise<void> {
  unwrap(await rpc("jobs_admin_resolve_report", {
    _report_id: reportId,
    _resolution: resolution,
    _action: action,
  }));
}

/* ------------------------------------------------ lifecycle: renew/repost */

export async function renewJob(jobId: string, days?: number): Promise<string> {
  return unwrap<string>(await rpc("jobs_renew", { _job_id: jobId, _days: days ?? null }));
}

export async function repostJob(jobId: string): Promise<string> {
  return unwrap<string>(await rpc("jobs_repost", { _job_id: jobId }));
}

export async function registerJobView(jobId: string): Promise<void> {
  try { await rpc("jobs_register_view", { _job_id: jobId }); } catch { /* non-blocking */ }
}

/* --------------------------------------------------------- duplicates */

export type DuplicateJobHint = {
  id: string;
  title: string;
  city: string | null;
  status: string;
  posted_at: string | null;
  expires_at: string | null;
};

export async function checkDuplicateJobs(
  employerId: string,
  title: string,
  city?: string | null,
  excludeId?: string | null,
): Promise<DuplicateJobHint[]> {
  try {
    return unwrap<DuplicateJobHint[]>(await rpc("jobs_duplicate_check", {
      _employer_id: employerId,
      _title: title,
      _city: city ?? null,
      _exclude: excludeId ?? null,
    })) ?? [];
  } catch {
    return [];
  }
}

/* ------------------------------------------------ employer performance */

export type EmployerJobPerformance = {
  job_id: string;
  slug: string;
  title: string;
  status: string;
  expires_at: string | null;
  views: number;
  apply_clicks: number;
  applications: number;
};

export async function getEmployerPerformance(): Promise<EmployerJobPerformance[]> {
  return unwrap<EmployerJobPerformance[]>(await rpc("jobs_employer_performance")) ?? [];
}

/* --------------------------------------------- prospects & invitations */

export type JobProspect = {
  id: string;
  source: string;
  business_id: string | null;
  employer_id: string | null;
  company_name: string;
  contact_name: string | null;
  contact_email: string | null;
  city: string | null;
  state: string | null;
  category_slug: string | null;
  stage: string;
  notes: string | null;
  invitation_status: string | null;
  invitation_token: string | null;
  invited_at: string | null;
  accepted_at: string | null;
  jobs_count: number;
  published_count: number;
  created_at: string;
};

export async function getJobProspects(stage?: string): Promise<JobProspect[]> {
  return unwrap<JobProspect[]>(await rpc("jobs_admin_prospects", { _stage: stage ?? null })) ?? [];
}

export async function upsertJobProspect(payload: Record<string, unknown>, id?: string): Promise<string> {
  return unwrap<string>(await rpc("jobs_admin_upsert_prospect", { _payload: payload, _id: id ?? null }));
}

export type DirectoryJobOpportunity = {
  business_id: string;
  name: string;
  city: string | null;
  state: string | null;
  email: string | null;
  phone: string | null;
  already_prospect: boolean;
  already_employer: boolean;
};

export async function getDirectoryJobOpportunities(limit = 50): Promise<DirectoryJobOpportunity[]> {
  return unwrap<DirectoryJobOpportunity[]>(
    await rpc("jobs_admin_directory_opportunities", { _limit: limit }),
  ) ?? [];
}

export type JobInvitation = {
  id: string;
  email: string;
  company_name: string;
  status: "pending" | "accepted" | "expired" | "revoked";
  token: string;
  city: string | null;
  state: string | null;
  employer_id: string | null;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
  delivery_state: string | null;
};

export async function getJobInvitations(status?: string): Promise<JobInvitation[]> {
  return unwrap<JobInvitation[]>(await rpc("jobs_admin_invitations", { _status: status ?? null })) ?? [];
}

export async function inviteEmployer(payload: {
  email: string;
  company_name: string;
  prospect_id?: string | null;
  business_id?: string | null;
  city?: string | null;
  state?: string | null;
  note?: string | null;
  source?: string;
}): Promise<{ id: string; token: string; expires_at: string; delivery_state: string }> {
  const rows = unwrap<any[]>(await rpc("jobs_admin_invite_employer", { _payload: payload }));
  return rows?.[0];
}

export async function revokeJobInvitation(id: string): Promise<void> {
  unwrap(await rpc("jobs_admin_revoke_invitation", { _id: id }));
}

export type InvitationPreview = {
  company_name: string;
  email: string;
  city: string | null;
  state: string | null;
  note: string | null;
  status: "pending" | "accepted" | "expired" | "revoked";
  expires_at: string;
};

export async function previewJobInvitation(token: string): Promise<InvitationPreview | null> {
  const rows = unwrap<any[]>(await rpc("jobs_invitation_preview", { _token: token }));
  return rows?.[0] ?? null;
}

export async function acceptJobInvitation(
  token: string,
  payload: Record<string, unknown> = {},
): Promise<string> {
  return unwrap<string>(await rpc("jobs_accept_invitation", { _token: token, _payload: payload }));
}

/* ------------------------------------------------- activation center */

export type JobsActivationOverview = Record<string, any> & {
  targets: Record<string, number | boolean>;
};

export async function getJobsActivationOverview(): Promise<JobsActivationOverview> {
  return unwrap<JobsActivationOverview>(await rpc("admin_jobs_activation_overview"));
}

export async function getJobsFunnel(): Promise<{ stage: string; count: number }[]> {
  return unwrap<{ stage: string; count: number }[]>(await rpc("admin_jobs_funnel")) ?? [];
}

export async function getJobsSupplyGaps(): Promise<Record<string, any[]>> {
  return unwrap<Record<string, any[]>>(await rpc("admin_jobs_supply_gaps"));
}

export type AdminJobEngagement = {
  job_id: string;
  slug: string;
  title: string;
  employer_id: string | null;
  employer_name: string | null;
  status: string;
  expires_at: string | null;
  views: number;
  apply_clicks: number;
  applications: number;
  featured_active: boolean;
};

export async function getJobsEngagement(): Promise<AdminJobEngagement[]> {
  return unwrap<AdminJobEngagement[]>(await rpc("admin_jobs_engagement")) ?? [];
}

export async function setJobsTargets(payload: Record<string, number>): Promise<void> {
  unwrap(await rpc("admin_jobs_set_targets", { _payload: payload }));
}

export async function setJobFeatured(jobId: string, start: string | null, end: string): Promise<void> {
  unwrap(await rpc("jobs_admin_set_featured", { _job_id: jobId, _start: start, _end: end }));
}

export async function clearJobFeatured(jobId: string): Promise<void> {
  unwrap(await rpc("jobs_admin_clear_featured", { _job_id: jobId }));
}

/* ------------------------------------------- J2A: supply activation pilot */

/** Canonical readiness payload. Never reinterpret readiness in the frontend. */
export async function getJobsPilotReadiness(): Promise<unknown> {
  return unwrap<unknown>(await rpc("jobs_pilot_readiness"));
}

/** J2C activation snapshot: stage, velocity, demand, retention — server-derived. */
export async function getJobsActivationSnapshot(): Promise<unknown> {
  return unwrap<unknown>(await rpc("jobs_activation_snapshot"));
}


export async function setJobsPilotState(state: string): Promise<string> {
  return unwrap<string>(await rpc("jobs_admin_set_pilot_state", { _state: state }));
}

export type ProspectBoardRow = {
  id: string;
  company_name: string;
  source: string | null;
  city: string | null;
  state: string | null;
  category_slug: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  business_id: string | null;
  employer_id: string | null;
  stage: string;
  outreach_state: string;
  founding_pilot: boolean;
  notes: string | null;
  assigned_to: string | null;
  last_contacted_at: string | null;
  link_shared_at: string | null;
  outreach_channel: string | null;
  invitation_id: string | null;
  invitation_status: string | null;
  invitation_token: string | null;
  invited_at: string | null;
  accepted_at: string | null;
  /** "post_fix" = created through the verified invitation path, "pre_fix" = created before it was repaired. */
  invitation_epoch: "none" | "pre_fix" | "post_fix";
  needs_reinvite: boolean;
  jobs_total: number;
  jobs_draft: number;
  jobs_pending: number;
  jobs_active: number;
  jobs_expiring: number;
  last_activity: string | null;
  signals: string[];
  next_action: string;
};

export const OUTREACH_STATE_LABELS: Record<string, string> = {
  not_contacted: "Not contacted",
  contacted: "Contacted",
  interested: "Interested",
  follow_up_required: "Follow-up required",
  invitation_invalid_pre_fix: "Invitation predates fix",
  invitation_created: "Invitation created",
  invitation_shared: "Invitation shared",
  invitation_accepted: "Invitation accepted",
  employer_activated: "Employer activated",
  first_job_started: "First job started",
  first_job_published: "First job published",
  not_interested: "Not interested",
};

export async function getProspectBoard(
  signal?: string, city?: string, category?: string,
): Promise<ProspectBoardRow[]> {
  return unwrap<ProspectBoardRow[]>(await rpc("jobs_admin_prospect_board", {
    _signal: signal ?? null,
    _city: city && city !== "all" ? city : null,
    _category: category && category !== "all" ? category : null,
  })) ?? [];
}

export async function recordProspectOutreach(input: {
  id: string; stage?: string | null; channel?: string | null;
  note?: string | null; contacted?: boolean; linkShared?: boolean;
}): Promise<void> {
  unwrap(await rpc("jobs_admin_record_outreach", {
    _id: input.id,
    _stage: input.stage ?? null,
    _channel: input.channel ?? null,
    _note: input.note ?? null,
    _contacted: input.contacted ?? true,
    _link_shared: input.linkShared ?? false,
  }));
}

export async function setEmployerFoundingPilot(employerId: string, on: boolean): Promise<void> {
  unwrap(await rpc("jobs_admin_set_founding_pilot", { _employer_id: employerId, _on: on }));
}

export type ProspectDuplicate = {
  kind: string; ref: string; label: string; detail: string; match_on: string;
};

export async function checkProspectDuplicates(payload: Record<string, unknown>): Promise<ProspectDuplicate[]> {
  return unwrap<ProspectDuplicate[]>(await rpc("jobs_admin_prospect_duplicates", { _payload: payload })) ?? [];
}

export async function createStaffAssistedDraft(
  employerId: string,
  payload: Record<string, unknown>,
): Promise<string> {
  return unwrap<string>(await rpc("jobs_admin_create_draft_for_employer", {
    _employer_id: employerId, _payload: payload,
  }));
}

/* ------------------------------------------------- error UX contract

   Jobs RPCs raise human-readable validation errors ("Select a job category
   before continuing"). Anything else — a NOT NULL violation, unique clash,
   FK failure — is a backend defect and must never reach an employer or
   candidate verbatim. Translate those, but keep the raw error in the console
   so real defects stay diagnosable. */
export function jobsErrorMessage(e: unknown, fallback = "Something went wrong. Please try again."): string {
  const raw = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  if (raw) console.error("[jobs] rpc error", e);
  if (!raw) return fallback;
  if (/null value in column|violates not-null|not-null constraint/i.test(raw)) {
    if (/category_slug/i.test(raw)) return "Select a job category before continuing.";
    return "A required field is missing. Please review the form and try again.";
  }
  if (/duplicate key|unique constraint/i.test(raw)) return "That record already exists.";
  if (/violates foreign key/i.test(raw)) return "A linked record is missing or no longer available.";
  if (/permission denied|row-level security|not authorized/i.test(raw)) return "You do not have access to do that.";
  if (/invalid input (value|syntax)/i.test(raw)) return "One of the selected values isn't valid. Please review the form.";
  return raw;
}
