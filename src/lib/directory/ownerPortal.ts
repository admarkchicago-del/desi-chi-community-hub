/**
 * Desi Herald — Business Owner Portal (D2) shared model.
 *
 * The canonical business record is `public.businesses`. Hours, gallery and
 * social links live in the JSONB columns on that row (D1 decision — the
 * deprecated `business_hours` / `business_media` tables are NOT used).
 *
 * Platform-controlled fields are enforced server side by the
 * `businesses_guard_protected()` trigger. The constants below only mirror that
 * policy in the UI — they are never the security boundary.
 */

export const OWNER_EDITABLE_FIELDS = [
  "name",
  "description",
  "phone",
  "email",
  "website",
  "address",
  "city",
  "state",
  "zip",
  "neighborhood",
  "price_range",
  "hours",
  "social_links",
  "gallery",
  "logo",
  "cover_image",
  "geocode_status",
] as const;

/** Never editable by an owner — displayed read-only where useful. */
export const PLATFORM_CONTROLLED_FIELDS = [
  "status",
  "verified",
  "featured",
  "plan",
  "plan_expires_at",
  "rating",
  "reviews_count",
  "owner_id",
  "slug",
  "admin_notes",
  "sales_notes",
  "primary_category_id",
  "category",
] as const;

/* ------------------------------------------------------------------ hours */

export const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type Day = (typeof DAYS)[number];

/** Canonical stored shape: { monday: "9:00 AM - 5:00 PM" | "Closed" } */
export type HoursMap = Partial<Record<Day, string>>;

export interface DayHours {
  closed: boolean;
  open: string; // "09:00"
  close: string; // "17:00"
}

export const DEFAULT_DAY: DayHours = { closed: true, open: "09:00", close: "17:00" };

const to24 = (raw: string): string | null => {
  const m = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const min = m[2] ?? "00";
  const ap = m[3]?.toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  if (h > 23) return null;
  return `${String(h).padStart(2, "0")}:${min}`;
};

export const to12 = (v: string): string => {
  const [hs, ms] = v.split(":");
  let h = parseInt(hs, 10);
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${ms} ${ap}`;
};

export function parseHours(raw: unknown): Record<Day, DayHours> {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = {} as Record<Day, DayHours>;
  for (const d of DAYS) {
    const val = String(src[d] ?? src[d[0].toUpperCase() + d.slice(1)] ?? "").trim();
    if (!val || /closed/i.test(val)) {
      out[d] = { ...DEFAULT_DAY };
      continue;
    }
    const [a, b] = val.split(/\s*[-–]\s*/);
    const open = to24(a || "");
    const close = to24(b || "");
    out[d] = open && close ? { closed: false, open, close } : { ...DEFAULT_DAY };
  }
  return out;
}

export function serializeHours(state: Record<Day, DayHours>): HoursMap {
  const out: HoursMap = {};
  for (const d of DAYS) {
    const v = state[d];
    out[d] = v.closed ? "Closed" : `${to12(v.open)} - ${to12(v.close)}`;
  }
  return out;
}

export const dayLabel = (d: Day) => d[0].toUpperCase() + d.slice(1);

/* ------------------------------------------------------- status messaging */

export const OWNER_STATUS_COPY: Record<string, { label: string; tone: "info" | "warn" | "ok" | "bad"; message: string }> = {
  draft: { label: "Draft", tone: "info", message: "This listing is a draft and has not been submitted to Desi Herald yet." },
  submitted: { label: "Submitted", tone: "warn", message: "Your listing has been submitted to Desi Herald for review." },
  pending_review: { label: "Pending Review", tone: "warn", message: "Your listing has been submitted to Desi Herald for review." },
  approved: { label: "Approved", tone: "ok", message: "Your business has been approved but is not currently publicly published." },
  published: { label: "Published", tone: "ok", message: "Your listing is live in the Desi Herald Directory." },
  suspended: { label: "Suspended", tone: "bad", message: "Your listing has been temporarily suspended. Contact Desi Herald if you need assistance." },
  rejected: { label: "Rejected", tone: "bad", message: "This listing was not accepted. Contact Desi Herald for details." },
  archived: { label: "Archived", tone: "bad", message: "This listing is no longer active." },
};

// Claim lifecycle copy lives in one place (D3) — re-exported here so existing
// owner-portal imports keep working and can never drift out of sync.
export { CLAIM_STATUS_COPY } from "@/lib/directory/claims";

/* ------------------------------------------------------------ completion */

export interface CompletionItem {
  key: string;
  label: string;
  done: boolean;
}

export function completionItems(b: any): CompletionItem[] {
  const gallery = Array.isArray(b?.gallery) ? b.gallery : [];
  const hours = b?.hours && typeof b.hours === "object" ? b.hours : {};
  const social = b?.social_links && typeof b.social_links === "object" ? b.social_links : {};
  return [
    { key: "name", label: "Business name", done: !!b?.name },
    { key: "description", label: "Description (60+ characters)", done: (b?.description || "").trim().length >= 60 },
    { key: "category", label: "Category", done: !!b?.category },
    { key: "phone", label: "Public phone", done: !!b?.phone },
    { key: "website", label: "Website", done: !!b?.website },
    { key: "address", label: "Street address", done: !!b?.address && !!b?.city },
    { key: "hours", label: "Business hours", done: Object.values(hours).some((v) => v && !/closed/i.test(String(v))) },
    { key: "logo", label: "Logo", done: !!b?.logo },
    { key: "cover", label: "Cover image", done: !!b?.cover_image },
    { key: "gallery", label: "Gallery photos", done: gallery.length > 0 },
    { key: "social", label: "At least one social link", done: Object.values(social).some((v) => !!v) },
  ];
}

export function completionPercent(b: any): number {
  const items = completionItems(b);
  if (!items.length) return 0;
  return Math.round((items.filter((i) => i.done).length / items.length) * 100);
}

/* ------------------------------------------------------------ validation */

export const isUrl = (v: string) => {
  if (!v) return true;
  try {
    const u = new URL(v.startsWith("http") ? v : `https://${v}`);
    return !!u.hostname && u.hostname.includes(".");
  } catch {
    return false;
  }
};

