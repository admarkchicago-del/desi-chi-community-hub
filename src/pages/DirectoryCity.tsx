import { useCallback, useEffect, useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import DirectoryExplorer from "@/components/directory/DirectoryExplorer";
import { useDirectoryCategoryCounts, useDirectoryCityCounts } from "@/hooks/useDirectorySearch";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { absoluteUrl, cityPageIndexable, hasNonIndexableParams } from "@/lib/seo/indexRules";
import {
  buildDirectoryParams, parseDirectoryParams, slugify, type DirectoryQuery,
} from "@/lib/directory/searchQuery";
import { track } from "@/lib/analytics/track";

const DirectoryCity = () => {
  const { citySlug = "" } = useParams();
  const [sp, setSp] = useSearchParams();
  const { data: cityCounts = [] } = useDirectoryCityCounts(undefined, 200);

  const match = useMemo(
    () => cityCounts.find((c) => (c.slug ?? slugify(c.city)) === citySlug || slugify(c.city) === citySlug),
    [cityCounts, citySlug],
  );

  const cityName = match?.city ?? citySlug.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  const stateCode = match?.state ?? "all";

  useEffect(() => {
    if (cityName) track({ type: "city_viewed", surface: "city_page", city: cityName, state: stateCode !== "all" ? stateCode : null });
  }, [cityName, stateCode]);

  const query: DirectoryQuery = useMemo(
    () => ({ ...parseDirectoryParams(sp), city: cityName, state: stateCode ?? "all" }),
    [sp, cityName, stateCode],
  );

  const onQueryChange = useCallback(
    (patch: Partial<DirectoryQuery>) => {
      setSp(buildDirectoryParams({ ...query, ...patch, city: cityName, state: stateCode ?? "all" }), { replace: true });
    },
    [query, setSp, cityName, stateCode],
  );

  const { data: categoryCounts = [] } = useDirectoryCategoryCounts(stateCode ?? undefined, cityName);
  const total = match?.listing_count ?? 0;
  const place = [cityName, stateCode !== "all" ? stateCode : null].filter(Boolean).join(", ");
  const filtered = hasNonIndexableParams(sp);
  const topCats = categoryCounts.slice(0, 3).map((c) => c.category.toLowerCase()).join(", ");

  useDocumentMeta({
    title: `Desi & South Asian Businesses in ${place} | DesiHerald Directory`,
    description: total
      ? `${total} South Asian businesses in ${place}${topCats ? ` — including ${topCats}` : ""}. Ratings, reviews, opening hours and directions on DesiHerald.`
      : `South Asian businesses in ${place} on the DesiHerald directory.`,
    canonicalPath: `/directory/city/${citySlug}`,
    noindex: !cityPageIndexable({ known: !!match, listingCount: total, filtered }),
    jsonLd: match
      ? [
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: `Desi businesses in ${place}`,
            url: absoluteUrl(`/directory/city/${citySlug}`),
          },
          {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Directory", item: absoluteUrl("/directory") },
              { "@type": "ListItem", position: 2, name: place, item: absoluteUrl(`/directory/city/${citySlug}`) },
            ],
          },
        ]
      : null,
  });

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main>
        <section className="border-b border-border/60 bg-muted/40">
          <div className="container py-8">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-muted-foreground">
              <Link to="/directory" className="hover:text-primary">Directory</Link>
              <ChevronRight className="h-3 w-3" />
              <span className="text-foreground font-medium">{place}</span>
            </nav>
            <h1 className="mt-3 text-3xl md:text-4xl font-bold text-secondary">Desi businesses in {place}</h1>
            <p className="mt-2 max-w-2xl text-sm md:text-base text-muted-foreground">
              Restaurants, halal grocers, salons, event venues and trusted local services serving the South Asian community in {cityName}.
            </p>
            {categoryCounts.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {categoryCounts.slice(0, 10).map((c) => (
                  <button
                    key={c.category}
                    onClick={() => onQueryChange({ category: c.category })}
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium hover:border-primary/60"
                  >
                    {c.category} <span className="text-muted-foreground">({c.listing_count})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <DirectoryExplorer query={query} onQueryChange={onQueryChange} locked={["city", "state"]} surface="city_page" />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default DirectoryCity;
