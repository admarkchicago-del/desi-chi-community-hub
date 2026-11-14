/**
 * DesiHerald Reels — R4 staff moderation client.
 *
 * Every read and write goes through a server-authoritative, authorization-gated
 * RPC. This module never touches `public.reels` columns directly and never
 * persists signed media URLs. Authorization is enforced in Postgres:
 *
 *  • `reels_can_view`       — may open the moderation queue / review screen
 *  • `reels_can_review`     — may approve, reject, archive, note, correct metadata
 *  • `reels_can_commercial` — may change featured / sponsored placement
 */
import { supabase } from "@/integrations/supabase/client";

export type ReelAdminStatus = "draft" | "pending" | "approved" | "rejected" | "archived";
export type QueueTab = ReelAdminStatus | "all" | "missing_poster";

export interface ReelCapabilities {
  can_view: boolean;
  can_review: boolean;
  can_commercial: boolean;
}

export interface QueueRow {
  id: string;
  slug: string | null;
  title: string;
  caption: string | null;
  status: ReelAdminStatus;
  category: string | null;
  source_type: "upload" | "youtube";
  video_path: string | null;
  thumbnail_path: string | null;
  youtube_id: string | null;
  embed_url: string | null;
  duration_seconds: number | null;
  location: string | null;
  city: string | null;
  state: string | null;
  user_id: string;
  creator_name: string | null;
  business_id: string | null;
  deal_id: string | null;
  event_id: string | null;
  is_sponsored: boolean;
  is_featured: boolean;
  sponsor_label: string | null;
  rejection_reason: string | null;
  reviewed_at: string | null;
  submitted_at: string | null;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  open_reports: number;
  rejection_count: number;
  is_resubmission: boolean;
  total_count: number;
}

export interface QueueCounts {
  missing_poster?: number;
  pending: number;
  rejected: number;
  approved: number;
  draft: number;
  archived: number;
  all_reels: number;
  open_reports: number;
}

export interface TimelineEvent {
  id: string;
  action: string;
  actor_id: string | null;
  actor_name: string | null;
  diff: Record<string, unknown> | null;
  created_at: string;
}

export interface ModerationNote {
  id: string;
  note: string;
  author_id: string;
  author_name: string | null;
  created_at: string;
}

export interface ReelReportRow {
  id: string;
  reel_id: string;
  reason: string;
  details: string | null;
  status: "open" | "dismissed" | "actioned";
  created_at: string;
  reviewed_at: string | null;
  reviewer_name: string | null;
  resolution: string | null;
  resolution_notes: string | null;
  reel_title: string;
  reel_slug: string | null;
  reel_status: ReelAdminStatus;
  reel_thumbnail_path: string | null;
  reel_open_reports: number;
  total_count: number;
}

export interface ReelDetailPayload {
  reel: Record<string, any>;
  creator: {
    user_id: string;
    display_name: string | null;
    total_reels: number;
    approved_reels: number;
    rejected_reels: number;
    archived_reels: number;
    member_since: string | null;
  } | null;
  business: { id: string; name: string } | null;
  deal: { id: string; title: string } | null;
  event: { id: string; title: string } | null;
  news: { id: string; title: string } | null;
  open_reports: number;
  total_reports: number;
  duplicate_signals: { same_media: number; same_title: number; same_youtube: number };
}

export interface QueueFilters {
  status?: QueueTab;
  q?: string | null;
  category?: string | null;
  city?: string | null;
  state?: string | null;
  creator?: string | null;
  limit?: number;
  offset?: number;
}

const rows = <T,>(data: unknown): T[] => (Array.isArray(data) ? (data as T[]) : []);

