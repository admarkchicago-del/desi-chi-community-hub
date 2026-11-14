/**
 * Desi Herald Directory — D4 search grammar.
 *
 * A single serialisable query object shared by the directory explorer, the
 * category/city landing pages and the URL. Everything that changes what the
 * user sees lives here so results are shareable, bookmarkable and crawlable.
 */

export type DirectorySort = "relevance" | "rating" | "reviews" | "distance" | "newest" | "name";

export const DIRECTORY_SORTS: { value: DirectorySort; label: string }[] = [
  { value: "relevance", label: "Best match" },
  { value: "rating", label: "Top rated" },
  { value: "reviews", label: "Most reviewed" },
  { value: "distance", label: "Nearest" },
  { value: "newest", label: "Newest" },
  { value: "name", label: "A → Z" },
];

export interface DirectoryQuery {
  q: string;
  category: string;          // category NAME, "All" = no filter
  state: string;             // 2-letter code, "all" = no filter
  city: string;              // city NAME, "all" = no filter
  neighborhood: string;      // "all" = no filter
  verifiedOnly: boolean;
  featuredOnly: boolean;
  openNow: boolean;
  minRating: number | null;
  priceRanges: string[];
  sort: DirectorySort;
  lat: number | null;
  lng: number | null;
  radiusMi: number | null;
}

export const EMPTY_QUERY: DirectoryQuery = {
  q: "",
  category: "All",
  state: "all",
  city: "all",
  neighborhood: "all",
  verifiedOnly: false,
  featuredOnly: false,
  openNow: false,
  minRating: null,
  priceRanges: [],
  sort: "relevance",
  lat: null,
  lng: null,
  radiusMi: null,
};

export const PRICE_RANGES = ["$", "$$", "$$$", "$$$$"];
export const RADIUS_OPTIONS = [5, 10, 25, 50, 100];

const num = (v: string | null): number | null => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

export const parseDirectoryParams = (sp: URLSearchParams): DirectoryQuery => ({
  q: sp.get("q") ?? "",
  category: sp.get("category") || "All",
  state: sp.get("state") || "all",
  city: sp.get("city") || "all",
  neighborhood: sp.get("neighborhood") || "all",
  verifiedOnly: sp.get("verified") === "1",
  featuredOnly: sp.get("featured") === "1",
  openNow: sp.get("open") === "1",
  minRating: num(sp.get("rating")),
  priceRanges: (sp.get("price") || "").split(",").filter(Boolean),
  sort: (DIRECTORY_SORTS.find((s) => s.value === sp.get("sort"))?.value ?? "relevance") as DirectorySort,
  lat: num(sp.get("lat")),
  lng: num(sp.get("lng")),
  radiusMi: num(sp.get("radius")),
});

export const buildDirectoryParams = (q: DirectoryQuery): URLSearchParams => {
  const sp = new URLSearchParams();
  if (q.q.trim()) sp.set("q", q.q.trim());
  if (q.category && q.category !== "All") sp.set("category", q.category);
  if (q.state && q.state !== "all") sp.set("state", q.state);
  if (q.city && q.city !== "all") sp.set("city", q.city);
  if (q.neighborhood && q.neighborhood !== "all") sp.set("neighborhood", q.neighborhood);
  if (q.verifiedOnly) sp.set("verified", "1");
  if (q.featuredOnly) sp.set("featured", "1");
  if (q.openNow) sp.set("open", "1");
  if (q.minRating) sp.set("rating", String(q.minRating));
  if (q.priceRanges.length) sp.set("price", q.priceRanges.join(","));
  if (q.sort !== "relevance") sp.set("sort", q.sort);
  if (q.lat != null && q.lng != null) {
    sp.set("lat", q.lat.toFixed(5));
    sp.set("lng", q.lng.toFixed(5));
    if (q.radiusMi) sp.set("radius", String(q.radiusMi));
  }
  return sp;
};

export const activeFilterCount = (q: DirectoryQuery): number =>
  [
    q.category !== "All",
    q.state !== "all",
    q.city !== "all",
    q.neighborhood !== "all",
    q.verifiedOnly,
    q.featuredOnly,
    q.openNow,
    q.minRating != null,
    q.priceRanges.length > 0,
    q.lat != null && q.radiusMi != null,
  ].filter(Boolean).length;

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Human sentence used in headings + meta descriptions. */
export const describeQuery = (q: DirectoryQuery): string => {
  const what = q.category !== "All" ? q.category : "Desi & South Asian businesses";
  const where = [q.neighborhood !== "all" ? q.neighborhood : null, q.city !== "all" ? q.city : null, q.state !== "all" ? q.state : null]
    .filter(Boolean)
    .join(", ");
  return where ? `${what} in ${where}` : `${what} across the USA`;
};
