# Desi Herald Marketplace — M3 Closeout (Taxonomy, Search & Location)

## Canonical taxonomy
- `marketplace_categories` is the single source of truth (parents = categories, children = subcategories); `classified_categories` is unused legacy.
- 9 categories / 39 subcategories seeded; all 22 existing listings backfilled with `category_id` + `subcategory_id`.
- Listings now carry `category_id`, `subcategory_id`, `zip`, `location_mode` (`fixed` | `service_area` | `remote`).
- `classifieds_guard_taxonomy` rejects inactive/mismatched taxonomy and enforces location rules; taxonomy changes on live listings are material edits → back to `pending`.

## Search
- One backend pathway: `marketplace_search` RPC (weighted FTS + trigram, taxonomy slugs, city/state/zip/neighborhood, price, condition, seller type, remote-only, sort, pagination, `total_count`).
- Only `status='active'` listings in active categories are returned; contact fields and moderation notes never leave the server.
- `marketplace_category_counts` powers facet counts.

## Frontend
- `src/lib/marketplace/search.ts` — typed contract + shareable URL grammar (`q, category, subcategory, city, state, zip, neighborhood, type, condition, seller, remote, free, min, max, sort, page`).
- `src/hooks/useMarketplaceSearch.ts`, `src/hooks/useMarketplaceTaxonomy.ts`.
- `src/components/marketplace/MarketplaceBrowse.tsx` — What + Where + Filters, skeletons, error/empty recovery states, pagination. Zero client-side filtering.
- `/marketplace/c/:category[/:subcategory]` category pages (`src/pages/MarketplaceCategory.tsx`).
- `Classifieds.tsx` hero + category tiles now driven by live taxonomy; `BrowseNearYou` retired from the page.
- Location reuses the shared Directory primitives: `directory_location_suggest` autocomplete and the canonical Active Location (`useUserLocation`) seed.
- `ListingForm` posts canonical category/subcategory IDs, ZIP and location mode.

## Verification
| Case | Result |
|---|---|
| Browse all | PASS (22 listings) |
| Keyword `iphone` | PASS (2) |
| Category page `/marketplace/c/vehicles` | PASS (3) |
| No-result location | PASS (recovery actions shown) |
| Typecheck | PASS |

## Limitations
- ZIP filtering depends on listing-entered ZIPs (sparse today).
- No radius/coordinate search for Marketplace yet (Directory-only).
