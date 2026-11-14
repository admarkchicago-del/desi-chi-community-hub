import { useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import DirectoryExplorer from "./DirectoryExplorer";
import {
  EMPTY_QUERY, buildDirectoryParams, parseDirectoryParams, type DirectoryQuery,
} from "@/lib/directory/searchQuery";

type Props = {
  initialKeyword?: string;
  initialCategory?: string;
  initialState?: string;
  initialCity?: string;
  initialNeighborhood?: string;
  initialLat?: number | null;
  initialLng?: number | null;
  filterSignal?: number;
};

/**
 * URL-synced wrapper around the directory search engine. Every filter lives in
 * the query string so results are shareable and back/forward works.
 */
const BusinessListings = ({
  initialKeyword, initialCategory, initialState, initialCity, initialNeighborhood,
  initialLat = null, initialLng = null, filterSignal,
}: Props = {}) => {
  const [sp, setSp] = useSearchParams();

  const query: DirectoryQuery = useMemo(() => parseDirectoryParams(sp), [sp]);

  const onQueryChange = useCallback(
    (patch: Partial<DirectoryQuery>) => {
      setSp((prev) => {
        const next = buildDirectoryParams({ ...parseDirectoryParams(prev), ...patch });
        // preserve unrelated params owned by the page
        prev.forEach((v, k) => {
          if (!next.has(k) && !DIRECTORY_KEYS.includes(k)) next.set(k, v);
        });
        return next;
      }, { replace: true });
    },
    [setSp],
  );

  // Parent-driven filter presets (hero search, category tiles, city tiles).
  useEffect(() => {
    if (filterSignal === undefined) return;
    onQueryChange({
      ...EMPTY_QUERY,
      q: initialKeyword ?? "",
      category: initialCategory || "All",
      state: initialState || "all",
      city: initialCity || "all",
      neighborhood: initialNeighborhood || "all",
      lat: initialLat,
      lng: initialLng,
      radiusMi: initialLat != null && initialLng != null ? (query.radiusMi ?? 25) : null,
      sort: initialLat != null && initialLng != null ? "distance" : query.sort,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterSignal]);

  return <DirectoryExplorer query={query} onQueryChange={onQueryChange} />;
};

const DIRECTORY_KEYS = [
  "q", "category", "state", "city", "neighborhood", "verified", "featured",
  "open", "rating", "price", "sort", "lat", "lng", "radius",
];

export default BusinessListings;
