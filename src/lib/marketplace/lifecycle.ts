import { supabase } from "@/integrations/supabase/client";

/**
 * Marketplace M6 — listing lifespan helpers.
 *
 * `expires_at` is system-owned: it is written only by publication (staff approval)
 * and by `marketplace_renew_listing`. Sellers cannot write it — the
 * `classifieds_guard_protected` trigger reverts any attempt.
 *
 * "Expiring soon" is a DERIVED state, not a database status.
 */
export const EXPIRING_SOON_DAYS = 7;
/** Early renewal is only allowed inside this window (re-checked server-side). */
export const RENEWAL_WINDOW_DAYS = 7;

export function daysUntil(expiresAt?: string | null): number | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - Date.now();
  return Math.ceil(ms / 86400000);
}

export function isExpired(l: { status?: string | null; expires_at?: string | null }) {
  if (l.status === "expired") return true;
  return !!l.expires_at && new Date(l.expires_at).getTime() <= Date.now();
}

export function isExpiringSoon(l: { status?: string | null; expires_at?: string | null }) {
  if (l.status !== "active" || !l.expires_at) return false;
  const d = daysUntil(l.expires_at);
  return d !== null && d >= 0 && d <= EXPIRING_SOON_DAYS;
}

export function canRenew(l: { status?: string | null; expires_at?: string | null; published_at?: string | null }) {
  if (!l.published_at) return false;
  if (l.status === "expired") return true;
  return isExpiringSoon(l);
}

export function expiryLabel(l: { status?: string | null; expires_at?: string | null }) {
  if (l.status === "expired") return "Expired";
  if (!l.expires_at) return null;
  const d = daysUntil(l.expires_at);
  if (d === null) return null;
  if (d <= 0) return "Expired";
  if (d === 1) return "Expires tomorrow";
  return `Expires in ${d} days`;
}

/** Canonical renewal action — ownership, lifecycle window and new expiry are all server-side. */
export async function renewListing(listingId: string) {
  const { data, error } = await supabase.rpc("marketplace_renew_listing" as any, {
    _listing_id: listingId,
  } as any);
  if (error) throw new Error(error.message);
  const res = (data ?? {}) as { ok?: boolean; error?: string; expires_at?: string };
  if (!res.ok) throw new Error(res.error || "This listing could not be renewed.");
  return res;
}

export interface ListingNotification {
  id: string;
  listing_id: string;
  kind: string;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
}

export async function fetchListingNotifications(limit = 20): Promise<ListingNotification[]> {
  const { data, error } = await supabase
    .from("marketplace_listing_notifications" as any)
    .select("id,listing_id,kind,title,body,read_at,created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return ((data as any[]) || []) as ListingNotification[];
}

export async function markListingNotificationRead(id: string) {
  const { error } = await supabase
    .from("marketplace_listing_notifications" as any)
    .update({ read_at: new Date().toISOString() } as any)
    .eq("id", id);
  if (error) throw new Error(error.message);
}
