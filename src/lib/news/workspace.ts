import { supabase } from "@/integrations/supabase/client";
import { newsErrorMessage, type NewsEditorialState } from "@/lib/news/lifecycle";

/**
 * DesiHerald News — N2 editorial workspace contract.
 *
 * Every read below is server-side (RPC): filtering, searching, paging and
 * permission checks all happen in Postgres. The browser never queries the
 * article table directly for workspace views.
 */

export type MyArticleRow = {
  id: string;
  title: string;
  slug: string | null;
  category: string | null;
  editorial_state: NewsEditorialState;
  content_class: string | null;
  cover_image: string | null;
  excerpt: string | null;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  assigned_editor_id: string | null;
  assigned_editor_name: string | null;
  note_count: number;
  last_note: string | null;
  total_count: number;
};

export type QueueRow = {
  id: string;
  title: string;
  slug: string | null;
  category: string | null;
  editorial_state: NewsEditorialState;
  content_class: string | null;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  created_by: string | null;
  author_name: string | null;
  assigned_editor_id: string | null;
  assigned_editor_name: string | null;
  note_count: number;
  age_hours: number;
  total_count: number;
};

export type EditorialNote = {
  id: string;
  body: string;
  is_internal: boolean;
  created_at: string;
  author_id: string | null;
  author_name: string | null;
  author_is_staff: boolean;
};

export type ActivityRow = {
  id: string;
  action: string;
  actor_id: string | null;
  actor_name: string | null;
  diff: Record<string, unknown> | null;
  created_at: string;
};

export type RevisionRow = {
  id: string;
  revision_number: number;
  action: string;
  actor_id: string | null;
  actor_name: string | null;
  from_state: NewsEditorialState | null;
  to_state: NewsEditorialState | null;
  note: string | null;
  created_at: string;
  changed_fields: Record<string, { from: unknown; to: unknown }> | null;
};


export type QueueCounts = {
  states: Partial<Record<NewsEditorialState, number>>;
  assigned_to_me: number;
  unassigned_in_review: number;
  stale_in_review: number;
  due_soon: number;
};

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc(fn, args);
  if (error) throw new Error(newsErrorMessage(error));
  return data as T;
}

export const newsWorkspace = {
  myArticles: (opts: { state?: NewsEditorialState | null; search?: string; limit?: number; offset?: number } = {}) =>
    rpc<MyArticleRow[]>("news_my_articles", {
      _state: opts.state ?? null,
      _search: opts.search ?? null,
      _limit: opts.limit ?? 50,
      _offset: opts.offset ?? 0,
    }),

  myCounts: () => rpc<Partial<Record<NewsEditorialState, number>>>("news_my_counts"),

  queue: (opts: { state?: NewsEditorialState | null; search?: string; assigned?: "me" | "unassigned" | null; limit?: number; offset?: number } = {}) =>
    rpc<QueueRow[]>("news_editorial_queue", {
      _state: opts.state ?? null,
      _search: opts.search ?? null,
      _assigned: opts.assigned ?? null,
      _limit: opts.limit ?? 25,
      _offset: opts.offset ?? 0,
    }),

  queueCounts: () => rpc<QueueCounts>("news_queue_counts"),

  notes: (articleId: string) => rpc<EditorialNote[]>("news_notes", { _article_id: articleId }),

  addNote: (articleId: string, body: string, internal = false) =>
    rpc<EditorialNote>("news_add_note", { _article_id: articleId, _body: body, _internal: internal }),

  activity: (articleId: string, limit = 50) =>
    rpc<ActivityRow[]>("news_article_activity", { _article_id: articleId, _limit: limit }),

  revisions: (articleId: string, limit = 30) =>
    rpc<RevisionRow[]>("news_article_revisions", { _article_id: articleId, _limit: limit }),


  preview: (articleId: string) => rpc<Record<string, any>>("news_article_preview", { _article_id: articleId }),

  editors: () => rpc<{ user_id: string; full_name: string }[]>("news_editors"),

  assignEditor: (articleId: string, editorId: string | null) =>
    rpc("news_assign_editor", { _article_id: articleId, _editor_id: editorId }),
};

/** Contributor-facing copy for each editorial state. */
export const CONTRIBUTOR_STATE_HELP: Record<NewsEditorialState, string> = {
  draft: "Only you can see this. Submit it when you are ready for an editor to review.",
  in_review: "With the newsroom. You cannot edit while it is being reviewed.",
  approved: "Approved by an editor and waiting to be scheduled or published.",
  scheduled: "Approved and queued to go live automatically at the scheduled time.",
  published: "Live on DesiHerald. Contact an editor for corrections.",
  rejected: "Returned with feedback. Read the editor notes, revise and resubmit.",
  archived: "Removed from the site. Ask an editor to restore it.",
};

/** Contributors may only edit while a story is theirs to work on. */
export const CONTRIBUTOR_EDITABLE: NewsEditorialState[] = ["draft", "rejected"];

export const STATE_TONE: Record<NewsEditorialState, string> = {
  draft: "bg-muted text-muted-foreground",
  in_review: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  approved: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  scheduled: "bg-purple-500/15 text-purple-700 dark:text-purple-300",
  published: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  rejected: "bg-destructive/15 text-destructive",
  archived: "bg-muted text-muted-foreground",
};

export const relativeTime = (iso: string | null) => {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (Math.abs(mins) < 60) return `${mins <= 0 ? "in " : ""}${Math.abs(mins)}m${mins > 0 ? " ago" : ""}`;
  const hrs = Math.round(mins / 60);
  if (Math.abs(hrs) < 48) return `${hrs <= 0 ? "in " : ""}${Math.abs(hrs)}h${hrs > 0 ? " ago" : ""}`;
  const days = Math.round(hrs / 24);
  return `${days <= 0 ? "in " : ""}${Math.abs(days)}d${days > 0 ? " ago" : ""}`;
};

/** Readable label for an audit action key. */
export const ACTIVITY_LABELS: Record<string, string> = {
  "news.create": "Draft created",
  "news.content_save": "Content saved",
  "news.submit": "Submitted for review",
  "news.return": "Returned to draft",
  "news.reject": "Rejected",
  "news.approve": "Approved",
  "news.schedule": "Scheduled",
  "news.cancel_schedule": "Schedule cancelled",
  "news.publish": "Published",
  "news.update_published": "Published article updated",
  "news.archive": "Archived",
  "news.assign": "Assigned to an editor",
  "news.unassign": "Assignment cleared",
  "news.set_classification": "Classification changed",
  "news.set_author": "Byline changed",
  "news.hard_delete": "Deleted",
};
