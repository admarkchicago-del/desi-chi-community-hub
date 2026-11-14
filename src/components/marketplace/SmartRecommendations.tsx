import { useEffect, useState } from "react";
import MarketplaceCard, { type MarketplaceListing } from "./MarketplaceCard";
import { useSavedListings } from "@/hooks/useSavedListings";
import { useRecentlyViewed } from "@/hooks/useRecentlyViewed";
import SectionHeader from "@/components/common/SectionHeader";
import { searchMarketplace, type MarketplaceSearchRow } from "@/lib/marketplace/search";

type Mode = "similar" | "recommended" | "also_viewed" | "recently_added" | "trending" | "recently_viewed";

const TITLES: Record<Mode, { title: string; eyebrow: string; description?: string }> = {
  similar: { eyebrow: "More like this", title: "Similar Listings" },
  recommended: { eyebrow: "For you", title: "Recommended For You" },
  also_viewed: { eyebrow: "Nearby", title: "More In This Area" },
  recently_added: { eyebrow: "Fresh", title: "Recently Added" },
  trending: { eyebrow: "New", title: "New This Week" },
  recently_viewed: { eyebrow: "Continue Browsing", title: "Recently Viewed" },
};

function toCard(r: MarketplaceSearchRow): MarketplaceListing {
  return {
    id: r.id,
    title: r.title,
    price_cents: r.price_cents,
    currency: r.currency,
    city: r.city,
    neighborhood: r.neighborhood,
    created_at: r.created_at,
    images: r.images,
    is_featured: r.is_featured,
    is_urgent: r.is_urgent,
    is_negotiable: r.is_negotiable,
    status: "active",
  } as MarketplaceListing;
}

/**
 * All strips read from the canonical `marketplace_search` RPC — no direct table
 * queries, no legacy free-text category column, no invented ranking metrics.
 */
export default function SmartRecommendations({
  mode,
  categorySlug,
  city,
  excludeId,
  limit = 8,
}: {
  mode: Mode;
  categorySlug?: string | null;
  city?: string | null;
  excludeId?: string;
  limit?: number;
}) {
  const [items, setItems] = useState<MarketplaceListing[]>([]);
  const { savedIds, toggle } = useSavedListings();
  const { ids: recentIds } = useRecentlyViewed();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (mode === "recently_viewed") {
          const wanted = recentIds.filter((id) => id !== excludeId);
          if (!wanted.length) { if (!cancelled) setItems([]); return; }
          // Fetch a recent page and intersect with locally-viewed ids (client-side
          // ordering only — eligibility is still decided by the backend).
          const { rows } = await searchMarketplace({ sort: "newest", page: 1, pageSize: 60 });
          const byId = new Map(rows.map((r) => [r.id, r]));
          const ordered = wanted.map((id) => byId.get(id)).filter(Boolean) as MarketplaceSearchRow[];
          if (!cancelled) setItems(ordered.slice(0, limit).map(toCard));
          return;
        }

        const { rows } = await searchMarketplace({
          category: (mode === "similar" || mode === "recommended") ? (categorySlug || "") : "",
          city: (mode === "similar" || mode === "also_viewed") ? (city || "") : "",
          sort: "newest",
          page: 1,
          pageSize: limit + (excludeId ? 1 : 0),
        });
        const filtered = excludeId ? rows.filter((r) => r.id !== excludeId) : rows;
        if (!cancelled) setItems(filtered.slice(0, limit).map(toCard));
      } catch {
        if (!cancelled) setItems([]);
      }
    })();
    return () => { cancelled = true; };
  }, [mode, categorySlug, city, excludeId, limit, recentIds]);

  if (!items.length) return null;
  const t = TITLES[mode];

  return (
    <section className="container py-8">
      <SectionHeader eyebrow={t.eyebrow} title={t.title} description={t.description} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((l) => (
          <MarketplaceCard key={l.id} listing={l} isSaved={savedIds.has(l.id)} onToggleSave={toggle} />
        ))}
      </div>
    </section>
  );
}
