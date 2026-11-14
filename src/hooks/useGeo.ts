import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type GeoState = { code: string; name: string; region_id: string | null; is_featured: boolean };
export type GeoCity = {
  id: string;
  name: string;
  slug: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  metro: string | null;
  is_featured: boolean;
  population_rank: number | null;
};
export type GeoNeighborhood = { id: string; name: string; city_id: string };

export function useStates() {
  return useQuery({
    queryKey: ["geo", "states"],
    staleTime: 60 * 60 * 1000,
    queryFn: async (): Promise<GeoState[]> => {
      const { data, error } = await supabase
        .from("states" as any)
        .select("code,name,region_id,is_featured")
        .order("is_featured", { ascending: false })
        .order("name", { ascending: true });
      if (error) throw error;
      return (data as any) || [];
    },
  });
}

export function useCities(stateCode?: string) {
  return useQuery({
    enabled: !!stateCode,
    queryKey: ["geo", "cities", stateCode],
    staleTime: 60 * 60 * 1000,
    queryFn: async (): Promise<GeoCity[]> => {
      const { data, error } = await supabase
        .from("cities")
        .select("id,name,slug,state,latitude,longitude,metro,is_featured,population_rank")
        .eq("state", stateCode!)
        .order("is_featured", { ascending: false })
        .order("population_rank", { ascending: true, nullsFirst: false })
        .order("name", { ascending: true })
        .limit(500);
      if (error) throw error;
      return (data as any) || [];
    },
  });
}

export function useFeaturedCities() {
  return useQuery({
    queryKey: ["geo", "cities", "featured"],
    staleTime: 60 * 60 * 1000,
    queryFn: async (): Promise<GeoCity[]> => {
      const { data, error } = await supabase
        .from("cities")
        .select("id,name,slug,state,latitude,longitude,metro,is_featured,population_rank")
        .eq("is_featured", true)
        .order("population_rank", { ascending: true, nullsFirst: false })
        .limit(60);
      if (error) throw error;
      return (data as any) || [];
    },
  });
}

export function useNeighborhoods(cityId?: string) {
  return useQuery({
    enabled: !!cityId,
    queryKey: ["geo", "neighborhoods", cityId],
    staleTime: 60 * 60 * 1000,
    queryFn: async (): Promise<GeoNeighborhood[]> => {
      const { data, error } = await supabase
        .from("neighborhoods" as any)
        .select("id,name,city_id")
        .eq("city_id", cityId!)
        .order("name", { ascending: true });
      if (error) throw error;
      return (data as any) || [];
    },
  });
}
