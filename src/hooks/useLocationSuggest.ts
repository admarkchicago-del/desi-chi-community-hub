import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Unified location autocomplete for the Directory "Where" field.
 *
 * Backed by `directory_location_suggest` (city / ZIP / neighborhood) — one
 * indexed, debounced server lookup instead of a client-side geography scan.
 */
export type LocationSuggestion = {
  kind: "city" | "zip" | "neighborhood";
  label: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  neighborhood: string | null;
  city_slug: string | null;
  latitude: number | null;
  longitude: number | null;
};

export function useLocationSuggest(term: string, limit = 8) {
  const t = term.trim();
  return useQuery({
    enabled: t.length >= 2,
    queryKey: ["directory", "location-suggest", t, limit],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<LocationSuggestion[]> => {
      const { data, error } = await (supabase.rpc as any)("directory_location_suggest", {
        _q: t,
        _limit: limit,
      });
      if (error) throw error;
      return (data ?? []) as LocationSuggestion[];
    },
  });
}

export type NearestCity = {
  city: string | null;
  state: string | null;
  city_slug: string | null;
  distance_mi: number | null;
};

/** Resolve display context (nearest known city) for browser coordinates. */
export async function resolveNearestCity(lat: number, lng: number): Promise<NearestCity | null> {
  const { data, error } = await (supabase.rpc as any)("directory_nearest_city", { _lat: lat, _lng: lng });
  if (error) return null;
  const row = (data ?? [])[0] as NearestCity | undefined;
  return row ?? null;
}
