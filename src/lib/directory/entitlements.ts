/**
 * Desi Herald — Directory commercial entitlements (D7).
 *
 * The DATABASE is authoritative. `public.get_effective_business_entitlements()`
 * resolves plan defaults → plan matrix → active time-bound overrides, and the
 * businesses triggers enforce the limits that matter. Everything in this file
 * exists for presentation only: labels, copy, and fail-closed readers.
 *
 * Never write `if (plan === "premium")` in a component — read a feature key.
 */

export type PlanCode = "free" | "premium" | "featured";

export type FeatureKey =
  | "profile.gallery_limit"
  | "profile.cover_image"
  | "profile.extra_links"
  | "profile.video"
  | "profile.description_limit"
  | "analytics.performance"
  | "analytics.range_days"
  | "analytics.trends"
  | "analytics.breakdowns"
  | "leads.view"
  | "leads.history_days"
  | "leads.export"
  | "deals.create"
  | "events.create"
  | "promotion.featured"
  | "promotion.featured_category"
  | "promotion.featured_city"
  | "support.priority";

export type Entitlements = Partial<Record<FeatureKey, unknown>>;

/**
 * Fail-closed baseline used only while the real values are loading or if the
 * resolver call fails. Mirrors `directory_features.default_value` — a Free-tier
 * listing must stay fully usable, but nothing commercial is ever assumed on.
 */
export const FEATURE_DEFAULTS: Record<FeatureKey, boolean | number> = {
  "profile.gallery_limit": 5,
  "profile.cover_image": true,
  "profile.extra_links": 0,
  "profile.video": false,
  "profile.description_limit": 800,
  "analytics.performance": true,
  "analytics.range_days": 30,
  "analytics.trends": false,
  "analytics.breakdowns": false,
  "leads.view": true,
  "leads.history_days": 30,
  "leads.export": false,
  "deals.create": false,
  "events.create": false,
  "promotion.featured": false,
  "promotion.featured_category": false,
  "promotion.featured_city": false,
  "support.priority": false,
};

export const FEATURE_LABELS: Record<FeatureKey, string> = {
  "profile.gallery_limit": "Gallery photos",
  "profile.cover_image": "Cover image",
  "profile.extra_links": "Extra call-to-action links",
  "profile.video": "Profile video",
  "profile.description_limit": "Description length",
  "analytics.performance": "Performance reporting",
  "analytics.range_days": "Reporting range (days)",
  "analytics.trends": "Trend comparison",
  "analytics.breakdowns": "Search & channel breakdowns",
  "leads.view": "View inquiries",
  "leads.history_days": "Inquiry history (days)",
  "leads.export": "Export inquiries",
  "deals.create": "Publish deals",
  "events.create": "Promote events",
  "promotion.featured": "Featured placement",
  "promotion.featured_category": "Featured in category",
  "promotion.featured_city": "Featured in city",
  "support.priority": "Priority support",
};

export const PLAN_LABELS: Record<string, string> = {
  free: "Free",
  premium: "Premium",
  featured: "Featured (legacy)",
};

export const PLAN_TAGLINES: Record<string, string> = {
  free: "Your full public listing, claim & ownership, reviews and basic performance reporting.",
  premium: "Everything in Free plus a richer profile, marketing tools and deeper reporting.",
  featured: "Legacy tier — Premium capabilities plus labelled Featured placement.",
};

/** Fail-closed boolean read. Missing/unknown ⇒ the catalogue default. */
export function entBool(ent: Entitlements | null | undefined, key: FeatureKey): boolean {
  const v = ent?.[key];
  if (typeof v === "boolean") return v;
  return FEATURE_DEFAULTS[key] === true;
}

/** Fail-closed numeric read. Missing/unknown ⇒ the catalogue default. */
export function entInt(ent: Entitlements | null | undefined, key: FeatureKey): number {
  const v = ent?.[key];
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const d = FEATURE_DEFAULTS[key];
  return typeof d === "number" ? d : 0;
}

/**
 * Documented downgrade behaviour, surfaced in the owner portal and the admin
 * plan dialog so nobody has to guess what losing a plan does.
 * Policy: never destroy business data because commercial access changed.
 */
export const DOWNGRADE_POLICY: { feature: string; onDowngrade: string }[] = [
  { feature: "Gallery photos", onDowngrade: "Existing photos are kept and stay public. No new uploads above the Free limit." },
  { feature: "Cover image", onDowngrade: "Retained. Free includes a cover image." },
  { feature: "Extra CTA links / video", onDowngrade: "Hidden from the public profile; the stored values are kept and return on re-upgrade." },
  { feature: "Deals & events", onDowngrade: "Existing records are preserved. New commercial publication is blocked until the plan is restored." },
  { feature: "Analytics", onDowngrade: "No history is ever deleted. The reporting window shortens and trends/breakdowns are hidden." },
  { feature: "Inquiries", onDowngrade: "All inquiries are retained. Visible history shortens and export is disabled." },
  { feature: "Featured placement", onDowngrade: "Featured stops at its end date and the listing leaves Featured modules. Organic ranking is unaffected." },
];

/** Public-facing capability matrix — mirrors `directory_plan_features`. */
export const PLAN_MATRIX: { capability: string; free: string; premium: string; featuredAddOn: string }[] = [
  { capability: "Public profile & search presence", free: "Yes", premium: "Yes", featuredAddOn: "Yes" },
  { capability: "Claim ownership", free: "Yes", premium: "Yes", featuredAddOn: "Yes" },
  { capability: "Verified badge", free: "Editorial only", premium: "Editorial only", featuredAddOn: "Editorial only" },
  { capability: "Gallery photos", free: "5", premium: "20", featuredAddOn: "20" },
  { capability: "Cover image", free: "Yes", premium: "Yes", featuredAddOn: "Yes" },
  { capability: "Extra CTA links", free: "—", premium: "3", featuredAddOn: "3" },
  { capability: "Profile video", free: "No", premium: "Yes", featuredAddOn: "Yes" },
  { capability: "Performance reporting", free: "30 days", premium: "365 days", featuredAddOn: "365 days" },
  { capability: "Trends & breakdowns", free: "No", premium: "Yes", featuredAddOn: "Yes" },
  { capability: "Inquiries", free: "30 days", premium: "365 days + export", featuredAddOn: "365 days + export" },
  { capability: "Publish deals / promote events", free: "No", premium: "Yes", featuredAddOn: "Yes" },
  { capability: "Labelled Featured modules", free: "No", premium: "No", featuredAddOn: "Yes" },
];
