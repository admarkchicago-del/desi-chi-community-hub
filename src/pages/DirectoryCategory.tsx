import { useCallback, useEffect, useMemo } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import DirectoryExplorer from "@/components/directory/DirectoryExplorer";
import { useDirectoryCategories } from "@/hooks/useDirectoryCategories";
import { useDirectoryCategoryCounts, useDirectoryCityCounts } from "@/hooks/useDirectorySearch";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { absoluteUrl, categoryPageIndexable, hasNonIndexableParams } from "@/lib/seo/indexRules";
import {
  buildDirectoryParams, parseDirectoryParams, slugify, type DirectoryQuery,
} from "@/lib/directory/searchQuery";
import { track } from "@/lib/analytics/track";

const DirectoryCategory = () => {
  const { categorySlug = "" } = useParams();
  const [sp, setSp] = useSearchParams();
  const { categories, loading } = useDirectoryCategories();
  const { data: counts = [] } = useDirectoryCategoryCounts();
  const { data: cityCounts = [] } = useDirectoryCityCounts(undefined, 12);

  const categoryName = useMemo(() => {
    const fromTaxonomy = categories.find((c) => c.slug === categorySlug)?.name;
    if (fromTaxonomy) return fromTaxonomy;
    const fromCounts = counts.find((c) => (c.slug ?? slugify(c.category)) === categorySlug)?.category;
    return fromCounts ?? null;
  }, [categories, counts, categorySlug]);

  const query: DirectoryQuery = useMemo(
    () => ({ ...parseDirectoryParams(sp), category: categoryName ?? "All" }),
    [sp, categoryName],
  );

  const onQueryChange = useCallback(
    (patch: Partial<DirectoryQuery>) => {
      setSp(buildDirectoryParams({ ...query, ...patch, category: categoryName ?? "All" }), { replace: true });
    },
    [query, setSp, categoryName],
  );

  useEffect(() => {
    if (categoryName) track({ type: "category_viewed", surface: "category_page", category: categoryName });
  }, [categoryName]);

  const total = counts.find((c) => c.category === categoryName)?.listing_count ?? 0;
  const label = categoryName ?? "Directory";
  const filtered = hasNonIndexableParams(sp);

  useDocumentMeta({
    title: `${label} — Desi & South Asian Businesses in the USA | DesiHerald`,
    description: total
      ? `Browse ${total} Desi and South Asian ${label.toLowerCase()} listed on DesiHerald. Compare ratings, reviews, opening hours and contact details by city.`
      : `Desi and South Asian ${label.toLowerCase()} on DesiHerald — ratings, reviews, opening hours and contact details.`,
    canonicalPath: `/directory/category/${categorySlug}`,
    noindex: !categoryPageIndexable({ known: !!categoryName, listingCount: total, filtered }),
    jsonLd: categoryName
      ? [
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: `${label} directory`,
            description: `Desi and South Asian ${label.toLowerCase()} across the United States.`,
            url: absoluteUrl(`/directory/category/${categorySlug}`),
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Directory", item: absoluteUrl("/directory") },
              { "@type": "ListItem", position: 2, name: label, item: absoluteUrl(`/directory/category/${categorySlug}`) },
            ],
          },
        ]
      : null,
  });

  if (!loading && categories.length > 0 && !categoryName) {
    return <Navigate to="/directory" replace />;
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <section className="border-b border-border/60 bg-muted/40">
          <div className="container py-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
              <Link to="/directory" className="hover:text-primary">Directory</Link>
              <ChevronRight className="h-3 w-3" />
              <span className="text-foreground font-medium">{label}</span>
            </nav>
            <h1 className="mt-3 text-3xl md:text-4xl font-bold text-secondary">{label} near you</h1>
            <p className="mt-2 max-w-2xl text-sm md:text-base text-muted-foreground">
              Discover community-trusted {label.toLowerCase()} across the USA — filter by city, rating, price and what's open right now.
            </p>
            {cityCounts.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {cityCounts.slice(0, 10).map((c) => (
                  <button
                    key={`${c.city}-${c.state}`}
                    onClick={() => onQueryChange({ city: c.city, state: c.state ?? "all" })}
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium hover:border-primary/60"
                  >
                    {label} in {c.city}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <DirectoryExplorer query={query} onQueryChange={onQueryChange} locked={["category"]} surface="category_page" />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default DirectoryCategory;
