import { supabase } from "@/integrations/supabase/client";
import type { UserLocation } from "@/hooks/useUserLocation";

/** Resolve persisted names against the same canonical geography used by the picker. */
export async function resolveHomeNewsLocation(location: UserLocation): Promise<UserLocation | null> {
  if (location.city === "all" || location.citySlug) return location;
  if (location.state === "all") return null;
  const { data, error } = await supabase.from("cities").select("name,slug,state")
    .eq("state", location.state).ilike("name", location.city.replace(/[\\%_]/g, "\\$&"));
  if (error) throw error;
  const matches = (data ?? []).filter(row => row.name.trim().toLowerCase() === location.city.trim().toLowerCase());
  if (matches.length !== 1) return null;
  return { ...location, citySlug: matches[0].slug };
}