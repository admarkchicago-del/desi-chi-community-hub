import { useQuery } from "@tanstack/react-query";
import { useUserLocation } from "@/hooks/useUserLocation";
import { fetchHomeModule, homeQueryKey, type HomeModule } from "@/lib/home/discovery";

export function useHomeDiscovery(module: HomeModule) {
  const { location } = useUserLocation();
  return useQuery({
    queryKey: homeQueryKey(module, location),
    queryFn: () => fetchHomeModule(module, location),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: true,
    // Never inherit a global keepPreviousData setting on a location transition.
    placeholderData: () => undefined,
  });
}