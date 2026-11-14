/**
 * DesiHerald Deals — D4 supply activation API.
 *
 * Every call below is a thin wrapper around a server-side RPC. The server is
 * the only authority for staff permission, qualification signals, invitation
 * tokens, activation stage and pilot readiness. Nothing here recomputes them.
 */
import { supabase } from "@/integrations/supabase/client";

export type ActivationStage =
  | "identified" | "qualified" | "contacted" | "invited" | "accepted"
  | "deal_started" | "deal_submitted" | "activated"
  | "not_interested" | "unresponsive" | "paused" | "disqualified";

export const PIPELINE_STAGES: ActivationStage[] = [
  "identified", "qualified", "contacted", "invited", "accepted",
  "deal_started", "deal_submitted", "activated",
];

export const STAGE_LABEL: Record<ActivationStage, string> = {
  identified: "Identified",
  qualified: "Qualified",
  contacted: "Contacted",
  invited: "Invited",
  accepted: "Accepted",
  deal_started: "Deal started",
  deal_submitted: "Deal submitted",
  activated: "Activated",
  not_interested: "Not interested",
  unresponsive: "Unresponsive",
  paused: "Paused",
  disqualified: "Disqualified",
};

export type OutreachChannel = "phone" | "email" | "message" | "in_person" | "other";
export type OutreachOutcome =
  | "reached" | "interested" | "follow_up" | "no_answer" | "not_interested" | "invalid_contact";

export type ProspectRow = {
  id: string;
  name: string;
  slug: string | null;
  category: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  verified: boolean | null;
  biz_status: string;
  claimed: boolean;
  active_deals: number;
  total_deals: number;
  stage: ActivationStage | null;
  priority: number | null;
  assigned_to: string | null;
  last_contacted_at: string | null;
  next_follow_up_at: string | null;
  invitation_sent_at: string | null;
  invitation_accepted_at: string | null;
  internal_note: string | null;
  source: string | null;
  score: number;
  reasons: string[] | null;
};

export type ProspectFilters = {
  q?: string | null;
  city?: string | null;
  state?: string | null;
  category?: string | null;
  stage?: string | null;
  assigned?: string | null;
  onlyQualified?: boolean;
  excludeActive?: boolean;
  limit?: number;
  offset?: number;
};

const rpc = async <T,>(fn: string, args: Record<string, unknown> = {}): Promise<T> => {
  const { data, error } = await (supabase as any).rpc(fn, args);
  if (error) throw error;
  return data as T;
};

export const activationErrorMessage = (e: unknown, fallback: string) => {
  const msg = (e as { message?: string } | null)?.message?.trim();
  if (!msg) return fallback;
  if (/not authorized/i.test(msg)) return "You do not have permission to do that.";
  if (/sign in/i.test(msg)) return "Please sign in to continue.";
  return msg;
};

export const fetchProspects = (f: ProspectFilters = {}) =>
  rpc<{ rows: ProspectRow[]; total: number; generated_at: string }>("admin_deals_prospects", {
    _q: f.q || null,
    _city: f.city || null,
    _state: f.state || null,
    _category: f.category || null,
    _stage: f.stage || null,
    _assigned: f.assigned || null,
    _only_qualified: !!f.onlyQualified,
    _exclude_active: f.excludeActive !== false,
    _limit: f.limit ?? 50,
    _offset: f.offset ?? 0,
  });

export const upsertProspect = (
  businessId: string,
  opts: { stage?: ActivationStage; priority?: number; note?: string; source?: string } = {},
) =>
  rpc("admin_deals_upsert_prospect", {
    _business_id: businessId,
    _stage: opts.stage ?? null,
    _priority: opts.priority ?? null,
    _note: opts.note ?? null,
    _source: opts.source ?? "directory",
  });

export const assignProspect = (businessId: string, assignee: string | null) =>
  rpc("admin_deals_assign_prospect", { _business_id: businessId, _assignee: assignee });

