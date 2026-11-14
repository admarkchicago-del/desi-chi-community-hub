import { supabase } from "@/integrations/supabase/client";
import { newsErrorMessage } from "@/lib/news/lifecycle";

/**
 * DesiHerald News — N7 editorial operations client.
 *
 * Every call is a server-side RPC. Staff permission checks, audit logging and
 * all aggregation happen in Postgres; the browser only renders the results.
 */

export type ContributorStatus =
  | "prospect" | "invited" | "active" | "inactive" | "suspended" | "archived";

export type AssignmentStatus =
  | "open" | "assigned" | "in_progress" | "converted" | "completed" | "cancelled";

export type ContributorRow = {
  id: string;
  display_name: string;
  status: ContributorStatus;
  contact_email: string | null;
  city_id: string | null;
  state_code: string | null;
  user_id: string | null;
  author_id: string | null;
  byline: string | null;
  primary_editor_id: string | null;
  primary_editor_name: string | null;
  sections: string[];
  states: string[];
  cities: string[];
  topics: string[];
  activated_at: string | null;
  last_activity_at: string | null;
  first_published_at: string | null;
  published_count: number;
  draft_count: number;
  in_review_count: number;
  open_assignments: number;
  is_inactive_signal: boolean;
  total_count: number;
};

export type AssignmentRow = {
  id: string;
  working_title: string;
  brief: string | null;
  status: AssignmentStatus;
  contributor_id: string | null;
  contributor_name: string | null;
  editor_id: string | null;
  editor_name: string | null;
  category_slug: string | null;
  topic_slug: string | null;
  city_name: string | null;
  state_code: string | null;
  due_date: string | null;
  source_kind: string | null;
  source_query: string | null;
  article_id: string | null;
  article_title: string | null;
  article_state: string | null;
  notes: string | null;
  created_at: string;
  age_days: number;
  total_count: number;
};

export type CoverageRow = {
  key: string;
  label: string;
  active_contributors: number;
  drafts: number;
  in_review: number;
  approved: number;
  scheduled: number;
  published_recent: number;
  demand_views: number;
  demand_searches: number;
  open_assignments: number;
  status: string;
};

export type AgingRow = {
  id: string;
  title: string;
  editorial_state: string;
  category: string | null;
  author_name: string | null;
  editor_name: string | null;
  age_hours: number;
  updated_at: string;
  scheduled_at: string | null;
};

export type SearchGapRow = {
  query: string;
  executions: number;
  sessions: number;
  zero_results: number;
  last_searched: string;
  has_assignment: boolean;
  matching_articles: number;
};

export type EditorWorkloadRow = {
  editor_id: string;
  editor_name: string | null;
  contributors: number;
  awaiting_review: number;
  returned: number;
  scheduled: number;
  published_30d: number;
};

export type InvitationRow = {
  id: string;
  contributor_id: string;
  display_name: string | null;
  email: string;
  status: string;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
  invited_by_name: string | null;
};

export type OpsPipeline = {
  thresholds: Record<string, any>;
  states: Record<string, number>;
  published_24h: number;
  published_7d: number;
  published_30d: number;
  stale_drafts: number;
  long_review: number;
  approved_unscheduled: number;
  stale_returned: number;
  unassigned_review: number;
  contributors: {
    active: number; inactive_signal: number; invited: number; prospect: number; deactivated: number;
  };
  assignments: { open: number; assigned: number; overdue: number; converted: number };
};

export type ActivationFunnel = {
  prospects: number; contacted: number; invited: number; accepted: number;
  active: number; first_draft: number; first_published: number;
};

export type MyAssignmentRow = {
  id: string;
  working_title: string;
  brief: string | null;
  status: AssignmentStatus;
  category_slug: string | null;
  due_date: string | null;
  article_id: string | null;
  editor_name: string | null;
  created_at: string;
};

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc(fn, args);
  if (error) throw new Error(newsErrorMessage(error));
  return data as T;
}

