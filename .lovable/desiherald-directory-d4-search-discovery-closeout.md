# Desi Herald — Business Directory
## Phase D4 Closeout: Search, Discovery & Public Directory UX

Status: **Complete and verified in the live preview.**

---

## 1. Search engine (database)

| Object | Purpose |
| --- | --- |
| `pg_trgm`, `unaccent` | Fuzzy matching + accent-insensitive search |
| `businesses.search_vector` (tsvector + GIN) | Weighted FTS: **A** name, **B** category/subcategory/tags, **C** city/neighborhood/state, **D** description |
| `businesses_search_vector_refresh()` trigger | Keeps the vector current on insert/update (a generated column was not possible — `array_to_string` is not immutable) |
| `search_businesses(...)` RPC | Keyword + category + subcategory + state/city/neighborhood + verified-only + open-now + min rating + price range + radius, with relevance score, distance, `total_count`, and pagination |
| `directory_category_counts()` RPC | Live category facet counts |
| `directory_city_counts(state, limit)` RPC | Live city facet counts |
| `directory_suggest(term)` RPC | Type-ahead across businesses, categories and cities |

Ranking order: relevance (`ts_rank_cd`) → featured/plan tier → verified → rating → review count. Distance sorting kicks in when a user location is supplied.

### Privacy
The `anon` role has no column access to `businesses.phone` / `email`. `search_businesses` therefore returns **`has_phone` / `has_email` booleans** instead of raw contact values; the real values are only fetched on the detail page for authenticated sessions.

### Open now
`businesses` has no timezone column, so open-now evaluation joins `cities` for the local timezone and falls back to `America/New_York`.

---

## 2. Frontend architecture

| File | Role |
| --- | --- |
| `src/lib/directory/searchQuery.ts` | Canonical search grammar: URL (de)serialization, slugify, human-readable query summary |
| `src/hooks/useDirectorySearch.ts` | `useDirectorySearch` (infinite scroll), `useDirectoryCategoryCounts`, `useDirectoryCityCounts`, `useDirectorySuggest` |
| `src/components/directory/DirectoryExplorer.tsx` | Unified search UI: debounced input, suggestions, sort, filter sheet (rating, price, distance, verified, open now), grid/map toggle, load-more, empty/error states |
| `src/components/directory/BusinessResultCard.tsx` | Result card: verification badge, open-now pill, distance, rating, price range |
| `src/components/directory/BusinessListings.tsx` | URL-synced wrapper around the explorer |
| `src/pages/DirectoryCategory.tsx` | `/directory/category/:slug` SEO landing page + interlinked city chips |
| `src/pages/DirectoryCity.tsx` | `/directory/city/:slug` SEO landing page + interlinked category chips |
| `src/pages/Directory.tsx` | Hub page — categories and locations now render **live counts** and link into the landing pages |
| `src/lib/seo/useDocumentMeta.ts` | Title, meta description, canonical, robots and JSON-LD manager |

---

## 3. SEO

- `/directory` — WebSite + SearchAction JSON-LD, keyword-led title/description, canonical.
- `/directory/category/:slug` and `/directory/city/:slug` — unique title/description, canonical, breadcrumbs, and reciprocal internal links (category ↔ city) to build a crawlable discovery mesh.
- `/directory/:slug` — `LocalBusiness` JSON-LD with address, price range and `aggregateRating` (only when reviews exist); unknown slugs are `noindex`.
- Single H1 per page, semantic sections, descriptive image alt text, lazy-loaded imagery.

---

## 4. Verification (live preview, Playwright)

| Check | Result |
| --- | --- |
| `/directory` renders with live category and city counts | ✅ |
| `/directory?q=biryani` | ✅ 2 relevance-ranked listings, featured listing first |
| `/directory/category/restaurants` | ✅ Landing page + city interlinks + correct title |
| `/directory/city/chicago` | ✅ 3 listings, category facets (Restaurants 2, Beauty & Salons 1) |
| Contact-field privacy for anonymous visitors | ✅ Only `has_phone`/`has_email` returned |
| Typecheck | ✅ Clean |

Only pre-existing React `forwardRef` warnings remain in the console; no D4 errors.

---

## 5. Known follow-ups (not in D4 scope)

- Latitude/longitude are missing for most seeded listings, so radius and distance sorting only apply to geocoded records — the `geocode-businesses` function should be run across the backlog.
- Map view uses the existing `BusinessMap` and will fill in as geocoding coverage grows.
- Saved searches / search alerts were deliberately deferred.

**D5 has not been started.**
