/**
 * DesiHerald Reels — R9 supply activation & pilot readiness client.
 *
 * Every number rendered by the activation center comes from a server
 * aggregate. The browser never decides readiness, never recomputes a
 * threshold, and never derives a verdict: `reels_pilot_readiness` is the
 * single authority, and the UI only renders what it returns.
 */
import { supabase } from "@/integrations/supabase/client";

export type ProspectStage =
  | "prospect" | "contacted" | "invited" | "activated"
  | "first_draft" | "submitted" | "published" | "repeat_publisher" | "declined";

export const PROSPECT_STAGES: Array<{ value: ProspectStage; label: string }> = [
  { value: "prospect", label: "Prospect" },
  { value: "contacted", label: "Contacted" },
  { value: "invited", label: "Invited" },
  { value: "activated", label: "Account activated" },
  { value: "first_draft", label: "First draft" },
  { value: "submitted", label: "First submission" },
  { value: "published", label: "First approved Reel" },
  { value: "repeat_publisher", label: "Repeat publisher" },
  { value: "declined", label: "Declined" },
];

export const STAGE_LABEL: Record<string, string> =
  Object.fromEntries(PROSPECT_STAGES.map((s) => [s.value, s.label]));

export interface Prospect {
  id: string;
  display_name: string;
  organization: string | null;
  kind: string;
  city: string | null;
  state: string | null;
  category: string | null;
  stage: ProspectStage;
  contact_email: string | null;
  contact_phone: string | null;
  source: string;
  business_id: string | null;
  creator_user_id: string | null;
  notes: string | null;
  next_action: string | null;
  next_action_at: string | null;
  last_contacted_at: string | null;
  invited_at: string | null;
  activated_at: string | null;
  first_submission_at: string | null;
  first_published_at: string | null;
  approved_reels: number;
  last_outreach_at: string | null;
  outreach_count: number;
  open_invitations: number;
  updated_at: string;
}

export interface OutreachEntry {
  id: string;
  prospect_id: string;
  occurred_at: string;
  channel: string;
  status: string;
  notes: string | null;
  next_action: string | null;
  next_action_at: string | null;
}

export interface Invitation {
  id: string;
  prospect_id: string | null;
  prospect_name: string | null;
  invited_name: string;
  invited_email: string | null;
  note: string | null;
  status: "pending" | "accepted" | "expired" | "revoked";
  token: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
}

export interface PilotSettings {
  pilot_market_city: string | null;
  pilot_market_state: string | null;
  pilot_started_at: string | null;
  pilot_ends_at: string | null;
  pilot_audience_scope: string;
  target_approved_reels: number;
  target_reels_last_7d: number;
  target_active_creators: number;
  target_repeat_creators: number;
  target_external_creators: number;
  target_active_categories: number;
  target_market_reels: number;
  max_top_creator_share: number;
  max_sponsored_share: number;
  max_pending_queue: number;
  max_open_reports: number;
  moderation_owner: string | null;
  commercial_owner: string | null;
  escalation_owner: string | null;
}

export type CriterionStatus = "PASS" | "NOT READY" | "BLOCKED" | "NOT ENOUGH DATA";

export interface Criterion {
  key: string;
  group: string;
  label: string;
  target: number | string | null;
  actual: number | string | null;
  status: CriterionStatus;
  note?: string;
}

export interface PilotReadiness {
  generated_at: string;
  settings: PilotSettings;
  supply: Record<string, number>;
  quality_issues: Array<{ id: string; title: string; issues: string[] }>;
  creators: Record<string, number>;
  concentration: { top_creator_share: number | null; top3_creator_share: number | null; staff_reels: number; external_reels: number };
  categories: Array<{ category: string; approved: number; last_7d: number }>;
  active_categories: number;
  markets: Array<{ city: string; state: string; approved: number; creators: number }>;
  pilot_market: {
    city: string | null; state: string | null; approved: number; creators: number;
    strongest_city: string | null; strongest_state: string | null;
    strongest_approved: number; strongest_creators: number;
  };
  cross_module: Record<string, number>;
  operations: Record<string, number | null>;
  commercial: Record<string, number | null>;
  funnel: Record<string, number>;
  criteria: Criterion[];
  verdict: "PILOT GO" | "CONDITIONAL PILOT GO" | "NO-GO";
}

export interface SupplyGaps {
  events: Array<{ id: string; title: string; city: string | null; state: string | null; starts_at: string }>;
  deals: Array<{ id: string; title: string; city: string | null; state: string | null; end_date: string | null }>;
  businesses: Array<{ id: string; name: string; city: string | null; state: string | null }>;
  news: Array<{ id: string; title: string; published_at: string | null }>;
}

const call = async <T,>(fn: string, args?: Record<string, unknown>): Promise<T> => {
  const { data, error } = await supabase.rpc(fn as never, (args ?? {}) as never);
  if (error) throw error;
  return data as T;
};

export const reelsActivation = {
  readiness: () => call<PilotReadiness>("reels_pilot_readiness"),
  supplyGaps: (limit = 20) => call<SupplyGaps>("admin_reels_supply_gaps", { _limit: limit }),
  prospects: (stage?: string, q?: string) =>
    call<Prospect[]>("admin_reels_prospects", { _stage: stage ?? null, _q: q ?? null }),
  upsertProspect: (payload: Record<string, unknown>, id?: string) =>
    call<string>("admin_reels_upsert_prospect", { _payload: payload, _id: id ?? null }),
  deleteProspect: (id: string) => call<void>("admin_reels_delete_prospect", { _id: id }),
  outreach: (prospectId: string) =>
    call<OutreachEntry[]>("admin_reels_prospect_outreach", { _prospect_id: prospectId }),
  logOutreach: (args: { prospectId: string; channel: string; status: string; notes?: string; nextAction?: string; nextActionAt?: string }) =>
    call<string>("admin_reels_log_outreach", {
      _prospect_id: args.prospectId, _channel: args.channel, _status: args.status,
      _notes: args.notes ?? null, _next_action: args.nextAction ?? null,
      _next_action_at: args.nextActionAt ?? null,
    }),
  invitations: (status?: string) => call<Invitation[]>("admin_reels_invitations", { _status: status ?? null }),
  createInvitation: (args: { prospectId?: string; name: string; email?: string; days?: number; note?: string }) =>
    call<{ id: string; token: string }>("admin_reels_create_invitation", {
      _prospect_id: args.prospectId ?? null, _invited_name: args.name,
      _invited_email: args.email ?? null, _days: args.days ?? 14, _note: args.note ?? null,
    }),
  revokeInvitation: (id: string) => call<void>("admin_reels_revoke_invitation", { _id: id }),
  settings: () => call<PilotSettings>("admin_reels_pilot_settings"),
  setSettings: (payload: Record<string, unknown>) =>
    call<PilotSettings>("admin_reels_set_pilot_settings", { _payload: payload }),
  acceptInvitation: (token: string) =>
    call<{ ok: boolean; reason: string; prospect_id?: string | null }>("reels_accept_invitation", { _token: token }),
};

export const invitationUrl = (token: string) => `${window.location.origin}/reels/invite/${token}`;

export const activationError = (e: unknown): string => {
  const msg = (e as { message?: string })?.message ?? "";
  if (/Not authorized/i.test(msg)) return "You do not have access to Reels activation.";
  return msg || "Something went wrong. Please try again.";
};