export const newsOps = {
  // ---- Reporting ----------------------------------------------------------
  pipeline: () => rpc<OpsPipeline>("news_ops_pipeline"),
  funnel: () => rpc<ActivationFunnel>("news_ops_activation_funnel"),
  throughput: (days = 90) => rpc<Record<string, number | null>>("news_ops_throughput", { _days: days }),
  cadence: (days = 30) => rpc<{ d: string; count: number }[]>("news_ops_cadence", { _days: days }),
  aging: (bucket: string, limit = 50) => rpc<AgingRow[]>("news_ops_aging", { _bucket: bucket, _limit: limit }),
  coverage: (dimension: "section" | "topic" | "location" = "section", days = 30) =>
    rpc<CoverageRow[]>("news_ops_coverage", { _dimension: dimension, _days: days }),
  searchGaps: (days = 30, limit = 50) => rpc<SearchGapRow[]>("news_ops_search_gaps", { _days: days, _limit: limit }),
  editorWorkload: () => rpc<EditorWorkloadRow[]>("news_ops_editor_workload"),

  // ---- Contributors -------------------------------------------------------
  contributors: (opts: {
    status?: string | null; search?: string | null; section?: string | null;
    state?: string | null; editor?: string | null; inactiveOnly?: boolean;
    limit?: number; offset?: number;
  } = {}) => rpc<ContributorRow[]>("news_ops_contributors", {
    _status: opts.status ?? null,
    _search: opts.search ?? null,
    _section: opts.section ?? null,
    _state: opts.state ?? null,
    _editor: opts.editor ?? null,
    _inactive_only: opts.inactiveOnly ?? false,
    _limit: opts.limit ?? 50,
    _offset: opts.offset ?? 0,
  }),
  contributorDetail: (id: string) => rpc<Record<string, any>>("news_ops_contributor_detail", { _id: id }),
  upsertContributor: (payload: Record<string, unknown>) =>
    rpc<string>("news_ops_upsert_contributor", { _payload: payload }),
  setContributorStatus: (id: string, status: ContributorStatus, reason?: string) =>
    rpc("news_ops_set_contributor_status", { _id: id, _status: status, _reason: reason ?? null }),
  setPrimaryEditor: (id: string, editorId: string | null) =>
    rpc("news_ops_set_primary_editor", { _id: id, _editor_id: editorId }),
  setCoverage: (id: string, coverage: {
    sections?: string[] | null; topicSlugs?: string[] | null; cityIds?: string[] | null; stateCodes?: string[] | null;
  }) => rpc("news_ops_set_coverage", {
    _id: id,
    _sections: coverage.sections ?? null,
    _topic_slugs: coverage.topicSlugs ?? null,
    _city_ids: coverage.cityIds ?? null,
    _state_codes: coverage.stateCodes ?? null,
  }),
  addNote: (id: string, body: string) => rpc("news_ops_add_contributor_note", { _id: id, _body: body }),
  logOutreach: (id: string, channel: string, outcome?: string, note?: string) =>
    rpc("news_ops_log_outreach", { _id: id, _channel: channel, _outcome: outcome ?? null, _note: note ?? null }),

  // ---- Invitations --------------------------------------------------------
  invitations: (status?: string | null, limit = 100) =>
    rpc<InvitationRow[]>("news_ops_invitations", { _status: status ?? null, _limit: limit }),
  invite: (contributorId: string, opts: { email?: string; editorId?: string; expiresDays?: number } = {}) =>
    rpc<{ id: string; token: string; email: string }>("news_ops_invite_contributor", {
      _contributor_id: contributorId,
      _email: opts.email ?? null,
      _editor_id: opts.editorId ?? null,
      _expires_days: opts.expiresDays ?? 14,
    }),
  revokeInvitation: (id: string, reason?: string) =>
    rpc("news_ops_revoke_invitation", { _id: id, _reason: reason ?? null }),

  // ---- Assignments --------------------------------------------------------
  assignments: (opts: {
    status?: string | null; contributor?: string | null; section?: string | null;
    search?: string | null; limit?: number; offset?: number;
  } = {}) => rpc<AssignmentRow[]>("news_ops_assignments", {
    _status: opts.status ?? null,
    _contributor: opts.contributor ?? null,
    _section: opts.section ?? null,
    _search: opts.search ?? null,
    _limit: opts.limit ?? 100,
    _offset: opts.offset ?? 0,
  }),
  createAssignment: (payload: Record<string, unknown>, force = false) =>
    rpc<string>("news_ops_create_assignment", { _payload: payload, _force: force }),
  updateAssignment: (id: string, payload: Record<string, unknown>) =>
    rpc("news_ops_update_assignment", { _id: id, _payload: payload }),
  cancelAssignment: (id: string, reason?: string) =>
    rpc("news_ops_cancel_assignment", { _id: id, _reason: reason ?? null }),
  convertAssignment: (id: string, articleId: string) =>
    rpc("news_ops_convert_assignment", { _id: id, _article_id: articleId }),
  myAssignments: () => rpc<MyAssignmentRow[]>("news_my_assignments"),

  // ---- Settings -----------------------------------------------------------
  settings: () => rpc<Record<string, any>>("news_ops_settings_get"),
  updateSettings: (patch: Record<string, unknown>) => rpc("news_ops_settings_update", { _patch: patch }),

  // ---- Invitation acceptance (contributor-facing) -------------------------
  invitationPreview: (token: string) =>
    rpc<{ valid: boolean; reason?: string; email?: string; display_name?: string }>(
      "news_contributor_invitation_preview", { _token: token }),
  acceptInvitation: (token: string) =>
    rpc<{ contributor_id: string; status: string }>("news_accept_contributor_invitation", { _token: token }),
};

export const CONTRIBUTOR_STATUS_TONE: Record<ContributorStatus, string> = {
  prospect: "bg-muted text-muted-foreground",
  invited: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  active: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  inactive: "bg-muted text-muted-foreground",
  suspended: "bg-destructive/15 text-destructive",
  archived: "bg-muted text-muted-foreground",
};

export const ASSIGNMENT_STATUS_TONE: Record<AssignmentStatus, string> = {
  open: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  assigned: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  in_progress: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  converted: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  completed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  cancelled: "bg-muted text-muted-foreground",
};

/** A section/topic/place is under-supplied when demand exists but supply does not. */
export function coverageHealth(row: CoverageRow): "gap" | "thin" | "healthy" {
  const supply = row.published_recent + row.drafts + row.in_review + row.approved + row.scheduled;
  if (row.active_contributors === 0 && (row.demand_views > 0 || row.demand_searches > 0 || supply === 0)) return "gap";
  if (supply < 2 || row.active_contributors < 1) return "thin";
  return "healthy";
}
