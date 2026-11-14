# Desi Herald Marketplace — Search Intent & Search Bar UX Update (Closeout)

Date: 2026-08-10 · Launch state: **internal_testing (unchanged)**

## Before

`/marketplace` rendered **two independent full search experiences** in one viewport:

1. **Hero search** (`Classifieds.tsx` → `Hero`) with its own local React state
   (`kw`, `cat`, `city`) that only pushed a URL on submit.
2. **Browse search** (`MarketplaceBrowse.tsx`) with its own URL-derived state,
   its own `LocationField`, its own category select and its own Filters sheet.

Result: duplicated controls, competing/drifting state, and a landing page that
showed a large hero form followed immediately by a near-identical form.

Copy problems: hero claimed listings were "verified by neighbors" (no such
product process), positioned Marketplace as a jobs engine ("homes and cars to
services, jobs, weddings"), and used "Post an Ad" for listing creation — which
collides with Desi Herald's paid advertising/Featured products.

## Final Search Intent

| Dimension | Control | Source of truth |
|---|---|---|
| **WHAT** | `Search items & services` keyword input | `q` in URL → `marketplace_search._q` |
| **CATEGORY** | `All Categories` select | canonical `marketplace_categories` (active only) via `useMarketplaceTaxonomy` |
| **WHERE** | Location field (city / ZIP / neighborhood, optional) | shared `directory_location_suggest` primitives + `useUserLocation` |
| **FILTERS** | Filters sheet | subcategory, listing type, condition, seller type, price min/max, free-only, remote-only |

Radius/distance is **not** in the primary search. Location remains optional and
falls back to "all locations"; no automatic geolocation prompt was added.

## Shared Search State

New: `src/hooks/useMarketplaceSearchState.ts` — the single canonical state.

- URL is the source of truth (`paramsFromSearch` / `searchToParams`, unchanged M3 contract).
- Shared Active Location seeds WHERE only when the URL carries none.
- Exposes `params`, `update()`, `clearAll()`, `locationLabel`, `filterCount`, `hasSearchIntent`.
- Honours SEO locks (`lockedCategory`, `lockedSubcategory`, `lockedCity`, `lockedState`) for M8 routes.

Backend relationship is untouched:

```
intent → useMarketplaceSearchState (URL) → useMarketplaceSearch → searchMarketplace() → marketplace_search RPC
```

No client-side dataset filtering, no second search engine, no new RPC.

## Hero Mode

`src/components/marketplace/MarketplaceSearchBar.tsx` with `mode="hero"`:

`Search items & services | All Categories | <shared location> | Search`

- Desktop: 12-col grid (4/3/3/2).
- Mobile: fields stack full width, no horizontal overflow (verified 390px).
- Submitting writes canonical URL state and smooth-scrolls to `#browse`.
- Hero performs **no** query of its own.

## Results Mode

Same component, `mode="results"`, rendered by `MarketplaceBrowse`:

`Search items & services | Location | All Categories | Filters (n) | Search`

- On the landing page `searchBar="auto"` — the compact toolbar appears only
  once the buyer has search intent, so the duplicate bar is gone by default.
- On category/subcategory/geo routes `searchBar="always"`.
- Mobile: 2-column grid (keyword full width, location + category side by side,
  Filters + Search on their own row).
- Sort select stays beside the results heading.

Results heading is now live context: `Browse Marketplace`, `Furniture near
Naperville, IL`, `Results for "sofa"`, plus `N listings · <location|all locations>`.

## Location Synchronization

Marketplace inherits the one shared Desi Herald Active Location
(`useUserLocation`) exactly as Directory does. If the header has a location, the
hero WHERE field shows it; if not, the field reads `Choose location` and search
runs across all locations. Users can change or clear it, and an explicit URL
location always wins over the shared default.

## Marketplace Boundaries

- **vs Directory** — Marketplace keyword search calls `marketplace_search` only;
  no Directory business rows are mixed in.
- **vs Jobs** — hero copy no longer positions Marketplace as a jobs engine; the
  `jobs` Marketplace category remains a listing taxonomy node only, and the Jobs
  module is untouched.

## Copy Changes

| Before | After |
|---|---|
| "Post an Ad" / "Post an Ad Now" / "Post Your Ad in Minutes" | "Post a Listing" / "Post a Listing Now" / "Post Your Listing in Minutes" |
| "…trusted local South Asian community listings" | "Buy, sell, and discover within your local South Asian community." |
| "…jobs, weddings and free finds — verified by neighbors…" | "Find items, services and local opportunities from sellers across Chicago and the Midwest." |
| meta: "…from verified local sellers near you." | "…from local sellers near you." |

"Advertise", "Promote" and "Featured" remain reserved for paid commercial products.

## Analytics (M7) — persisted verification

Controlled single-search run (window 04:51:38Z → 04:51:48Z), query `zzqqxx99`:

```
event_type          search_query  result_count  zero_result  surface
marketplace_search  zzqqxx99      0             true         search_results
```

**Exactly one row** — one executed search, one event, zero-result correctly
flagged, stamped `launch_state = internal_testing`. Keyword search `sofa`
likewise produced a single `marketplace_search` row. Analytics remain fired from
the data layer (`useMarketplaceSearch`), never from hero/results components, so
hero submit + results mount + URL update cannot double-fire.

## Regression

| Area | Result |
|---|---|
| Keyword / category / location / combined / no-location search | PASS |
| URL persistence, refresh, browser Back (`?q=sofa` → `/marketplace`) | PASS |
| Pagination + sorting | PASS (unchanged handlers) |
| Empty state recovery (search everywhere / clear filters / clear keyword) | PASS |
| Loading skeletons + stale-result dimming, error state separated from zero-results | PASS |
| Launch gate (`Marketplace is opening soon` notice still rendered) | PASS |
| Featured / M9 promoted placement (canonical RPC untouched) | PASS |
| SEO routes `/marketplace/c/furniture` — canonical `https://desiherald.lovable.app/marketplace/c/furniture`, locked category, subcategory chips | PASS |
| Mobile 390px / tablet 1024px — no horizontal overflow | PASS |
| Typecheck (`tsgo`) | PASS |
| Production build (`vite build`) | PASS |
| Console | only pre-existing React `forwardRef` warnings |

## Dead / duplicated code classification

| Item | Status |
|---|---|
| `useMarketplaceSearchState` | CANONICAL |
| `MarketplaceSearchBar` (hero + results modes) | CANONICAL |
| `MarketplaceFiltersSheet`, `LocationField` (exported from search bar) | CANONICAL |
| `MarketplaceBrowse` inline search form, inline `LocationField`, inline filters sheet | REMOVED |
| `Classifieds.tsx` `Hero` local `kw` / `cat` / `city` state + inline form | REMOVED |
| `lib/marketplace/search.ts`, `useMarketplaceSearch`, `marketplace_search` RPC | CANONICAL — untouched |

No second search implementation remains behind any route.

## Launch state

Unchanged: `internal_testing`. No migration was run; paid Featured and live
billing remain OFF.
