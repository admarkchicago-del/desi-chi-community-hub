/**
 * Canonical public Deals discovery client.
 *
 * Every public deal surface (hub, search, detail, business strip) reads through
 * this module, which talks only to the server-side `deals_search`,
 * `deals_public_detail` and `deals_public_v` contracts. Eligibility (live,
 * inside its window, approved business) is decided in the database — never here.
 */

import { supabase } from "@/integrations/supabase/client";
import { dealsErrorMessage } from "./api";
import { withDealImageUrl, withDealImageUrls } from "./imageUrls";
import type { DealSort } from "./taxonomy";

export type DealSearchParams = {
  q?: string;
  category?: string;
  city?: string;
  state?: string;
  zip?: string;
  neighborhood?: string;
  dealType?: string;
  endingSoon?: boolean;
  lat?: number | null;
  lng?: number | null;
  radiusMi?: number | null;
  sort?: DealSort;
  page?: number;
  pageSize?: number;
};

export type DealSearchResult = {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  category_slug: string | null;
  category_name: string | null;
  deal_type: string | null;
  discount_label: string | null;
  discount_pct: number | null;
  price_cents: number | null;
  original_price_cents: number | null;
  savings_cents: number | null;
  savings_pct: number | null;
  has_coupon: boolean;
  image: string | null;
  image_path: string | null;
  city: string | null;
  state: string | null;
  neighborhood: string | null;
  starts_at: string | null;
  ends_at: string | null;
  published_at: string | null;
  business_id: string;
  business_name: string | null;
  business_slug: string | null;
  business_verified: boolean | null;
  distance_mi: number | null;
  editorial_pick: boolean;
  relevance: number;
};

export type DealSearchResponse = {
  results: DealSearchResult[];
  total: number;
  page: number;
  pageSize: number;
};

export type DealDetailRecord = DealSearchResult & {
  description: string | null;
  coupon_code: string | null;
  terms: string | null;
  fine_print: string | null;
  images: unknown;
  address: string | null;
  business_city: string | null;
  business_state: string | null;
  business_address: string | null;
  business_website: string | null;
  business_logo: string | null;
  business_phone: string | null;
};

const clean = (v?: string | null) => {
  const s = (v ?? "").trim();
  return s && s.toLowerCase() !== "all" ? s : null;
};

export async function searchDeals(params: DealSearchParams): Promise<DealSearchResponse> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(60, Math.max(1, params.pageSize ?? 24));

  const { data, error } = await (supabase as any).rpc("deals_search", {
    _q: clean(params.q),
    _category: clean(params.category),
    _city: clean(params.city),
    _state: clean(params.state),
    _zip: clean(params.zip),
    _neighborhood: clean(params.neighborhood),
    _deal_type: clean(params.dealType),
    _ending_soon: !!params.endingSoon,
    _lat: params.lat ?? null,
    _lng: params.lng ?? null,
    _radius_mi: params.lat != null && params.lng != null ? params.radiusMi ?? 40 : null,
    _sort: params.sort ?? "relevance",
    _page: page,
    _page_size: pageSize,
  });

  if (error) throw new Error(dealsErrorMessage(error));

  const rows = (data || []) as (DealSearchResult & { total_count: number })[];
  const results = await withDealImageUrls(rows.map(({ total_count: _t, ...r }) => r));
  return {
    results,
    total: rows.length ? Number(rows[0].total_count) : 0,
    page,
    pageSize,
  };
}

export async function fetchDealDetail(slug: string): Promise<DealDetailRecord | null> {
  const { data, error } = await (supabase as any).rpc("deals_public_detail", { _slug: slug });
  if (error) throw new Error(dealsErrorMessage(error));
  const row = (Array.isArray(data) ? data[0] : data) as DealDetailRecord | undefined;
  return await withDealImageUrl(row ?? null);
}

/** Live deals for one business, straight off the canonical eligibility view. */
export async function fetchBusinessDeals(businessSlug: string, limit = 4) {
  const { data, error } = await (supabase as any)
    .from("deals_public_v")
    .select(
      "id, slug, title, short_description, image, image_path, discount_label, discount_pct, deal_type, price_cents, original_price_cents, ends_at, city, state, business_name, business_slug",
    )
    .eq("business_slug", businessSlug)
    .order("ends_at", { ascending: true })
    .limit(limit);
  if (error) throw new Error(dealsErrorMessage(error));
  return await withDealImageUrls((data || []) as any[]);
}

/* ------------ URL <-> params (one shareable contract) ------------ */

export const dealParamsFromSearch = (sp: URLSearchParams): DealSearchParams => ({
  q: sp.get("q") || undefined,
  category: sp.get("category") || undefined,
  city: sp.get("city") || undefined,
  state: sp.get("state") || undefined,
  zip: sp.get("zip") || undefined,
  neighborhood: sp.get("neighborhood") || undefined,
  dealType: sp.get("type") || undefined,
  endingSoon: sp.get("endingSoon") === "1",
  sort: (sp.get("sort") as DealSort) || "relevance",
  page: sp.get("page") ? Number(sp.get("page")) : 1,
});

export const dealSearchHref = (params: DealSearchParams) => {
  const sp = new URLSearchParams();
  if (clean(params.q)) sp.set("q", params.q!.trim());
  if (clean(params.category)) sp.set("category", params.category!);
  if (clean(params.city)) sp.set("city", params.city!);
  if (clean(params.state)) sp.set("state", params.state!);
  if (clean(params.zip)) sp.set("zip", params.zip!);
  if (clean(params.neighborhood)) sp.set("neighborhood", params.neighborhood!);
  if (clean(params.dealType)) sp.set("type", params.dealType!);
  if (params.endingSoon) sp.set("endingSoon", "1");
  if (params.sort && params.sort !== "relevance") sp.set("sort", params.sort);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/deals/search?${qs}` : "/deals/search";
};
