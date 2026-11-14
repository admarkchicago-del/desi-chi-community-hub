import { supabase } from "@/integrations/supabase/client";

/** Canonical Deals lifecycle states used by D1. */
export type DealLifecycle =
  | "draft"
  | "pending"
  | "active"
  | "rejected"
  | "expired"
  | "archived";

export const DEAL_LIFECYCLE_LABEL: Record<string, string> = {
  draft: "Draft",
  pending: "In review",
  active: "Live",
  rejected: "Rejected",
  expired: "Expired",
  archived: "Archived",
};

/**
 * Translate a Postgres/PostgREST failure into something a merchant or staff
 * member can act on. Raw SQL detail is logged, never surfaced.
 */
export function dealsErrorMessage(error: unknown): string {
  const e = error as { message?: string; code?: string; details?: string } | null;
  const raw = (e?.message || "").trim();
  if (!raw) return "Something went wrong. Please try again.";
  // eslint-disable-next-line no-console
  console.error("[deals]", e);

  if (e?.code === "42501" || /row-level security/i.test(raw)) {
    return "You are not authorized to do that.";
  }
  if (/deals_window_check/i.test(raw)) return "The end date must be after the start date.";
  if (/deals_price_check/i.test(raw)) return "The deal price must be lower than the original price.";
  if (/duplicate key|deals_slug/i.test(raw)) return "A deal with a very similar title already exists.";
  if (/violates not-null|null value in column/i.test(raw)) return "Some required information is missing.";
  if (/invalid input value for enum/i.test(raw)) return "One of the selected options is not valid.";
  if (/JWT|not authenticated/i.test(raw)) return "Please sign in to continue.";

  // Our RPCs raise plain, human-readable messages on purpose.
  if (raw.length < 200 && !/^[A-Z_]+:/.test(raw) && !/pg_|relation |column /i.test(raw)) return raw;
  return "We couldn't complete that action. Please review the deal and try again.";
}

const rpc = async (fn: string, args: Record<string, unknown>) => {
  const { data, error } = await (supabase as any).rpc(fn, args);
  if (error) throw new Error(dealsErrorMessage(error));
  return data;
};

/* ---------------- Owner contracts ---------------- */

export type DealDraftPayload = {
  business_id?: string;
  title?: string;
  category_slug?: string;
  deal_type?: string;
  description?: string;
  short_description?: string;
  discount_label?: string;
  price_cents?: number | null;
  original_price_cents?: number | null;
  coupon_code?: string;
  terms?: string;
  fine_print?: string;
  image?: string;
  video_url?: string;
  quantity_total?: number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  city?: string;
  state?: string;
  neighborhood?: string;
  address?: string;
};

export const dealsSaveDraft = (dealId: string | null, payload: DealDraftPayload) =>
  rpc("deals_save_draft", { _deal_id: dealId, _payload: payload }) as Promise<string>;

export const dealsSubmit = (dealId: string) => rpc("deals_submit", { _deal_id: dealId });
export const dealsWithdraw = (dealId: string) => rpc("deals_withdraw", { _deal_id: dealId });
export const dealsArchiveOwn = (dealId: string) => rpc("deals_archive_own", { _deal_id: dealId });

/* ---------------- Staff contracts ---------------- */

export const adminDealsApprove = (dealId: string, note?: string) =>
  rpc("admin_deals_approve", { _deal_id: dealId, _note: note ?? null });
export const adminDealsReject = (dealId: string, reason: string) =>
  rpc("admin_deals_reject", { _deal_id: dealId, _reason: reason });
export const adminDealsExpire = (dealId: string, reason?: string) =>
  rpc("admin_deals_expire", { _deal_id: dealId, _reason: reason ?? null });
export const adminDealsArchive = (dealId: string, reason?: string) =>
  rpc("admin_deals_archive", { _deal_id: dealId, _reason: reason ?? null });
export const adminDealsSetFeatured = (
  dealId: string,
  featured: boolean,
  start?: string | null,
  end?: string | null,
) =>
  rpc("admin_deals_set_featured", {
    _deal_id: dealId,
    _featured: featured,
    _start: start ?? null,
    _end: end ?? null,
  });

/* ---------------- Reads ---------------- */

export const DEAL_OWNER_COLUMNS =
  "id, title, slug, status, business_id, category_slug, deal_type, description, short_description, discount_label, discount_pct, price_cents, original_price_cents, coupon_code, terms, fine_print, image, image_path, video_url, quantity_total, quantity_claimed, starts_at, ends_at, submitted_at, reviewed_at, published_at, expired_at, archived_at, rejection_reason, is_featured, is_sponsored, view_count, click_count, claim_count, save_count, city, state, created_at, updated_at";

export async function fetchDealCategories() {
  const { data, error } = await supabase
    .from("deal_categories")
    .select("slug, name")
    .eq("is_active", true)
    .order("name");
  if (error) throw new Error(dealsErrorMessage(error));
  return (data || []) as { slug: string; name: string }[];
}

/**
 * Deals for the businesses the signed-in user manages. RLS is the real
 * boundary; the filter keeps other businesses' public live deals out of the
 * owner workspace.
 */
export async function fetchMyDeals(userId: string, businessIds: string[]) {
  let q = supabase.from("deals").select(DEAL_OWNER_COLUMNS);
  q = businessIds.length
    ? q.or(`submitter_id.eq.${userId},business_id.in.(${businessIds.join(",")})`)
    : q.eq("submitter_id", userId);
  const { data, error } = await q.order("created_at", { ascending: false });
  if (error) throw new Error(dealsErrorMessage(error));
  return (data || []) as any[];
}
