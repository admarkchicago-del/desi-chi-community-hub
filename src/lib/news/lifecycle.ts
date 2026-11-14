import { supabase } from "@/integrations/supabase/client";

/**
 * DesiHerald News — N1 lifecycle client contract.
 *
 * Every privileged transition is server-authoritative: the browser never writes
 * editorial_state, status, published_at, approved_by, published_by, archived_at,
 * etc. Those columns are protected by a database trigger and can only change
 * through the RPCs wrapped below.
 *
 * Timezone convention: all timestamps are persisted in UTC (timestamptz).
 * The UI converts to the operator's local timezone for display only.
 */

export type NewsEditorialState =
  | "draft"
  | "in_review"
  | "approved"
  | "scheduled"
  | "published"
  | "rejected"
  | "archived";

export type NewsContentClass = "editorial" | "sponsored" | "press_release";

export const NEWS_STATE_LABELS: Record<NewsEditorialState, string> = {
  draft: "Draft",
  in_review: "In Review",
  approved: "Approved",
  scheduled: "Scheduled",
  published: "Published",
  rejected: "Rejected",
  archived: "Archived",
};

/** Content fields a client may write directly on news_articles. */
export const NEWS_CONTENT_FIELDS = [
  "title", "slug", "subheadline", "excerpt", "body", "cover_image",
  "author", "tags", "category", "subcategory",
  "seo_title", "seo_description", "canonical_url", "source", "source_url",
  "is_featured", "is_breaking", "is_sponsored", "wordpress_imported",
  "business_id", "related_event_id", "related_deal_id",
] as const;

/** Columns the server owns — stripped from any direct table write. */
export const NEWS_PROTECTED_FIELDS = [
  "editorial_state", "status", "published_at", "first_published_at",
  "approved_at", "approved_by", "submitted_at", "submitted_by",
  "reviewed_at", "reviewed_by", "published_by", "scheduled_at", "scheduled_by",
  "archived_at", "archived_by", "revision_count", "created_by", "created_at",
  "correction_note", "content_class", "author_id", "id",
] as const;

export function stripProtectedFields<T extends Record<string, unknown>>(payload: T) {
  const out: Record<string, unknown> = {};
  for (const key of NEWS_CONTENT_FIELDS) {
    if (key in payload) out[key] = (payload as Record<string, unknown>)[key];
  }
  return out;
}

export const newsSlugify = (s: string) =>
  s.toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-+|-+$)/g, "")
    .slice(0, 120);

/** Turns a Postgres/PostgREST error into staff-readable copy. */
export function newsErrorMessage(error: { message?: string; code?: string } | null): string {
  if (!error) return "Something went wrong.";
  const m = error.message || "";
  if (/row-level security/i.test(m)) return "You do not have permission to make this change.";
  if (/duplicate key.*slug/i.test(m)) return "That URL slug is already used by another article.";
  if (/news_slug_format/i.test(m)) return "The slug must be lowercase letters, numbers and hyphens (3–140 characters).";
  if (/news_title_len/i.test(m)) return "The headline must be at least 5 characters.";
  return m || "Something went wrong.";
}

type RpcResult<T> = { data: T | null; error: { message: string } | null };

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = (await (supabase as any).rpc(fn, args)) as RpcResult<T>;
  if (error) throw new Error(newsErrorMessage(error));
  return data as T;
}

export const newsLifecycle = {
  submitForReview: (id: string, note?: string) =>
    call("news_submit_for_review", { _article_id: id, _note: note ?? null }),
  returnToDraft: (id: string, note?: string) =>
    call("news_return_to_draft", { _article_id: id, _note: note ?? null }),
  reject: (id: string, note: string) =>
    call("news_reject", { _article_id: id, _note: note }),
  approve: (id: string, note?: string) =>
    call("news_approve", { _article_id: id, _note: note ?? null }),
  schedule: (id: string, publishAtIso: string) =>
    call("news_schedule", { _article_id: id, _publish_at: publishAtIso }),
  cancelSchedule: (id: string, reason?: string) =>
    call("news_cancel_schedule", { _article_id: id, _reason: reason ?? null }),
  publish: (id: string, note?: string) =>
    call("news_publish", { _article_id: id, _note: note ?? null }),
  updatePublished: (id: string, correctionNote?: string) =>
    call("news_update_published", { _article_id: id, _correction_note: correctionNote ?? null }),
  archive: (id: string, reason?: string) =>
    call("news_archive", { _article_id: id, _reason: reason ?? null }),
  setClassification: (id: string, cls: NewsContentClass) =>
    call("news_set_classification", { _article_id: id, _class: cls }),
  setAuthor: (id: string, authorId: string) =>
    call("news_set_author", { _article_id: id, _author_id: authorId }),
  recordContentSave: (id: string, note?: string) =>
    call("news_record_content_save", { _article_id: id, _note: note ?? null }),
  hardDelete: (id: string, reason: string) =>
    call("news_hard_delete", { _article_id: id, _reason: reason }),
};

/** Actions offered for a given state (UI affordance only — the server decides). */
export function allowedActions(state: NewsEditorialState) {
  switch (state) {
    case "draft":
    case "rejected":
      return ["submit"] as const;
    case "in_review":
      return ["return", "reject", "approve"] as const;
    case "approved":
      return ["schedule", "publish", "return"] as const;
    case "scheduled":
      return ["cancel_schedule", "publish"] as const;
    case "published":
      return ["correct", "archive"] as const;
    case "archived":
      return ["return"] as const;
    default:
      return [] as const;
  }
}