export const reelsAdmin = {
  async capabilities(): Promise<ReelCapabilities> {
    const { data, error } = await supabase.rpc("reels_admin_capabilities" as never);
    if (error) throw error;
    const c = rows<ReelCapabilities>(data)[0];
    return c ?? { can_view: false, can_review: false, can_commercial: false };
  },

  /** Server-side filtered, searched and paginated queue (FIFO for pending). */
  async queue(f: QueueFilters = {}): Promise<{ items: QueueRow[]; total: number }> {
    const { data, error } = await supabase.rpc("admin_reels_queue", {
      _status: f.status ?? "pending",
      _q: f.q?.trim() || null,
      _category: f.category || null,
      _city: f.city || null,
      _state: f.state || null,
      _creator: f.creator || null,
      _limit: f.limit ?? 20,
      _offset: f.offset ?? 0,
    } as never);
    if (error) throw error;
    const items = rows<QueueRow>(data);
    return { items, total: items[0]?.total_count ?? 0 };
  },

  async counts(): Promise<QueueCounts> {
    const { data, error } = await supabase.rpc("admin_reels_counts" as never);
    if (error) throw error;
    return (
      rows<QueueCounts>(data)[0] ?? {
        pending: 0, rejected: 0, approved: 0, draft: 0, archived: 0, all_reels: 0, open_reports: 0,
      }
    );
  },

  async detail(reelId: string): Promise<ReelDetailPayload> {
    const { data, error } = await supabase.rpc("admin_reels_detail", { _reel_id: reelId } as never);
    if (error) throw error;
    return data as unknown as ReelDetailPayload;
  },

  async timeline(reelId: string): Promise<TimelineEvent[]> {
    const { data, error } = await supabase.rpc("admin_reels_timeline", { _reel_id: reelId } as never);
    if (error) throw error;
    return rows<TimelineEvent>(data);
  },

  async notes(reelId: string): Promise<ModerationNote[]> {
    const { data, error } = await supabase.rpc("admin_reels_notes", { _reel_id: reelId } as never);
    if (error) throw error;
    return rows<ModerationNote>(data);
  },

  async addNote(reelId: string, note: string): Promise<void> {
    const { error } = await supabase.rpc("admin_reels_add_note", { _reel_id: reelId, _note: note } as never);
    if (error) throw error;
  },

  /** `expected` guards against another reviewer having already acted. */
  async approve(reelId: string, expected: ReelAdminStatus, notes?: string): Promise<void> {
    const { error } = await supabase.rpc("admin_reels_approve", {
      _reel_id: reelId, _notes: notes?.trim() || null, _expected_status: expected,
    } as never);
    if (error) throw error;
  },

  async reject(reelId: string, expected: ReelAdminStatus, reason: string, notes?: string): Promise<void> {
    const { error } = await supabase.rpc("admin_reels_reject", {
      _reel_id: reelId, _reason: reason, _notes: notes?.trim() || null, _expected_status: expected,
    } as never);
    if (error) throw error;
  },

  async archive(reelId: string, expected: ReelAdminStatus, reason?: string): Promise<void> {
    const { error } = await supabase.rpc("admin_reels_archive", {
      _reel_id: reelId, _reason: reason?.trim() || null, _expected_status: expected,
    } as never);
    if (error) throw error;
  },

  /**
   * Staff correction of cross-module links (R7). Every id is sent explicitly,
   * so clearing one link never silently drops the others.
   */
  async linkEntities(
    reelId: string,
    links: { business_id: string | null; deal_id: string | null; event_id: string | null; news_article_id: string | null },
  ): Promise<void> {
    const { error } = await supabase.rpc("admin_reels_link_entities", {
      _reel_id: reelId,
      _business_id: links.business_id,
      _deal_id: links.deal_id,
      _event_id: links.event_id,
      _news_article_id: links.news_article_id,
    } as never);
    if (error) throw error;
  },

  async setFeatured(reelId: string, featured: boolean, start?: string | null, end?: string | null): Promise<void> {
    const { error } = await supabase.rpc("admin_reels_set_featured", {
      _reel_id: reelId, _featured: featured, _start: start ?? null, _end: end ?? null,
    } as never);
    if (error) throw error;
  },

  async setSponsored(reelId: string, sponsored: boolean, label?: string | null): Promise<void> {
    const { error } = await supabase.rpc("admin_reels_set_sponsored", {
      _reel_id: reelId, _sponsored: sponsored, _label: label ?? null,
    } as never);
    if (error) throw error;
  },

  async editorialUpdate(reelId: string, payload: Record<string, unknown>): Promise<void> {
    const { error } = await supabase.rpc("admin_reels_editorial_update", {
      _reel_id: reelId, _payload: payload,
    } as never);
    if (error) throw error;
  },

  async reports(status: "open" | "dismissed" | "actioned" | "all" = "open", limit = 25, offset = 0) {
    const { data, error } = await supabase.rpc("admin_reels_reports", {
      _status: status, _limit: limit, _offset: offset,
    } as never);
    if (error) throw error;
    const items = rows<ReelReportRow>(data);
    return { items, total: items[0]?.total_count ?? 0 };
  },

  async resolveReport(reportId: string, resolution: "dismissed" | "actioned", notes?: string): Promise<void> {
    const { error } = await supabase.rpc("admin_reels_resolve_report", {
      _report_id: reportId, _resolution: resolution, _notes: notes?.trim() || null,
    } as never);
    if (error) throw error;
  },
};

