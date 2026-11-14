/**
 * Canonical Desi Herald Marketplace listing lifecycle (M1).
 *
 * Publishing status is a single dimension. Commercial attributes
 * (is_featured, featured_tier, featured_starts_at/ends_at, featured_source)
 * and trust attributes are SEPARATE, staff/system-owned columns and are
 * enforced by the `classifieds_guard_protected` database trigger plus
 * column-level UPDATE privileges. They must never be encoded into status.
 */
export const MARKETPLACE_STATUSES = [
  "draft",
  "pending",
  "active",
  "sold",
  "expired",
  "rejected",
  "suspended",
  "spam",
  "archived",
  // legacy value retained in the enum for historical rows; not used by the UI
  "removed",
] as const;

export type MarketplaceStatus = (typeof MARKETPLACE_STATUSES)[number];

/** Statuses visible to the public (mirrors the RLS SELECT policy). */
export const PUBLIC_MARKETPLACE_STATUSES: MarketplaceStatus[] = ["active", "sold"];

/** Statuses waiting on a moderator. */
export const MARKETPLACE_REVIEW_STATUSES: MarketplaceStatus[] = ["pending"];

export const MARKETPLACE_STATUS_LABELS: Record<MarketplaceStatus, string> = {
  draft: "Draft",
  pending: "Pending review",
  active: "Active",
  sold: "Sold",
  expired: "Expired",
  rejected: "Rejected",
  suspended: "Suspended",
  spam: "Spam",
  archived: "Archived",
  removed: "Removed (legacy)",
};

/** Transitions a seller may perform on their own listing (mirrors the DB trigger). */
export const SELLER_TRANSITIONS: Partial<Record<MarketplaceStatus, MarketplaceStatus[]>> = {
  draft: ["pending", "archived"],
  pending: ["draft", "archived"],
  active: ["sold", "archived"],
  sold: ["archived"],
  rejected: ["draft", "pending", "archived"],
  expired: ["draft", "pending", "archived"],
  archived: ["draft"],
};

/** Moderation actions available to authorized Marketplace staff. */
export const STAFF_MODERATION_ACTIONS = [
  "approve",
  "reject",
  "suspend",
  "spam",
  "restore",
  "archive",
  "expire",
] as const;

export type StaffModerationAction = (typeof STAFF_MODERATION_ACTIONS)[number];

export const STAFF_ACTION_RESULT: Record<StaffModerationAction, MarketplaceStatus> = {
  approve: "active",
  reject: "rejected",
  suspend: "suspended",
  spam: "spam",
  restore: "active",
  archive: "archived",
  expire: "expired",
};

export const isPublicMarketplaceStatus = (s?: string | null) =>
  !!s && (PUBLIC_MARKETPLACE_STATUSES as string[]).includes(s);

export const canSellerTransition = (from?: string | null, to?: string | null) =>
  !!from && !!to && (SELLER_TRANSITIONS[from as MarketplaceStatus] ?? []).includes(to as MarketplaceStatus);
