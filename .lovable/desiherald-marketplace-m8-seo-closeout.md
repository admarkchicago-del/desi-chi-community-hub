# Desi Herald Marketplace — M8 Closeout
## SEO, Organic Discovery & Marketplace Acquisition

Status: **Implemented and verified in the live preview.**

---

## 1. Objective

Make genuinely valuable, publicly eligible Marketplace inventory discoverable in
search — with clean URLs, canonical taxonomy pages, gated geographic landing
pages, structured data and lifecycle-aware indexation — without minting thin
pages, duplicate URLs or leaking private seller data.

---

## 2. Single SEO authority — `src/lib/seo/marketplaceSeo.ts`

Every Marketplace URL, index decision and schema object comes from this module.
Page components no longer invent rules, and `scripts/generate-sitemap.ts`
mirrors the same policy, so the sitemap can never advertise a page the app
marks `noindex`.

Owns: slugification, `listingPath` / `categoryPath` / `geoPath`, non-indexable
param list, per-surface eligibility predicates, meta title/description
builders, and the JSON-LD builders.

---

## 3. URL architecture

| Surface | Canonical URL |
| --- | --- |
| Hub | `/marketplace` |
| Category | `/marketplace/c/:category` |
| Subcategory | `/marketplace/c/:category/:subcategory` |
| Category × City | `/marketplace/c/:category/in/:city` |
| Listing | `/marketplace/listing/:id/:slug` |

**Stable-ID + slug.** The UUID is the immutable routing key; the slug is
human-readable context. A seller retitling a listing therefore cannot destroy
an indexed URL: the old URL (and the bare `/listing/:id` form) still resolves
and is client-side rewritten to the current canonical, which always
self-references.

Geographic pages are minted only from the canonical `cities` table
(`is_active`), so `chicago-il` exists and typo/variant geographies simply
404 — no unbounded geo URL space.

---

## 4. Indexation policy

| Surface | Rule |
| --- | --- |
| Hub | Indexable only in its clean state; any filter/search param → `noindex,follow`, canonical `/marketplace` |
| Category | Known category, unfiltered, ≥ 1 eligible listing |
| Subcategory | ≥ 3 eligible listings |
| Category × City | ≥ 5 eligible listings |
| Listing | `active`, not expired, title ≥ 8 chars, description ≥ 40 chars |

Filtered states stay `follow` so equity still reaches listings. Expired, sold,
draft, pending and rejected listings are never indexable — expiry is derived
from `expires_at`, not status alone, matching M6.

Unknown category, mismatched parent/child taxonomy or unknown city return a
hard not-found instead of a soft empty page.

---

## 5. Structured data

| Route | Schema |
| --- | --- |
| `/marketplace` | `WebSite` + `SearchAction` |
| Category / subcategory / geo | `BreadcrumbList` + `ItemList` (indexable pages only) |
| Listing | `BreadcrumbList` + `Product` (goods) or `Service` (service/rental/job) |

`Offer` is emitted only for live, priced listings. A Directory business may
appear as `brand`/`provider`; individual sellers stay anonymous — no person
entity, no phone, email or WhatsApp in markup. No ratings, availability or
credentials are fabricated. Visible breadcrumbs mirror the JSON-LD trail.

---

## 6. Sitemap & robots

`scripts/generate-sitemap.ts` now emits Marketplace URLs alongside Directory
ones, applying the identical thresholds. Current output: **55 URLs**, including
34 eligible listings and 8 category pages; no geo page currently clears the
5-listing bar, which is the intended behaviour.

`public/robots.txt` disallows `/marketplace/new`, `/marketplace/saved` and
`/marketplace/dashboard` for all agents, on top of the existing dashboard,
admin, auth and filter-parameter rules.

---

## 7. Admin SEO visibility

New **SEO** tab in `/admin/marketplace`: index-eligible vs. withheld listing
counts, the specific reason each active listing is withheld (short title,
thin description, expired), markets approaching geo eligibility, and the live
published taxonomy pages. Operators can see what organic reach is being lost
and why.

---

## 8. Verification (live preview, Playwright)

| URL | Robots | Canonical | Schema |
| --- | --- | --- | --- |
| `/marketplace` | index | `/marketplace` | WebSite |
| `/marketplace?q=sofa` | **noindex,follow** | `/marketplace` | WebSite |
| `/marketplace/c/electronics` | index | self | BreadcrumbList + ItemList |
| `/marketplace/c/electronics/in/chicago-il` | **noindex,follow** (1 of 5) | self | BreadcrumbList |
| `/marketplace/c/not-a-category` | not found | — | — |
| `/marketplace/listing/{id}` | index, rewritten to `/…/iphone-11-pro` | self | BreadcrumbList + Product |

Typecheck: clean. Sitemap generation: 55 entries.

---

## 9. Follow-ups

- Head tags are client-rendered. Googlebot executes JS and sees them; non-JS
  social crawlers only see `index.html`. Accurate per-listing social previews
  require SSR.
- Description quality is now the binding constraint: listings withheld for
  thin descriptions are visible in the admin SEO tab.
- Raise `MIN_SUBCATEGORY_LISTINGS` / `MIN_GEO_LISTINGS` as supply grows, and
  revisit once any market clears the geo bar.

**M9 has not been started.**
