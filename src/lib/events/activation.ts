import { supabase } from "@/integrations/supabase/client";
import { approveSensitiveAction } from "@/lib/account/security";

/**
 * E4 — Supply activation & growth infrastructure.
 *
 * Every call below is a server-side function. The client never writes
 * attribution, verification, featured placement or invitation state directly.
 */

const rpc = (name: string, args?: Record<string, unknown>) =>
  (supabase.rpc as any)(name, args ?? {});

export interface ActivationOverview {
  supply: {
    upcoming_total: number;
    next_7_days: number;
    next_14_days: number;
    next_30_days: number;
    next_90_days: number;
    free_events: number;
    featured_active: number;
  };
  organizers: {
    total: number;
    with_live_event: number;
    repeat: number;
    verified: number;
    unverified: number;
    suspended: number;
  };
  diversity: { cities: number; categories: number; sources: Record<string, number> };
  pipeline: {
    draft: number;
    pending: number;
    correction_required: number;
    rejected_30d: number;
    awaiting_organizer_confirmation: number;
    possible_duplicates: number;
  };
  invitations: Record<string, number>;
  notifications: { pending: number; sent: number; blocked: number; failed: number };
  email: { delivery_enabled: boolean; reason: string | null };
  promotion_requests: { new: number; total: number };
  thresholds: { events: number; organizers: number; cities: number; categories: number };
  generated_at: string;
}


export interface SupplyGap {
  dimension: "city" | "category" | "week";
  label: string;
  upcoming_count: number;
  next_30_count: number;
  organizers: number;
}

export interface OrganizerPipelineRow {
  id: string;
  name: string;
  slug: string;
  email: string | null;
  city: string | null;
  verification_state: "unverified" | "verified" | "suspended";
  is_active: boolean;
  business_id: string | null;
  created_at: string;
  activated_at: string | null;
  total_events: number;
  live_events: number;
  pending_events: number;
  last_event_at: string | null;
  stage: "registered" | "in_review" | "publishing" | "dormant" | "inactive";
}

