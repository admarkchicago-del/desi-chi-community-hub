/**
 * DesiHerald News — N5 centralised SEO contract.
 *
 * One module owns every "should this News URL be indexed?" decision so that
 * page metadata (robots), internal linking and the sitemap generator can never
 * disagree. A page that is noindex here is never emitted into sitemap.xml, and
 * a URL emitted into sitemap.xml is always indexable here.
 */

export const SITE_ORIGIN = "https://desiheraldusa.lovable.app";
export const NEWS_BRAND = "DesiHerald";
export const NEWS_TITLE_SUFFIX = "DesiHerald News";

/** Branded fallback used when a story has no usable hero image. */
export const NEWS_FALLBACK_IMAGE = "/news-social-card.png";

/* ------------------------------------------------------------------ */
/* Index eligibility thresholds                                        */
/* ------------------------------------------------------------------ */

/**
 * Minimum published inventory before a programmatic News landing page earns a
 * place in the index. Tuned deliberately low for sections (canonical, editor
 * curated) and higher for topics/locations, which are cheap to create and are
 * the usual source of thin-page bloat.
 */
export const MIN_SECTION_ARTICLES = 3;
export const MIN_TOPIC_ARTICLES = 5;
export const MIN_PLACE_ARTICLES = 5;

/** Query params that must never mint a separate indexable News URL. */
export const NEWS_NON_CANONICAL_PARAMS = [
  "q", "topic", "category", "city", "state", "scope", "since", "sort",
  "page", "offset", "utm_source", "utm_medium", "utm_campaign", "utm_term",
  "utm_content", "gclid", "fbclid", "ref",
];

export const newsHasFilterParams = (sp: URLSearchParams): boolean =>
  NEWS_NON_CANONICAL_PARAMS.some((k) => {
    const v = sp.get(k);
    return v != null && v !== "" && v !== "all";
  });

export const newsSectionIndexable = (o: { known: boolean; articleCount: number }) =>
  o.known && o.articleCount >= MIN_SECTION_ARTICLES;

export const newsTopicIndexable = (o: { known: boolean; articleCount: number; filtered: boolean }) =>
  o.known && !o.filtered && o.articleCount >= MIN_TOPIC_ARTICLES;

export const newsPlaceIndexable = (o: { known: boolean; articleCount: number; filtered: boolean }) =>
  o.known && !o.filtered && o.articleCount >= MIN_PLACE_ARTICLES;

/** Arbitrary keyword search never becomes an indexable surface. */
export const newsSearchIndexable = () => false;

/* ------------------------------------------------------------------ */
/* Deterministic metadata fallbacks                                    */
/* ------------------------------------------------------------------ */

const stripBrand = (s: string) =>
  s.replace(/\s*[|—-]\s*desi\s*herald(\s*news)?\s*$/i, "").trim();

/** article SEO title → headline, always exactly one brand suffix. */
export const newsTitle = (a: { seo_title?: string | null; title: string }) => {
  const base = stripBrand((a.seo_title || a.title || "").trim()) || NEWS_BRAND;
  return `${base} — ${NEWS_TITLE_SUFFIX}`;
};

const clamp = (s: string, max = 158) =>
  s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;

/** SEO description → excerpt → deck → safe body-derived summary. */
export const newsDescription = (a: {
  seo_description?: string | null;
  excerpt?: string | null;
  subheadline?: string | null;
  body?: string | null;
}): string | undefined => {
  const explicit = (a.seo_description || a.excerpt || a.subheadline || "").trim();
  if (explicit) return clamp(explicit);
  const body = (a.body || "")
    .replace(/!?\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/[#>*_`~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return body ? clamp(body) : undefined;
};

export const newsImage = (cover?: string | null) => cover || NEWS_FALLBACK_IMAGE;

export const newsAbsolute = (path: string) =>
  `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;

/* ------------------------------------------------------------------ */
/* Shared structured data                                              */
/* ------------------------------------------------------------------ */

/** One canonical publisher identity reused by every News schema block. */
export const NEWS_PUBLISHER = {
  "@type": "NewsMediaOrganization",
  name: NEWS_BRAND,
  url: SITE_ORIGIN,
  logo: {
    "@type": "ImageObject",
    url: newsAbsolute("/favicon.ico"),
  },
} as const;

export type Crumb = { name: string; path: string };

export const newsBreadcrumbs = (crumbs: Crumb[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((c, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: c.name,
    item: newsAbsolute(c.path),
  })),
});
