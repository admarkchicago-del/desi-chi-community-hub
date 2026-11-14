import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { DirectoryQuery } from "@/lib/directory/searchQuery";

export const DIRECTORY_PAGE_SIZE = 24;

export interface DirectoryResult {
  id: string;
  name: string;
  slug: string;
  category: string | null;
  subcategory: string | null;
  description: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  neighborhood: string | null;
  website: string | null;
  cover_image: string | null;
  logo: string | null;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  reviews_count: number | null;
  featured: boolean;
  verified: boolean;
  plan: string | null;
  price_range: string | null;
  tags: string[] | null;
  has_phone: boolean;
  open_now: boolean | null;
  distance_mi: number | null;
  relevance: number | null;
  total_count: number;
}

const rpcArgs = (q: DirectoryQuery, offset: number) => ({
  _q: q.q.trim() || null,
  _category: q.category && q.category !== "All" ? q.category : null,
  _state: q.state && q.state !== "all" ? q.state : null,
  _city: q.city && q.city !== "all" ? q.city : null,
  _neighborhood: q.neighborhood && q.neighborhood !== "all" ? q.neighborhood : null,
  _verified_only: q.verifiedOnly,
  _featured_only: q.featuredOnly,
  _open_now: q.openNow,
  _min_rating: q.minRating,
  _price_ranges: q.priceRanges.length ? q.priceRanges : null,
  _lat: q.lat,
  _lng: q.lng,
  _radius_mi: q.lat != null && q.lng != null ? q.radiusMi : null,
  _sort: q.sort,
  _limit: DIRECTORY_PAGE_SIZE,
  _offset: offset,
});

/** Server-side, relevance-ranked directory search with cursorless paging. */
export async function fetchDirectoryResults(query: DirectoryQuery, offset = 0, limit = DIRECTORY_PAGE_SIZE): Promise<DirectoryResult[]> {
  const { data, error } = await supabase.rpc("search_businesses", { ...rpcArgs(query, offset), _limit: limit });
  if (error) throw error;
  return (data ?? []) as DirectoryResult[];
}

export function useDirectorySearch(query: DirectoryQuery, enabled = true) {
  return useInfiniteQuery({
    enabled,
    queryKey: ["directory", "search", query],
    initialPageParam: 0,
    staleTime: 30_000,
    queryFn: ({ pageParam }) => fetchDirectoryResults(query, pageParam),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((n, p) => n + p.length, 0);
      const total = lastPage[0]?.total_count ?? loaded;
      return loaded < total ? loaded : undefined;
    },
  });
}

export interface CategoryCount {
  category: string;
  slug: string | null;
  icon: string | null;
  listing_count: number;
}

export function useDirectoryCategoryCounts(state?: string, city?: string) {
  return useQuery({
    queryKey: ["directory", "category-counts", state ?? null, city ?? null],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<CategoryCount[]> => {
      const { data, error } = await (supabase.rpc as any)("directory_category_counts", {
        _state: state && state !== "all" ? state : null,
        _city: city && city !== "all" ? city : null,
      });
      if (error) throw error;
      return (data ?? []) as CategoryCount[];
    },
  });
}

export interface CityCount {
  city: string;
  state: string | null;
  slug: string | null;
  listing_count: number;
}

export function useDirectoryCityCounts(state?: string, limit = 24) {
  return useQuery({
    queryKey: ["directory", "city-counts", state ?? null, limit],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<CityCount[]> => {
      const { data, error } = await (supabase.rpc as any)("directory_city_counts", {
        _state: state && state !== "all" ? state : null,
        _limit: limit,
      });
      if (error) throw error;
      return (data ?? []) as CityCount[];
    },
  });
}

export interface DirectorySuggestion {
  kind: "business" | "category" | "city";
  label: string;
  sublabel: string | null;
  slug: string | null;
  state: string | null;
}

export function useDirectorySuggest(term: string) {
  const t = term.trim();
  return useQuery({
    enabled: t.length >= 2,
    queryKey: ["directory", "suggest", t],
    staleTime: 60_000,
    queryFn: async (): Promise<DirectorySuggestion[]> => {
      const { data, error } = await (supabase.rpc as any)("directory_suggest", { _q: t, _limit: 6 });
      if (error) throw error;
      return (data ?? []) as DirectorySuggestion[];
    },
  });
}
