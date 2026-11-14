# Desi Herald — Business Directory
## Phase D5 Closeout: SEO Indexation, Architecture Validation & Growth Readiness

Status: **Complete and verified in the live preview.**

---

## 1. Audit outcome (D4 carry-over)

D4 already shipped per-page titles, descriptions, canonicals and JSON-LD for
the directory hub, category pages, city pages and business profiles. The gaps
D5 found and closed:

| Gap | Fix |
| --- | --- |
| No index-eligibility policy — any resolving route was indexable | `src/lib/seo/indexRules.ts` |
| Filtered/search URLs were indexable duplicates | `noindex,follow` + self-clean canonical |
| Thin category/city pages (0–1 listings) indexable | Minimum inventory thresholds |
| Canonical/og:url built from `window.location.origin` (preview host leaked) | Absolute `SITE_ORIGIN` helper |
| No Open Graph image / Twitter card / robots control | Extended `useDocumentMeta` |
| No sitemap; robots.txt allowed private surfaces | Generator + hardened robots.txt |
| Business JSON-LD missing geo, hours, telephone, breadcrumbs | Extended `LocalBusiness` + `BreadcrumbList` |

---

## 2. Index-eligibility model (`src/lib/seo/indexRules.ts`)

Single source of truth. A route resolving is not the same as a page deserving
indexation.

- `SITE_ORIGIN = https://desiherald.lovable.app`, `absoluteUrl(path)`
- `NON_INDEXABLE_PARAMS` — q, sort, verified, featured, open, rating, price,
  lat/lng/radius, neighborhood, page, utm_*, gclid, fbclid, ref
- `MIN_CATEGORY_LISTINGS = 2`, `MIN_CITY_LISTINGS = 2`,
  `MIN_CATEGORY_CITY_LISTINGS = 5` (permutation pages deliberately not built)
- `directoryHubIndexable`, `categoryPageIndexable`, `cityPageIndexable`,
  `businessProfileIndexable`

Filtered states stay crawlable (`follow`) so link equity still flows to
listings, but they never enter the index and always canonicalise to the clean
URL.

---

## 3. Head manager (`src/lib/seo/useDocumentMeta.ts`)

Now emits: title, description, canonical (absolute, self-referencing),
`robots`, `og:title/description/url/type/image`, `twitter:card/title/
description/image`, and JSON-LD (single object or array), with cleanup on
unmount.

---

## 4. Structured data

| Route | Schema |
| --- | --- |
| `/directory` | `WebSite` + `SearchAction` |
| `/directory/category/:slug` | `CollectionPage` + `BreadcrumbList` |
| `/directory/city/:slug` | `CollectionPage` + `BreadcrumbList` |
| `/directory/:slug` | `LocalBusiness` (address, geo, telephone, openingHours, priceRange, sameAs, conditional `aggregateRating`) + `BreadcrumbList` |

`openingHours` is derived from the listing's real hours map; empty/closed days
are omitted rather than faked.

---

## 5. Sitemap (`scripts/generate-sitemap.ts`)

Runs on `predev` and `prebuild`, writes `public/sitemap.xml`.

- Static public hubs: `/`, `/directory`, `/events`, `/deals`, `/jobs`,
  `/classifieds`, `/news`, `/videos`
- Every business with status `approved` or `published`
- Category and city pages only above the inventory thresholds
- Never emits dashboard, admin, auth, claim, owner-portal or filtered URLs
- No `<lastmod>` — the dataset has no trustworthy page-specific change
  timestamp, and a build-time date would be misleading

Current output: **25 URLs** (11 listings, 3 categories, 3 cities, 8 hubs).

---

## 6. robots.txt

Per-crawler blocks retained. Added `Disallow` for `/dashboard`, `/admin`,
`/auth` on all agents, filter-parameter patterns for Googlebot/Bingbot, and the
`Sitemap:` directive.

---

## 7. Verification (live preview, Playwright)

| URL | Robots | Canonical | Result |
| --- | --- | --- | --- |
| `/directory` | index | `/directory` | ✅ WebSite + SearchAction |
| `/directory?q=biryani` | **noindex,follow** | `/directory` | ✅ filter state suppressed |
| `/directory/category/restaurants` | index | self | ✅ CollectionPage + breadcrumbs |
| `/directory/city/chicago` | index | self | ✅ CollectionPage + breadcrumbs |
| `/directory/city/nowhere-town` | **noindex,follow** | self | ✅ thin/unknown suppressed |
| `/directory/hyderabad-house` | index | self | ✅ LocalBusiness + breadcrumbs |

Typecheck: ✅ clean. Sitemap generation: ✅ 25 entries.

---

## 8. Growth readiness / follow-ups

- **Client-side head only.** Googlebot executes JS and sees these tags;
  non-JS social crawlers (LinkedIn, Slack, Facebook) only see `index.html`.
  Accurate per-page social previews require SSR.
- Raise `MIN_CATEGORY_LISTINGS` / `MIN_CITY_LISTINGS` as inventory grows, and
  enable category+city permutation pages once they clear 5 listings.
- 10 of 11 listings have descriptions under 50 characters — content depth is
  now the binding constraint on ranking, not technical SEO.
- Geocoding backlog still limits `geo` coverage in `LocalBusiness` markup.

**D6 has not been started.**