/* ------------------------------------------------------------------ */
/* Presentation helpers                                                */
/* ------------------------------------------------------------------ */

/** Neutral waiting label — DesiHerald publishes no review-time SLA. */
export const waitingFor = (since: string | null | undefined): string | null => {
  if (!since) return null;
  const ms = Date.now() - new Date(since).getTime();
  if (ms < 0) return "just now";
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${Math.max(mins, 1)}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h`;
};

export const STATUS_LABEL: Record<ReelAdminStatus, string> = {
  draft: "Draft",
  pending: "Pending review",
  approved: "Published",
  rejected: "Awaiting creator",
  archived: "Archived",
};

export const STATUS_TONE: Record<ReelAdminStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  pending: "bg-amber-500/15 text-amber-600",
  approved: "bg-emerald-500/15 text-emerald-600",
  rejected: "bg-destructive/15 text-destructive",
  archived: "bg-muted text-muted-foreground",
};

export const REPORT_REASON_LABEL: Record<string, string> = {
  inappropriate: "Inappropriate content",
  harassment: "Harassment or hate",
  misleading: "Misleading or spam",
  copyright: "Copyright / ownership",
  other: "Other",
};

/** Human-readable moderation timeline labels — derived from real audit actions. */
export const AUDIT_LABEL: Record<string, string> = {
  "reels.draft.created": "Draft created",
  "reels.draft.updated": "Draft updated",
  "reels.draft.deleted": "Draft deleted",
  "reels.media.set": "Media attached",
  "reels.submitted": "Submitted for review",
  "reels.approved": "Approved and published",
  "reels.restored": "Restored to published",
  "reels.rejected": "Rejected",
  "reels.revision.reopened": "Reopened for revision",
  "reels.archived": "Archived by staff",
  "reels.archived.by_creator": "Archived by creator",
  "reels.featured.set": "Featured placement changed",
  "reels.sponsored.set": "Sponsored placement changed",
  "reels.note.added": "Internal note added",
  "reels.reported": "Reported by a viewer",
  "reels.report.dismissed": "Report dismissed",
  "reels.report.actioned": "Report actioned",
};

/** Map backend exceptions to calm, staff-facing language. */
export function adminError(e: unknown): string {
  const raw = (e as { message?: string })?.message ?? "";
  if (/permission to view reel moderation/i.test(raw)) return "You don't have permission to view reel moderation.";
  if (/permission to review reels/i.test(raw)) return "You don't have permission to perform this action.";
  if (/permission to change reel placement/i.test(raw)) return "Only commercial staff can change featured or sponsored placement.";
  if (/updated by another reviewer/i.test(raw)) return "This reel has already been reviewed by someone else. Reload before acting.";
  if (/Only a pending or archived reel can be approved/i.test(raw)) return "This reel is no longer pending, so it can't be approved.";
  if (/Only a pending or published reel can be rejected/i.test(raw)) return "This reel is no longer pending, so it can't be rejected.";
  if (/rejection reason is required/i.test(raw)) return "A rejection reason is required.";
  if (/already been resolved/i.test(raw)) return "This report has already been resolved.";
  if (/Only a published reel can be featured/i.test(raw)) return "Only a published reel can be featured.";
  if (/Reel not found/i.test(raw)) return "This reel no longer exists.";
  if (/Report not found/i.test(raw)) return "This report no longer exists.";
  if (raw) return raw;
  return "Something went wrong. Please try again.";
}
