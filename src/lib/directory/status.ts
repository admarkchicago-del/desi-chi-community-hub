/**
 * Canonical Desi Herald directory listing lifecycle (D1).
 *
 * Publishing status is a single dimension. Commercial / trust attributes
 * (verified, featured, plan, plan_expires_at, owner_id) are SEPARATE columns
 * and must never be encoded into status.
 */
export const LISTING_STATUSES = [
  "draft",
  "submitted",
  "pending_review",
  "approved",
  "published",
  "suspended",
  "rejected",
  "archived",
] as const;

export type ListingStatus = (typeof LISTING_STATUSES)[number];

/** Statuses that are readable by the public (enforced by RLS as well). */
export const PUBLIC_LISTING_STATUSES: ListingStatus[] = ["approved", "published"];

/** Statuses that represent work waiting on a moderator. */
export const REVIEW_QUEUE_STATUSES: ListingStatus[] = ["submitted", "pending_review"];

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  pending_review: "Pending review",
  approved: "Approved",
  published: "Published",
  suspended: "Suspended",
  rejected: "Rejected",
  archived: "Archived",
};

/** Allowed forward/backward transitions for admin tooling. */
export const LISTING_TRANSITIONS: Record<ListingStatus, ListingStatus[]> = {
  draft: ["submitted", "archived"],
  submitted: ["pending_review", "rejected", "archived"],
  pending_review: ["approved", "rejected", "archived"],
  approved: ["published", "suspended", "rejected", "archived"],
  published: ["suspended", "archived", "approved"],
  suspended: ["published", "archived"],
  rejected: ["pending_review", "archived"],
  archived: ["draft", "pending_review"],
};

export const isPublicListingStatus = (s?: string | null) =>
  !!s && (PUBLIC_LISTING_STATUSES as string[]).includes(s);