export const logOutreach = (input: {
  businessId: string;
  channel: OutreachChannel;
  outcome: OutreachOutcome;
  note?: string;
  nextFollowUp?: string | null;
}) =>
  rpc("admin_deals_log_outreach", {
    _business_id: input.businessId,
    _channel: input.channel,
    _outcome: input.outcome,
    _note: input.note ?? null,
    _next_follow_up: input.nextFollowUp ?? null,
  });

export type Invitation = {
  id: string;
  business_id: string;
  token: string;
  status: "pending" | "accepted" | "expired" | "revoked";
  recipient_email: string | null;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
  delivery_state: string;
};

export const inviteBusiness = (input: {
  businessId: string;
  email?: string;
  name?: string;
  note?: string;
  ttlDays?: number;
}) =>
  rpc<Invitation>("admin_deals_invite_business", {
    _business_id: input.businessId,
    _email: input.email ?? null,
    _name: input.name ?? null,
    _note: input.note ?? null,
    _ttl_days: input.ttlDays ?? null,
  });

export const revokeInvitation = (id: string, reason?: string) =>
  rpc<Invitation>("admin_deals_revoke_invitation", { _invitation_id: id, _reason: reason ?? null });

export type InvitationPreview = {
  valid: boolean;
  reason: string;
  status: "pending" | "accepted" | "expired" | "revoked" | "not_found" | "missing";
  business: { id: string; name: string; slug: string; city: string | null; state: string | null; category: string | null } | null;
  expires_at: string | null;
  authorized: boolean;
};

export const previewInvitation = (token: string) =>
  rpc<InvitationPreview>("deals_invitation_preview", { _token: token });

export const acceptInvitation = (token: string) =>
  rpc<{ business_id: string; business_name: string; business_slug: string }>(
    "deals_accept_invitation", { _token: token });

export type ActivationOverview = {
  funnel: Record<string, number>;
  timing: Record<string, number | null>;
  invitations: { pending: number; accepted: number; expired: number; revoked: number };
  supply: { active_deals: number; active_businesses: number };
  recently_activated: { business_id: string; business_name: string; first_deal_active_at: string; stage: ActivationStage }[];
  business_performance: {
    business_id: string; business_name: string; active_deals: number;
    impressions: number; detail_views: number; claims: number; redemptions: number;
  }[];
  window_days: number;
  generated_at: string;
};

export const fetchOverview = (days = 30) =>
  rpc<ActivationOverview>("admin_deals_activation_overview", { _days: days });

export type GapRow = {
  city: string | null;
  category: string | null;
  eligible: number;
  qualified: number;
  contacted: number;
  invited: number;
  accepted: number;
  publishers: number;
  active_deals: number;
};

export const fetchSupplyGaps = () =>
  rpc<{ by_city: GapRow[]; by_category: GapRow[]; by_city_category: GapRow[]; generated_at: string }>(
    "admin_deals_supply_gaps");

export type FollowUpRow = {
  business_id: string;
  business_name: string;
  city: string | null;
  stage: ActivationStage;
  [k: string]: unknown;
};

export const fetchFollowUps = () =>
  rpc<Record<string, FollowUpRow[] | string>>("admin_deals_followups");

export type PilotGate = { key: string; label: string; actual: number; target: number; ok: boolean };
export type PilotReadiness = {
  launch_stage: "internal_testing" | "supply_building" | "limited_pilot" | "public_launch";
  targets: Record<string, number>;
  metrics: Record<string, number>;
  gates: PilotGate[];
  ready: boolean;
  exclusion_rule: string;
  generated_at: string;
};

export const fetchPilotReadiness = () => rpc<PilotReadiness>("admin_deals_pilot_readiness");

export const setLaunchSettings = (payload: Record<string, unknown>) =>
  rpc("admin_deals_set_launch_settings", { _payload: payload });

export const fetchBusinessDetail = (businessId: string) =>
  rpc<{
    business: Record<string, any> | null;
    activation: Record<string, any> | null;
    outreach: Record<string, any>[];
    invitations: Invitation[];
    deals: { id: string; title: string; status: string; slug: string; ends_at: string | null }[];
  }>("admin_deals_business_detail", { _business_id: businessId });

export const invitationLink = (token: string) =>
  `${typeof window !== "undefined" ? window.location.origin : ""}/deals/invite/${token}`;
