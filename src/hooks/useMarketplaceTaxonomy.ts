import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Canonical Marketplace taxonomy (M3).
 *
 * `marketplace_categories` is the single authoritative category system:
 * top-level rows (`parent_id IS NULL`) are categories, children are
 * subcategories. `classified_categories` is legacy/empty and unused.
 */
export type MarketplaceCategory = {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  parent_id: string | null;
  sort_order: number;
  is_active: boolean;
};

export type MarketplaceCategoryNode = MarketplaceCategory & {
  children: MarketplaceCategory[];
};

async function fetchTaxonomy(): Promise<MarketplaceCategory[]> {
  const { data, error } = await supabase
    .from("marketplace_categories")
    .select("id,slug,name,icon,parent_id,sort_order,is_active")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as MarketplaceCategory[];
}

export function useMarketplaceTaxonomy() {
  const query = useQuery({
    queryKey: ["marketplace", "taxonomy"],
    staleTime: 10 * 60_000,
    queryFn: fetchTaxonomy,
  });

  const rows = query.data ?? [];
  const parents = rows.filter((r) => !r.parent_id);
  const tree: MarketplaceCategoryNode[] = parents.map((p) => ({
    ...p,
    children: rows.filter((r) => r.parent_id === p.id),
  }));

  const bySlug = new Map(rows.map((r) => [r.slug, r]));

  return {
    ...query,
    categories: parents,
    tree,
    bySlug,
    childrenOf: (parentSlug?: string | null) => {
      const parent = parentSlug ? bySlug.get(parentSlug) : undefined;
      return parent ? rows.filter((r) => r.parent_id === parent.id) : [];
    },
  };
}

export type CategoryCount = { category_id: string; slug: string; name: string; listing_count: number };

export function useMarketplaceCategoryCounts() {
  return useQuery({
    queryKey: ["marketplace", "category-counts"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<CategoryCount[]> => {
      const { data, error } = await (supabase.rpc as any)("marketplace_category_counts");
      if (error) throw error;
      return (data ?? []) as CategoryCount[];
    },
  });
}
