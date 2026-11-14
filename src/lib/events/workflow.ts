import { supabase } from "@/integrations/supabase/client";

/**
 * E2 — Organizer Activation & Publishing Workflow.
 *
 * Every state transition below is executed by a server-side function.
 * The client never writes `status`, `moderation_status`, review or
 * cancellation fields directly — the database rejects those attempts.
 */

export type EventModerationStatus =
  | "draft"
  | "pending"
  | "correction_required"
  | "approved"
  | "rejected"
  | "archived";

export interface EventStateMeta {
  label: string;
  tone: "muted" | "warning" | "success" | "danger" | "info";
  organizerHint: string;
  editable: boolean;
}

export const EVENT_STATE: Record<EventModerationStatus, EventStateMeta> = {
  draft: {
    label: "Draft",
    tone: "muted",
    organizerHint: "Only you can see this. Complete the details and submit it for review.",
    editable: true,
  },
  pending: {
    label: "In review",
    tone: "info",
    organizerHint: "Our team is reviewing this event. You can still edit while you wait.",
    editable: true,
  },
  correction_required: {
    label: "Changes requested",
    tone: "warning",
    organizerHint: "Our team asked for changes. Update the event and resubmit.",
    editable: true,
  },
  approved: {
    label: "Published",
    tone: "success",
    organizerHint: "This event is live. Major changes send it back for a quick re-review.",
    editable: true,
  },
  rejected: {
    label: "Not approved",
    tone: "danger",
    organizerHint: "This event was not approved. Review the reason, fix it and resubmit.",
    editable: true,
  },
  archived: {
    label: "Archived",
    tone: "muted",
    organizerHint: "This event has been archived by our team.",
    editable: false,
  },
};

export const stateMeta = (status?: string | null): EventStateMeta =>
  EVENT_STATE[(status ?? "draft") as EventModerationStatus] ?? EVENT_STATE.draft;

export const toneClass = (tone: EventStateMeta["tone"]) =>
  ({
    muted: "bg-muted text-muted-foreground",
    info: "bg-primary/10 text-primary",
    warning: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
    success: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
    danger: "bg-destructive/10 text-destructive",
  })[tone];

/** Turns a backend error into a message that is safe and useful for organizers. */
export function eventErrorMessage(err: any): string {
  const raw = String(err?.message ?? "");
  console.error("[events] workflow failure", { code: err?.code, raw, details: err?.details, hint: err?.hint });
  if (err?.code === "42501" || /row-level security|permission denied|not authorized/i.test(raw)) {
    return "You don't have permission to do that.";
  }
  if (/fetch|network|Failed to fetch/i.test(raw)) {
    return "We couldn't reach the events service. Check your connection and try again.";
  }
  // Internal database failures (schema/type/constraint faults) must never reach users.
  const internal =
    typeof err?.code === "string" && /^(0A|22|23|25|38|39|40|42|53|54|55|57|58|XX)/.test(err.code);
  if (internal || /has no field|column .* does not exist|function .* does not exist|relation .* does not exist|syntax error|duplicate key|violates/i.test(raw)) {
    return "Something went wrong on our side. Please try again.";
  }
  // Validation exceptions raised by the workflow functions are user-facing by design.
  const cleaned = raw.replace(/^.*?:\s*/, "").trim();
  return cleaned || "Something went wrong. Please try again.";
}


/** Local mirror of the server-side completeness rules, used for progress UI only. */
export interface CompletenessInput {
  title?: string | null;
  description?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  category?: string | null;
  organizer_id?: string | null;
  is_virtual?: boolean | null;
  is_hybrid?: boolean | null;
  virtual_url?: string | null;
  location?: string | null;
  city?: string | null;
  cover_image?: string | null;
}

export function missingRequirements(e: CompletenessInput): string[] {
  const out: string[] = [];
  if (!e.title?.trim()) out.push("Event title");
  if ((e.description ?? "").trim().length < 30) out.push("Description (30+ characters)");
  if (!e.starts_at) out.push("Start date and time");
  if (e.ends_at && e.starts_at && new Date(e.ends_at) <= new Date(e.starts_at)) out.push("End time after start time");
  if (!e.category) out.push("Category");
  if (!e.organizer_id) out.push("Organizer profile");
  if (e.is_virtual && !(e.virtual_url ?? "").trim()) out.push("Online access link");
  if ((!e.is_virtual || e.is_hybrid) && (!(e.location ?? "").trim() || !(e.city ?? "").trim()))
    out.push("Venue name and city");
  return out;
}

export function completeness(e: CompletenessInput): number {
  const checks = [
    !!e.title?.trim(),
    (e.description ?? "").trim().length >= 30,
    !!e.starts_at,
    !!e.category,
    !!e.organizer_id,
    e.is_virtual ? !!(e.virtual_url ?? "").trim() : !!(e.location ?? "").trim() && !!(e.city ?? "").trim(),
    !!(e.cover_image ?? "").trim(),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

// ---------------------------------------------------------------- actions

export async function submitEventForReview(eventId: string) {
  const { data, error } = await supabase.rpc("event_submit_for_review", { _event_id: eventId });
  if (error) throw error;
  return (Array.isArray(data) ? data[0] : data) as { status: string; moderation_status: string };
}

export async function reviewEvent(
  eventId: string,
  decision: "approve" | "request_correction" | "reject",
  notes?: string,
) {
  const { data, error } = await supabase.rpc("event_admin_review", {
    _event_id: eventId,
    _decision: decision,
    _notes: notes ?? null,
  });
  if (error) throw error;
  return (Array.isArray(data) ? data[0] : data) as { status: string; moderation_status: string };
}

export async function cancelEvent(eventId: string, reason: string) {
  const { error } = await supabase.rpc("event_cancel", { _event_id: eventId, _reason: reason });
  if (error) throw error;
}

export async function fetchModerationLog(eventId: string) {
  const { data, error } = await supabase
    .from("event_moderation_logs")
    .select("id, action, notes, created_at")
    .eq("event_id", eventId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}
