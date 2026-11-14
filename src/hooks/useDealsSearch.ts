import { useQuery } from "@tanstack/react-query";
import { useUserLocation } from "@/hooks/useUserLocation";
import {
  searchDeals,
  fetchDealDetail,
  fetchBusinessDeals,
  type DealSearchParams,
} from "@/lib/deals/search";
import { fetchDealCategories } from "@/lib/deals/api";

/**
 * Deals search bound to the shared Active Location.
 *
 * When the caller doesn't pin a city/state explicitly, the header's canonical
 * location is inherited, so Deals never contradicts the rest of DesiHerald.
 */
export const useDealsSearch = (params: DealSearchParams, enabled = true) => {
  const { location } = useUserLocation();

  const merged: DealSearchParams = {
    ...params,
    city: params.city ?? (location.city !== "all" ? location.city : undefined),
    state: params.state ?? (location.state !== "all" ? location.state : undefined),
    zip: params.zip ?? location.zip,
    neighborhood: params.neighborhood ?? location.neighborhood,
    lat: params.lat ?? location.latitude ?? null,
    lng: params.lng ?? location.longitude ?? null,
  };

  const query = useQuery({
    queryKey: ["deals-search", merged],
    queryFn: () => searchDeals(merged),
    enabled,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  return { ...query, effectiveParams: merged };
};

export const useDealDetail = (slug?: string) =>
  useQuery({
    queryKey: ["deal-detail", slug],
    queryFn: () => fetchDealDetail(slug!),
    enabled: !!slug,
    staleTime: 60_000,
  });

export const useBusinessDeals = (businessSlug?: string, limit = 4) =>
  useQuery({
    queryKey: ["business-deals", businessSlug, limit],
    queryFn: () => fetchBusinessDeals(businessSlug!, limit),
    enabled: !!businessSlug,
    staleTime: 60_000,
  });

export const useDealCategories = () =>
  useQuery({
    queryKey: ["deal-categories"],
    queryFn: fetchDealCategories,
    staleTime: 10 * 60_000,
  });
