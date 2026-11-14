import { supabase } from "@/integrations/supabase/client";
import type { StaffModerationAction } from "./status";

/**
 * Marketplace authority operations.
 *
 * Sellers cannot write status / featured / moderation columns directly:
 * column privileges are revoked and the `classifieds_guard_protected` trigger
 * reverts protected columns. All staff mutations must go through these
 * SECURITY DEFINER RPCs, which check Marketplace RBAC and write `admin_audit_log`.
 */
export async function moderateListing(
  listingId: string,
  action: StaffModerationAction,
  reason?: string,
  /**
   * Optimistic-concurrency guard (M6): the status the moderator was looking at.
   * If another moderator already changed the listing the RPC rejects the call
   * instead of silently overwriting their decision.
   */
  expectedStatus?: string | null,
) {
  const { data, error } = await supabase.rpc("marketplace_moderate_listing" as any, {
    _listing_id: listingId,
    _action: action,
    _reason: reason ?? null,
    _expected_status: expectedStatus ?? null,
  } as any);
  if (error) throw error;
  return data as any;
}

/** Staff-only expiry duration control, audited server-side. Lives with taxonomy (M6). */
export async function setCategoryDuration(categoryId: string, days: number) {
  const { data, error } = await supabase.rpc("marketplace_set_category_duration" as any, {
    _category_id: categoryId,
    _days: days,
  } as any);
  if (error) throw error;
  return data as any;
}

export async function setListingFeatured(
  listingId: string,
  featured: boolean,
  opts?: { tier?: string; startsAt?: string | null; endsAt?: string | null; source?: string },
) {
  const { data, error } = await supabase.rpc("marketplace_set_featured" as any, {
    _listing_id: listingId,
    _featured: featured,
    _tier: opts?.tier ?? "free",
    _starts_at: opts?.startsAt ?? null,
    _ends_at: opts?.endsAt ?? null,
    _source: opts?.source ?? "manual_comp",
  } as any);
  if (error) throw error;
  return data as any;
}

/** Map a status value chosen in an admin dropdown to a moderation action. */
export const STATUS_TO_ACTION: Record<string, StaffModerationAction | undefined> = {
  active: "approve",
  rejected: "reject",
  suspended: "suspend",
  spam: "spam",
  archived: "archive",
  expired: "expire",
};