export interface InvitationRow {
  id: string;
  token: string;
  email: string;
  organizer_name: string;
  city: string | null;
  state: string | null;
  note: string | null;
  status: "sent" | "opened" | "accepted" | "expired" | "revoked";
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

export interface FeaturedRow {
  id: string;
  title: string;
  slug: string;
  city: string | null;
  category: string;
  starts_at: string;
  featured_from: string | null;
  featured_until: string | null;
  featured_note: string | null;
  window_state: "scheduled" | "active" | "expired" | "inactive";
}

export interface NotificationRow {
  id: string;
  kind: string;
  recipient: string;
  subject: string;
  status: "pending" | "sent" | "failed" | "blocked" | "cancelled";
  attempts: number;
  last_error: string | null;
  last_attempt_at: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface PerformanceRow {
  event_id: string;
  title: string;
  city: string | null;
  category: string;
  starts_at: string;
  organizer_name: string | null;
  impressions: number;
  detail_views: number;
  registration_clicks: number;
  saves: number;
  shares: number;
}

export interface PromotionInterestRow {
  id: string;
  event_id: string | null;
  event_title: string | null;
  organizer_id: string | null;
  organizer_name: string | null;
  contact_email: string | null;
  package_interest: string | null;
  notes: string | null;
  status: "new" | "contacted" | "converted" | "declined";
  created_at: string;
}

export interface DuplicateCandidate {
  id: string;
  title: string;
  slug: string;
  starts_at: string;
  city: string | null;
  location: string | null;
  organizer_name: string | null;
  moderation_status: string;
  is_public: boolean;
  score: number;
  reason: string;
}


async function unwrap<T>(promise: any): Promise<T> {
  const { data, error } = await promise;
  if (error) throw error;
  return data as T;
}

export const getActivationOverview = () =>
  unwrap<ActivationOverview>(rpc("admin_events_activation_overview"));

export const getSupplyGaps = () => unwrap<SupplyGap[]>(rpc("admin_events_supply_gaps"));

export const getOrganizerPipeline = () =>
  unwrap<OrganizerPipelineRow[]>(rpc("admin_events_organizer_pipeline"));

export const getInvitations = () => unwrap<InvitationRow[]>(rpc("admin_events_invitations"));

export const inviteOrganizer = (input: {
  email: string;
  organizer_name: string;
  city?: string | null;
  state?: string | null;
  note?: string | null;
}) =>
  unwrap<InvitationRow>(
    rpc("admin_events_invite_organizer", {
      _email: input.email,
      _organizer_name: input.organizer_name,
      _city: input.city || null,
      _state: input.state || null,
      _note: input.note || null,
    }),
  );

export const revokeInvitation = (id: string) =>
  unwrap<InvitationRow>(rpc("admin_events_revoke_invitation", { _id: id }));

export const lookupInvitation = (token: string) =>
  unwrap<{ valid: boolean; reason?: string; organizer_name?: string; email?: string; city?: string; note?: string }>(
    rpc("events_invitation_lookup", { _token: token }),
  );

export const acceptInvitation = (token: string) =>
  unwrap<{ organizer_id: string; already: boolean }>(rpc("events_accept_invitation", { _token: token }));

export const setOrganizerVerification = (
  organizerId: string,
  state: "unverified" | "verified" | "suspended",
  note?: string,
) => {
  const args = {
      _organizer_id: organizerId,
      _state: state,
      _note: note || null,
  };
  return approveSensitiveAction("admin_events_set_organizer_verification",args)
    .then(()=>unwrap(rpc("admin_events_set_organizer_verification",args)));
};

export const staffCreateEvent = (payload: Record<string, unknown>) =>
  unwrap<string>(rpc("admin_events_create_event", { _payload: payload }));

export const stageImport = (rows: unknown[], source = "manual") =>
  unwrap<{ job_id: string; created: number; skipped: number; duplicates_flagged: number; results: any[] }>(
    rpc("admin_events_import_stage", { _rows: rows, _source: source }),
  );

export const confirmOrganizerEvent = (eventId: string) =>
  unwrap<boolean>(rpc("events_confirm_organizer_event", { _event_id: eventId }));

export const getFeaturedInventory = () => unwrap<FeaturedRow[]>(rpc("admin_events_featured_inventory"));

export const setFeatured = (eventId: string, from: string | null, until: string | null, note?: string) =>
  unwrap<boolean>(
    rpc("admin_event_set_featured", { _event_id: eventId, _from: from, _until: until, _note: note || null }),
  );

export const clearFeatured = (eventId: string) =>
  unwrap<boolean>(rpc("admin_event_clear_featured", { _event_id: eventId }));

export const getNotifications = (status?: string) =>
  unwrap<NotificationRow[]>(rpc("admin_events_notifications", { _status: status ?? null }));

export const retryNotification = (id: string) =>
  unwrap<boolean>(rpc("admin_events_retry_notification", { _id: id }));

export const getAdminPerformance = (days = 30) =>
  unwrap<PerformanceRow[]>(rpc("admin_events_performance", { _days: days }));

export const getOrganizerPerformance = (organizerId: string, days = 30) =>
  unwrap<{
    window_days: number;
    totals: Record<string, number>;
    per_event: Array<{ event_id: string; title: string; starts_at: string; impressions: number; detail_views: number; registration_clicks: number }>;
  }>(rpc("events_organizer_performance", { _organizer_id: organizerId, _days: days }));

export const getPromotionInterest = () =>
  unwrap<PromotionInterestRow[]>(rpc("admin_events_promotion_interest"));

export const setPromotionStatus = (id: string, status: string) =>
  unwrap<boolean>(rpc("admin_events_set_promotion_status", { _id: id, _status: status }));

export const submitPromotionInterest = (input: {
  eventId?: string | null;
  packageInterest?: string | null;
  notes?: string | null;
  contactEmail?: string | null;
}) =>
  unwrap<string>(
    rpc("events_submit_promotion_interest", {
      _event_id: input.eventId ?? null,
      _package: input.packageInterest ?? null,
      _notes: input.notes ?? null,
      _contact_email: input.contactEmail ?? null,
    }),
  );

export const duplicateCandidates = (title: string, startsAt: string | null, city?: string | null, excludeId?: string | null) =>
  unwrap<DuplicateCandidate[]>(
    rpc("events_duplicate_candidates", {
      _title: title,
      _starts_at: startsAt,
      _city: city || null,
      _exclude_id: excludeId || null,
    }),
  );

/** Pilot readiness is judged against the same thresholds the backend reports. */
export function pilotReadiness(o: ActivationOverview) {
  const checks = [
    { key: "events", label: "Upcoming live events", value: o.supply.upcoming_total, target: o.thresholds.events },
    { key: "organizers", label: "Organizers with a live event", value: o.organizers.with_live_event, target: o.thresholds.organizers },
    { key: "cities", label: "Cities covered", value: o.diversity.cities, target: o.thresholds.cities },
    { key: "categories", label: "Categories covered", value: o.diversity.categories, target: o.thresholds.categories },
  ];
  const met = checks.filter((c) => c.value >= c.target).length;
  return { checks, met, total: checks.length, ready: met === checks.length };
}

export interface PromotableEvent {
  id: string;
  title: string;
  starts_at: string;
  city: string | null;
}

/**
 * Events the signed-in user may request promotion for. The same rules are
 * re-checked server-side by events_submit_promotion_interest.
 */
export async function getMyPromotableEvents(userId: string): Promise<PromotableEvent[]> {
  const { data: orgs } = await supabase.from("event_organizers").select("id").eq("user_id", userId);
  const orgIds = ((orgs as any[]) ?? []).map((o) => o.id);
  const ownership = orgIds.length
    ? `submitter_id.eq.${userId},organizer_id.in.(${orgIds.join(",")})`
    : `submitter_id.eq.${userId}`;

  const { data, error } = await supabase
    .from("events")
    .select("id, title, starts_at, city")
    .eq("status", "published")
    .eq("moderation_status", "approved")
    .is("cancelled_at", null)
    .not("is_test", "is", true)
    .gte("starts_at", new Date().toISOString())
    .or(ownership)
    .order("starts_at", { ascending: true })
    .limit(50);
  if (error) throw error;
  return ((data as any[]) ?? []).map((e) => ({
    id: e.id, title: e.title, starts_at: e.starts_at, city: e.city,
  }));

}

