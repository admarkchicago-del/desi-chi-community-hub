import { supabase } from "@/integrations/supabase/client";

/**
 * Canonical Marketplace search contract (M3).
 *
 * One backend pathway — the `marketplace_search` RPC — powers browse, keyword
 * search, category/subcategory pages and location filtering. The RPC enforces
 * public lifecycle eligibility (active listings, active categories) and returns
 * a purpose-built public shape: no seller phone/email/WhatsApp, no moderation
 * notes, no internal audit fields.
 */
export type MarketplaceSort = "relevance" | "newest" | "oldest" | "price_asc" | "price_desc";

export type MarketplaceSearchParams = {
  q?: string;
  category?: string;      // canonical category slug
  subcategory?: string;   // canonical subcategory slug
  city?: string;
  state?: string;
  zip?: string;
  neighborhood?: string;
  listingType?: string;
  condition?: string;
  sellerType?: "individual" | "business" | "";
  remoteOnly?: boolean;
  minPrice?: number | null;
  maxPrice?: number | null;
  freeOnly?: boolean;
  featuredOnly?: boolean;
  sort?: MarketplaceSort;
  page?: number;
  pageSize?: number;
};

export type MarketplaceSearchRow = {
  id: string;
  title: string;
  description: string | null;
  price_cents: number | null;
  currency: string;
  listing_type: string;
  condition: string | null;
  category_slug: string | null;
  category_name: string | null;
  subcategory_slug: string | null;
  subcategory_name: string | null;
  city: string | null;
  state: string | null;
  neighborhood: string | null;
  zip: string | null;
  location_mode: "fixed" | "service_area" | "remote";
  images: any;
  tags: string[] | null;
  is_featured: boolean;
  is_urgent: boolean;
  is_negotiable: boolean;
  seller_id: string;
  business_id: string | null;
  business_name: string | null;
  views_count: number;
  created_at: string;
  published_at: string | null;
  relevance: number;
  /** True when this row occupies a paid promoted slot (M9). */
  is_promoted: boolean;
  /** 'promoted' | 'organic' — mirrors what analytics must record. */
  placement: "promoted" | "organic";
  total_count: number;
};


export const DEFAULT_PAGE_SIZE = 24;

export const EMPTY_SEARCH: MarketplaceSearchParams = {
  q: "",
  category: "",
  subcategory: "",
  city: "",
  state: "",
  zip: "",
  neighborhood: "",
  listingType: "",
  condition: "",
  sellerType: "",
  remoteOnly: false,
  minPrice: null,
  maxPrice: null,
  freeOnly: false,
  sort: "relevance",
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
};

export async function searchMarketplace(p: MarketplaceSearchParams) {
  const { data, error } = await (supabase.rpc as any)("marketplace_search", {
    _q: p.q || null,
    _category: p.category || null,
    _subcategory: p.subcategory || null,
    _city: p.city || null,
    _state: p.state || null,
    _zip: p.zip || null,
    _neighborhood: p.neighborhood || null,
    _listing_type: p.listingType || null,
    _condition: p.condition || null,
    _seller_type: p.sellerType || null,
    _remote_only: !!p.remoteOnly,
    // Remote/online listings stay discoverable when a location filter is set.
    _include_remote: true,
    _min_price: p.minPrice ?? null,
    _max_price: p.maxPrice ?? null,
    _free_only: !!p.freeOnly,
    _featured_only: !!p.featuredOnly,
    _sort: p.sort || "relevance",
    _page: p.page || 1,
    _page_size: p.pageSize || DEFAULT_PAGE_SIZE,
  });
  if (error) throw error;
  const rows = (data ?? []) as MarketplaceSearchRow[];
  return { rows, total: rows.length ? Number(rows[0].total_count) : 0 };
}

/* ------------------------- URL state (shareable) ------------------------- */

export function paramsFromSearch(sp: URLSearchParams): MarketplaceSearchParams {
  const num = (v: string | null) => (v && !Number.isNaN(Number(v)) ? Number(v) : null);
  return {
    q: sp.get("q") || "",
    category: sp.get("category") || "",
    subcategory: sp.get("subcategory") || "",
    city: sp.get("city") || "",
    state: sp.get("state") || "",
    zip: sp.get("zip") || "",
    neighborhood: sp.get("neighborhood") || "",
    listingType: sp.get("type") || "",
    condition: sp.get("condition") || "",
    sellerType: (sp.get("seller") as MarketplaceSearchParams["sellerType"]) || "",
    remoteOnly: sp.get("remote") === "1",
    minPrice: num(sp.get("min")),
    maxPrice: num(sp.get("max")),
    freeOnly: sp.get("free") === "1",
    sort: (sp.get("sort") as MarketplaceSort) || "relevance",
    page: Math.max(1, num(sp.get("page")) ?? 1),
    pageSize: DEFAULT_PAGE_SIZE,
  };
}

export function searchToParams(p: MarketplaceSearchParams): URLSearchParams {
  const sp = new URLSearchParams();
  const set = (k: string, v?: string | null) => { if (v) sp.set(k, v); };
  set("q", p.q);
  set("category", p.category);
  set("subcategory", p.subcategory);
  set("city", p.city);
  set("state", p.state);
  set("zip", p.zip);
  set("neighborhood", p.neighborhood);
  set("type", p.listingType);
  set("condition", p.condition);
  set("seller", p.sellerType);
  if (p.remoteOnly) sp.set("remote", "1");
  if (p.freeOnly) sp.set("free", "1");
  if (p.minPrice != null) sp.set("min", String(p.minPrice));
  if (p.maxPrice != null) sp.set("max", String(p.maxPrice));
  if (p.sort && p.sort !== "relevance") sp.set("sort", p.sort);
  if (p.page && p.page > 1) sp.set("page", String(p.page));
  return sp;
}

export function activeFilterCount(p: MarketplaceSearchParams) {
  return [
    p.category, p.subcategory, p.city, p.state, p.zip, p.neighborhood,
    p.listingType, p.condition, p.sellerType,
  ].filter(Boolean).length
    + (p.remoteOnly ? 1 : 0)
    + (p.freeOnly ? 1 : 0)
    + (p.minPrice != null ? 1 : 0)
    + (p.maxPrice != null ? 1 : 0);
}
