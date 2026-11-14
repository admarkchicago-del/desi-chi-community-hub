import { useEffect, useRef } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import {
  searchMarketplace, type MarketplaceSearchParams, type MarketplaceSearchRow,
} from "@/lib/marketplace/search";
import { trackMarketplace } from "@/lib/analytics/marketplaceTrack";
import type { MarketplaceSurface } from "@/lib/analytics/marketplaceEvents";

/**
 * Single hook for every Marketplace discovery surface.
 *
 * Analytics (M7): exactly one `marketplace_search` event per settled query —
 * fired from the data layer, never from a component, so keystrokes,
 * re-renders and cache hits cannot double-count demand.
 */
export function useMarketplaceSearch(
  params: MarketplaceSearchParams,
  enabled = true,
  surface: MarketplaceSurface = "search_results",
) {
  const query = useQuery({
    enabled,
    queryKey: ["marketplace", "search", params],
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
    queryFn: () => searchMarketplace(params),
  });

  const rows: MarketplaceSearchRow[] = query.data?.rows ?? [];
  const total = query.data?.total ?? 0;
  const pageSize = params.pageSize || 24;

  const lastLogged = useRef<string | null>(null);
  const isSettled = query.isSuccess && !query.isPlaceholderData && !query.isFetching;
  useEffect(() => {
    if (!enabled || !isSettled) return;
    const signature = JSON.stringify(params);
    if (lastLogged.current === signature) return;
    lastLogged.current = signature;
    trackMarketplace({
      type: "marketplace_search",
      surface,
      query: params.q || null,
      category_id: null,
      city: params.city || null,
      state: params.state || null,
      result_count: total,
      sort: params.sort || "relevance",
      metadata: {
        category: params.category || null,
        subcategory: params.subcategory || null,
        page: params.page || 1,
        remote_only: !!params.remoteOnly,
        free_only: !!params.freeOnly,
        featured_only: !!params.featuredOnly,
        has_price_filter: params.minPrice != null || params.maxPrice != null,
      },
    });
  }, [enabled, isSettled, params, surface, total]);

  return {
    ...query,
    rows,
    total,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}