export const normalizeUrl = (v: string) => (!v ? "" : v.startsWith("http") ? v.trim() : `https://${v.trim()}`);

export const isEmail = (v: string) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
export const isPhone = (v: string) => !v || /^[+()\-.\s\d]{7,20}$/.test(v.trim());
export const isZip = (v: string) => !v || /^\d{5}(-\d{4})?$/.test(v.trim());

export interface ValidationResult {
  ok: boolean;
  errors: Record<string, string>;
}

export function validateProfile(form: Record<string, any>): ValidationResult {
  const e: Record<string, string> = {};
  if (!String(form.name || "").trim()) e.name = "Business name is required.";
  else if (String(form.name).trim().length < 2) e.name = "Business name is too short.";
  if (String(form.description || "").length > 4000) e.description = "Description must be under 4000 characters.";
  if (!isPhone(form.phone || "")) e.phone = "Enter a valid phone number.";
  if (!isEmail(form.email || "")) e.email = "Enter a valid email address.";
  if (!isUrl(form.website || "")) e.website = "Enter a valid website URL.";
  if (!isZip(form.zip || "")) e.zip = "Enter a valid ZIP code (12345 or 12345-6789).";
  for (const k of ["facebook", "instagram", "tiktok", "youtube", "linkedin", "menu", "order_online", "reservations", "booking", "tickets"]) {
    if (!isUrl(form[k] || "")) e[k] = "Enter a valid URL.";
  }
  return { ok: Object.keys(e).length === 0, errors: e };
}

/** Fields whose change invalidates existing coordinates. */
export const ADDRESS_FIELDS = ["address", "city", "state", "zip"] as const;

export function addressChanged(before: any, after: any) {
  return ADDRESS_FIELDS.some((f) => String(before?.[f] ?? "").trim() !== String(after?.[f] ?? "").trim());
}

/** Owner edits to these fields are flagged for Desi Herald review (policy doc in closeout). */
export const MODERATED_OWNER_FIELDS = ["name", "address"] as const;
