import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useUserLocation } from "@/hooks/useUserLocation";
import {
  activeFilterCount, paramsFromSearch, searchToParams,
  type MarketplaceSearchParams,
} from "@/lib/marketplace/search";

export type MarketplaceSearchLocks = {
  lockedCategory?: string;
  lockedSubcategory?: string;
  lockedCity?: string;
  lockedState?: string;
};

/**
 * THE canonical Marketplace search state (search intent update).
 *
 * The URL is the single source of truth; the shared Desi Herald Active
 * Location seeds WHERE when the URL carries none. Hero mode and results mode
 * are two renderings of this one state — they can never drift, and both feed
 * the same `marketplace_search` backend authority (M3).
 */
export function useMarketplaceSearchState(locks: MarketplaceSearchLocks = {}) {
  const { lockedCategory, lockedSubcategory, lockedCity, lockedState } = locks;
  const [sp, setSp] = useSearchParams();
  const { location } = useUserLocation();

  const params: MarketplaceSearchParams = useMemo(() => {
    const base = paramsFromSearch(sp);
    if (!base.city && !base.state && !base.zip && !base.neighborhood) {
      if (location.city && location.city !== "all") base.city = location.city;
      if (location.state && location.state !== "all") base.state = location.state;
    }
    if (lockedCategory) base.category = lockedCategory;
    if (lockedSubcategory) base.subcategory = lockedSubcategory;
    if (lockedCity) { base.city = lockedCity; base.zip = ""; base.neighborhood = ""; }
    if (lockedState) base.state = lockedState;
    return base;
  }, [sp, location.city, location.state, lockedCategory, lockedSubcategory, lockedCity, lockedState]);

  const update = (patch: Partial<MarketplaceSearchParams>, resetPage = true) => {
    const next = { ...params, ...patch, page: resetPage ? 1 : patch.page ?? params.page };
    if (lockedCategory) delete (next as any).category;
    if (lockedSubcategory) delete (next as any).subcategory;
    if (lockedCity) delete (next as any).city;
    if (lockedState) delete (next as any).state;
    setSp(searchToParams(next), { replace: false });
  };

  const clearAll = () => setSp(new URLSearchParams(), { replace: false });

  const locationLabel = params.neighborhood || params.zip
    || [params.city, params.state].filter(Boolean).join(", ");

  /** True once the buyer has expressed any search intent through the URL. */
  const hasSearchIntent = ["q", "category", "subcategory", "city", "state", "zip",
    "neighborhood", "type", "condition", "seller", "remote", "free", "min", "max", "sort", "page"]
    .some((k) => !!sp.get(k));

  return {
    params,
    update,
    clearAll,
    locationLabel,
    filterCount: activeFilterCount(params),
    hasSearchIntent,
  };
}
