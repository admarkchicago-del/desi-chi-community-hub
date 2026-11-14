import { supabase } from "@/integrations/supabase/client";
import { OWNER_BUSINESS_COLUMNS } from "@/hooks/useOwnerBusinesses";

export type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Persists an owner edit and re-reads the row so the UI reflects what the
 * database actually stored (the D1 guard trigger silently reverts any
 * platform-controlled field, so we never assume the payload was accepted).
 */
export async function saveOwnerBusiness(id: string, patch: Record<string, any>) {
  const { error } = await supabase.from("businesses").update(patch as any).eq("id", id);
  if (error) return { data: null, error };
  const { data, error: readErr } = await supabase
    .from("businesses")
    .select(OWNER_BUSINESS_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (readErr) return { data: null, error: readErr };
  if (!data) return { data: null, error: { message: "Save could not be confirmed." } as any };
  return { data, error: null };
}

export function friendlyError(err: any): string {
  const msg = String(err?.message || err || "");
  if (/row-level security|permission denied/i.test(msg)) return "You do not have permission to change this listing.";
  if (/duplicate key/i.test(msg)) return "That value is already in use.";
  if (/Failed to fetch|network/i.test(msg)) return "Network problem — your changes were not saved. Try again.";
  return msg || "Something went wrong. Your changes were not saved.";
}
