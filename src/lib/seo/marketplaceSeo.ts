/**
 * Desi Herald Marketplace — M8 SEO authority.
 *
 * One module owns Marketplace URL construction, index eligibility and
 * structured data so page components never invent their own rules and the
 * sitemap generator can mirror the same policy.
 *
 * Non-negotiables:
 *  - Index eligibility never drifts from the M3/M6 public search eligibility
 *    (active + not expired + active taxonomy).
 *  - Only public-safe listing fields ever reach metadata or JSON-LD.
 */

import { SITE_ORIGIN, absoluteUrl } from "./indexRules";

export { SITE_ORIGIN, absoluteUrl };

/* ------------------------------------------------------------------ slugs */

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);

/**
 * Listing URLs are `stable id + human slug`.
 *
 * The UUID is the immutable routing key, so a seller retitling a listing can
 * never destroy an indexed URL — the old URL still resolves and 301-style
 * canonicalises (client redirect) to the current slug form. The bare
 * `/marketplace/listing/{id}` form remains supported for backwards
 * compatibility and canonicalises to the slug form.
 */
export const listingPath = (id: string, title?: string | null) => {
  const s = title ? slugify(title) : "";
  return s ? `/marketplace/listing/${id}/${s}` : `/marketplace/listing/${id}`;
};

export const categoryPath = (categorySlug: string, subcategorySlug?: string | null) =>
  subcategorySlug ? `/marketplace/c/${categorySlug}/${subcategorySlug}` : `/marketplace/c/${categorySlug}`;

export const geoPath = (categorySlug: string, citySlug: string) =>
  `/marketplace/c/${categorySlug}/in/${citySlug}`;

/* ------------------------------------------------- indexation thresholds */

/** A category hub is a durable browse surface; one listing is enough noise-free value. */
export const MIN_CATEGORY_LISTINGS = 1;
/** Subcategories are narrower — require real inventory before indexing. */
export const MIN_SUBCATEGORY_LISTINGS = 3;
/** Category x City pages are programmatic: gate hard to prevent thin-page explosion. */
export const MIN_GEO_LISTINGS = 5;

/** Query params that must never mint a separate indexable Marketplace URL. */
export const MARKETPLACE_NON_INDEXABLE_PARAMS = [
  "q", "sort", "page", "type", "condition", "seller", "remote", "free", "featured",
  "min", "max", "minPrice", "maxPrice", "city", "state", "zip", "neighborhood",
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
  "gclid", "fbclid", "ref",
];

export const hasMarketplaceFilterParams = (sp: URLSearchParams) =>
  MARKETPLACE_NON_INDEXABLE_PARAMS.some((k) => {
    const v = sp.get(k);
    return v != null && v !== "" && v !== "all";
  });

export const marketplaceRootIndexable = (sp: URLSearchParams) => !hasMarketplaceFilterParams(sp);

export const categoryIndexable = (o: { known: boolean; filtered: boolean; listingCount: number }) =>
  o.known && !o.filtered && o.listingCount >= MIN_CATEGORY_LISTINGS;

export const subcategoryIndexable = (o: { known: boolean; filtered: boolean; listingCount: number }) =>
  o.known && !o.filtered && o.listingCount >= MIN_SUBCATEGORY_LISTINGS;

export const geoIndexable = (o: { known: boolean; filtered: boolean; listingCount: number }) =>
  o.known && !o.filtered && o.listingCount >= MIN_GEO_LISTINGS;

/**
 * Listing index eligibility. Mirrors the public RLS/search contract:
 * only `active` (and `sold`, which stays publicly readable but is not fresh
 * inventory) reach the page at all — of those, only live active listings are
 * index-worthy.
 */
export const listingIndexable = (o: {
  status?: string | null;
  expiresAt?: string | null;
  title?: string | null;
  description?: string | null;
}) => {
  const expired = o.status === "expired" || (!!o.expiresAt && new Date(o.expiresAt).getTime() <= Date.now());
  if (expired) return false;
  if (o.status !== "active") return false;
  // M2 completeness floor — a title-only listing is an SEO liability, not an asset.
  return !!o.title && o.title.trim().length >= 8 && !!o.description && o.description.trim().length >= 40;
};

/* ------------------------------------------------------------- metadata */

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Concise, non-truncating meta description derived from listing content. */
export const listingDescription = (o: {
  description?: string | null;
  title: string;
  categoryName?: string | null;
  city?: string | null;
  state?: string | null;
}) => {
  const place = [o.city, o.state].filter(Boolean).join(", ");
  const base = clean(o.description || "");
  const context = [o.categoryName, place].filter(Boolean).join(" · ");
  const head = base
    ? base.length <= 155
      ? base
      : `${base.slice(0, 152).replace(/[\s,;.]+\S*$/, "")}…`
    : `${o.title}${context ? ` — ${context}` : ""} on Desi Herald Marketplace.`;
  return head;
};

export const listingTitle = (o: { title: string; city?: string | null; state?: string | null }) => {
  const place = [o.city, o.state].filter(Boolean).join(", ");
  const suffix = place ? ` in ${place}` : "";
  return clean(`${o.title}${suffix} | Desi Herald Marketplace`).slice(0, 70);
};

/* --------------------------------------------------------- structured data */

export type BreadcrumbCrumb = { name: string; path: string };

export const breadcrumbJsonLd = (crumbs: BreadcrumbCrumb[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((c, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: c.name,
    item: absoluteUrl(c.path),
  })),
});

/**
 * Listing schema. Service-style listings get `Service`, goods get `Product`.
 * Every field is emitted only when it genuinely exists — no fabricated
 * ratings, availability, brand or seller organisation.
 */
export const listingJsonLd = (o: {
  id: string;
  title: string;
  description?: string | null;
  listingType?: string | null;
  priceCents?: number | null;
  currency?: string | null;
  images?: string[];
  city?: string | null;
  state?: string | null;
  categoryName?: string | null;
  status?: string | null;
  business?: { name: string; slug: string } | null;
  canonicalPath: string;
}) => {
  const isService = ["service", "job", "rental"].includes(o.listingType || "");
  const node: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": isService ? "Service" : "Product",
    name: o.title,
    url: absoluteUrl(o.canonicalPath),
  };
  if (o.description) node.description = clean(o.description).slice(0, 900);
  if (o.images?.length) node.image = o.images.slice(0, 5);
  if (o.categoryName) node[isService ? "serviceType" : "category"] = o.categoryName;

  // Only a canonical Directory business may act as an identified provider/seller.
  if (o.business) {
    const org = {
      "@type": "Organization",
      name: o.business.name,
      url: absoluteUrl(`/directory/${o.business.slug}`),
    };
    if (isService) node.provider = org;
    else node.brand = org;
  }
  // Individual sellers stay anonymous — no person entity, no contact details.

  if (o.priceCents != null && o.status === "active") {
    node.offers = {
      "@type": "Offer",
      price: (o.priceCents / 100).toFixed(2),
      priceCurrency: o.currency || "USD",
      availability: "https://schema.org/InStock",
      url: absoluteUrl(o.canonicalPath),
      ...(o.city ? { areaServed: [o.city, o.state].filter(Boolean).join(", ") } : {}),
    };
  }
  return node;
};

export const itemListJsonLd = (o: {
  name: string;
  canonicalPath: string;
  items: { id: string; title: string }[];
}) => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: o.name,
  url: absoluteUrl(o.canonicalPath),
  numberOfItems: o.items.length,
  itemListElement: o.items.slice(0, 20).map((it, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: it.title,
    url: absoluteUrl(listingPath(it.id, it.title)),
  })),
});
