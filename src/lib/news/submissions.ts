import { supabase } from "@/integrations/supabase/client";
import { newsErrorMessage } from "@/lib/news/lifecycle";

/**
 * DesiHerald News — community story intake contract.
 *
 * This is deliberately separate from the contributor article lifecycle
 * (src/lib/news/lifecycle.ts). A community submission is an *intake* record;
 * it never becomes a publishable article until authorized staff convert it
 * into a canonical Draft through admin_news_submission_convert.
 */

export type SubmissionStatus =
  | "draft" | "submitted" | "under_review" | "accepted" | "rejected" | "converted";

export type MySubmission = {
  id: string;
  title: string;
  summary: string;
  body: string;
  suggested_category: string | null;
  suggested_topic: string | null;
  city: string | null;
  state_code: string | null;
  source_url: string | null;
  media_paths: string[];
  rights_attested: boolean;
  status: SubmissionStatus;
  status_label: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AdminSubmissionRow = {
  id: string;
  title: string;
  summary: string;
  status: SubmissionStatus;
  suggested_category: string | null;
  suggested_topic: string | null;
  city: string | null;
  state_code: string | null;
  submitter_id: string;
  submitter_name: string | null;
  submitter_email: string | null;
  submitted_at: string | null;
  created_at: string;
  reviewed_at: string | null;
  converted_article_id: string | null;
  total_count: number;
};

export const SUBMISSION_TONE: Record<SubmissionStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  submitted: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  under_review: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  accepted: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  converted: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  rejected: "bg-destructive/15 text-destructive",
};

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc(fn, args);
  if (error) throw new Error(newsErrorMessage(error));
  return data as T;
}

export type SubmissionInput = {
  id?: string | null;
  title: string;
  summary: string;
  body: string;
  category?: string | null;
  topic?: string | null;
  city?: string | null;
  stateCode?: string | null;
  sourceUrl?: string | null;
  mediaPaths?: string[];
  rightsAttested?: boolean;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
};

export const newsSubmissions = {
  save: (input: SubmissionInput) =>
    rpc<MySubmission>("news_submission_save", {
      _id: input.id ?? null,
      _title: input.title ?? "",
      _summary: input.summary ?? "",
      _body: input.body ?? "",
      _category: input.category ?? null,
      _topic: input.topic ?? null,
      _city: input.city ?? null,
      _state_code: input.stateCode ?? null,
      _source_url: input.sourceUrl ?? null,
      _media_paths: input.mediaPaths ?? [],
      _rights_attested: input.rightsAttested ?? false,
      _name: input.name ?? null,
      _email: input.email ?? null,
      _phone: input.phone ?? null,
    }),

  submit: (id: string) => rpc<MySubmission>("news_submission_submit", { _id: id }),
  mine: () => rpc<MySubmission[]>("news_my_submissions"),
  get: (id: string) => rpc<MySubmission>("news_submission_get", { _id: id }),
};

export const newsSubmissionsAdmin = {
  list: (opts: { status?: SubmissionStatus | null; search?: string; limit?: number; offset?: number } = {}) =>
    rpc<AdminSubmissionRow[]>("admin_news_submissions", {
      _status: opts.status ?? null,
      _search: opts.search ?? null,
      _limit: opts.limit ?? 50,
      _offset: opts.offset ?? 0,
    }),
  detail: (id: string) => rpc<Record<string, unknown>>("admin_news_submission_detail", { _id: id }),
  review: (id: string, action: "begin_review" | "accept" | "reject" | "note", note?: string) =>
    rpc("admin_news_submission_review", { _id: id, _action: action, _note: note ?? null }),
  convert: (id: string) =>
    rpc<{ submission_id: string; article_id: string; editorial_state: string }>(
      "admin_news_submission_convert", { _id: id },
    ),
};

/** Active canonical News sections, for the "suggest a section" control. */
export async function loadNewsSections(): Promise<{ slug: string; label: string }[]> {
  const { data } = await supabase
    .from("news_categories")
    .select("slug,label")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  return (data as { slug: string; label: string }[] | null) ?? [];
}
