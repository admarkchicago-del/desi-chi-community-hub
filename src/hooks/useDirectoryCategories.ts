import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type DirectoryCategory = {
  id: string;
  slug: string;
  name: string;
  sort_order: number | null;
  parent_id: string | null;
};

/**
 * Fallback list mirrors what the app shipped with before the taxonomy moved to
 * the database. It is only used if the categories table cannot be reached, so
 * the public directory never renders an empty category picker.
 */
export const FALLBACK_DIRECTORY_CATEGORIES = [
  "Restaurants",
  "Clothing & Fashion",
  "Groceries & Halal Meat",
  "Beauty & Salons",
  "Services",
  "Event Venues",
  "Health & Wellness",
  "Education",
  "Religious",
  "Other",
];

let cache: DirectoryCategory[] | null = null;

export function useDirectoryCategories() {
  const [categories, setCategories] = useState<DirectoryCategory[]>(cache ?? []);
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    let active = true;
    if (cache) return;
    (async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, slug, name, sort_order, parent_id")
        .eq("is_active", true)
        .is("parent_id", null)
        .order("sort_order", { ascending: true });
      if (!active) return;
      if (!error && data && data.length > 0) {
        cache = data as DirectoryCategory[];
        setCategories(cache);
      } else {
        setCategories(
          FALLBACK_DIRECTORY_CATEGORIES.map((name, i) => ({
            id: `fallback-${i}`,
            slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            name,
            sort_order: i,
            parent_id: null,
          }))
        );
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  return { categories, categoryNames: categories.map((c) => c.name), loading };
}
