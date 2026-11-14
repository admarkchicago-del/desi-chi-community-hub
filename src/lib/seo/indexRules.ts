/**
 * Desi Herald — D5 centralised index-eligibility rules.
 *
 * A route resolving is NOT the same as a page deserving to be indexed.
 * Every public directory surface asks this module whether it may be indexed
 * so the policy lives in exactly one place instead of being scattered across
 * page components.
 */

export const SITE_ORIGIN = "https://desiheraldusa.lovable.app";

/**
 * Minimum published inventory a programmatic landing page needs before it is
 * allowed into the index. Tuned to the current dataset (11 published
 * listings); raise as inventory grows.
 */
export const MIN_CATEGORY_LISTINGS = 2;
export const MIN_CITY_LISTINGS = 2;
/** Category+city permutations are deliberately not generated yet. */
export const MIN_CATEGORY_CITY_LISTINGS = 5;

/** Query params that must never create a separate indexable URL. */
export const NON_INDEXABLE_PARAMS = [
  "q", "verified", "featured", "open", "rating", "price",
  "sort", "lat", "lng", "radius", "neighborhood",
  "page", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
  "gclid", "fbclid", "ref",
];

/** True when the current query string turns the page into a filter/search state. */
export const hasNonIndexableParams = (sp: URLSearchParams): boolean =>
  NON_INDEXABLE_PARAMS.some((k) => {
    const v = sp.get(k);
    return v != null && v !== "" && v !== "all";
  });

/**
 * Directory hub: indexable only in its clean state. Any search or filter
 * combination is noindex,follow and canonicalises back to /directory.
 */
export const directoryHubIndexable = (sp: URLSearchParams): boolean =>
  !hasNonIndexableParams(sp) &&
  !(sp.get("category") && sp.get("category") !== "All") &&
  !(sp.get("city") && sp.get("city") !== "all") &&
  !(sp.get("state") && sp.get("state") !== "all");

export const categoryPageIndexable = (opts: {
  known: boolean;
  listingCount: number;
  filtered: boolean;
}) => opts.known && !opts.filtered && opts.listingCount >= MIN_CATEGORY_LISTINGS;

export const cityPageIndexable = (opts: {
  known: boolean;
  listingCount: number;
  filtered: boolean;
}) => opts.known && !opts.filtered && opts.listingCount >= MIN_CITY_LISTINGS;

/**
 * Business profiles. Only listings the public query already returns
 * (approved / published) reach this point; anything else is a hard miss.
 */
export const businessProfileIndexable = (opts: {
  found: boolean;
  hasName: boolean;
}) => opts.found && opts.hasName;

/** Absolute URL helper for canonical / og:url / JSON-LD. */
export const absoluteUrl = (path: string) =>
  `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
