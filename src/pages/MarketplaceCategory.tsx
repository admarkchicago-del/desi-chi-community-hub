import { useMemo } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import MarketplaceBrowse from "@/components/marketplace/MarketplaceBrowse";
import Breadcrumbs from "@/components/marketplace/Breadcrumbs";
import NotFound from "@/pages/NotFound";
import { supabase } from "@/integrations/supabase/client";
import { searchMarketplace } from "@/lib/marketplace/search";
import { useMarketplaceTaxonomy } from "@/hooks/useMarketplaceTaxonomy";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import {
  categoryPath, geoPath, categoryIndexable, subcategoryIndexable, geoIndexable,
  hasMarketplaceFilterParams, breadcrumbJsonLd, itemListJsonLd, type BreadcrumbCrumb,
} from "@/lib/seo/marketplaceSeo";

/**
 * Canonical Marketplace category / subcategory / category-in-city browse.
 *
 * One component serves all three because they share the M3 search pipeline;
 * only the SEO envelope (canonical, robots, breadcrumbs, schema) differs.
 * Indexation is gated on real inventory so thin programmatic pages never
 * enter the index (M8).
 */
export default function MarketplaceCategoryPage() {
  const { category, subcategory, city: citySlug } = useParams();
  const [sp] = useSearchParams();
  const { bySlug, isLoading } = useMarketplaceTaxonomy();

  const cat = category ? bySlug.get(category) : undefined;
  const subRaw = subcategory ? bySlug.get(subcategory) : undefined;
  const sub = subRaw && cat && subRaw.parent_id === cat.id ? subRaw : undefined;

  // Canonical geography (M3) — only real, active cities may mint a geo page,
  // which is what stops "chicago-il" / typo variants from becoming URLs.
  const { data: cityRow, isLoading: cityLoading } = useQuery({
    enabled: !!citySlug,
    queryKey: ["marketplace", "geo-city", citySlug],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("cities")
        .select("slug,name,state,is_active")
        .eq("slug", citySlug!)
        .maybeSingle();
      return data ?? null;
    },
  });

  const enabled = !!cat && (!subcategory || !!sub) && (!citySlug || !!cityRow);

  const { data: results } = useQuery({
    enabled,
    queryKey: ["marketplace", "seo-count", category, sub?.slug, cityRow?.name, cityRow?.state],
    staleTime: 60_000,
    queryFn: () =>
      searchMarketplace({
        category,
        subcategory: sub?.slug,
        city: cityRow?.name || undefined,
        state: cityRow?.state || undefined,
        page: 1,
        pageSize: 20,
        sort: "newest",
      }),
  });

  const total = results?.total ?? 0;
  const filtered = hasMarketplaceFilterParams(sp);

  const place = cityRow ? [cityRow.name, cityRow.state].filter(Boolean).join(", ") : null;
  const label = sub?.name || cat?.name || "Marketplace";
  const heading = place ? `${label} in ${place}` : label;

  const canonicalPath = useMemo(() => {
    if (!cat) return "/marketplace";
    if (cityRow) return geoPath(cat.slug, cityRow.slug);
    return categoryPath(cat.slug, sub?.slug);
  }, [cat, sub, cityRow]);

  const indexable = cityRow
    ? geoIndexable({ known: enabled, filtered, listingCount: total })
    : sub
      ? subcategoryIndexable({ known: enabled, filtered, listingCount: total })
      : categoryIndexable({ known: enabled, filtered, listingCount: total });

  const crumbs: BreadcrumbCrumb[] = [
    { name: "Marketplace", path: "/marketplace" },
    ...(cat ? [{ name: cat.name, path: categoryPath(cat.slug) }] : []),
    ...(sub ? [{ name: sub.name, path: categoryPath(cat!.slug, sub.slug) }] : []),
    ...(cityRow && cat ? [{ name: place!, path: geoPath(cat.slug, cityRow.slug) }] : []),
  ];

  const description = place
    ? `${total} ${label.toLowerCase()} listing${total === 1 ? "" : "s"} in ${place} from the South Asian community on Desi Herald Marketplace.`
    : `Browse ${label.toLowerCase()} listings from the South Asian community on Desi Herald Marketplace — buy, sell and find local services.`;

  useDocumentMeta({
    title: `${heading} | Desi Herald Marketplace`.slice(0, 70),
    description: description.slice(0, 158),
    canonicalPath,
    noindex: !indexable,
    jsonLd: [
      breadcrumbJsonLd(crumbs),
      ...(indexable && results?.rows?.length
        ? [itemListJsonLd({ name: heading, canonicalPath, items: results.rows.map((r) => ({ id: r.id, title: r.title })) })]
        : []),
    ],
  });

  if (isLoading || (citySlug && cityLoading)) {
    return <div className="container py-20 text-center text-muted-foreground">Loading…</div>;
  }
  // Invalid category, broken parent-child relationship or unknown city -> hard not-found.
  if (!cat || (subcategory && !sub) || (citySlug && (!cityRow || cityRow.is_active === false))) {
    return <NotFound />;
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <Breadcrumbs crumbs={crumbs} />
        <MarketplaceBrowse
          lockedCategory={cat.slug}
          lockedSubcategory={sub?.slug}
          lockedCity={cityRow?.name || undefined}
          lockedState={cityRow?.state || undefined}
          heading={heading}
        />
        {!sub && !cityRow && (
          <nav aria-label="Subcategories" className="container pb-10 flex flex-wrap gap-2">
            {[...bySlug.values()]
              .filter((c) => c.parent_id === cat.id)
              .map((c) => (
                <Link
                  key={c.slug}
                  to={categoryPath(cat.slug, c.slug)}
                  className="px-3 py-1.5 rounded-full border border-border/60 text-sm hover:border-primary hover:text-primary transition-smooth"
                >
                  {c.name}
                </Link>
              ))}
          </nav>
        )}
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
