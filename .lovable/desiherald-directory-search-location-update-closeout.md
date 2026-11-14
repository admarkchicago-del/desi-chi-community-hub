# Desi Herald Directory — Search Bar + Smart Location Update (Closeout)

## 1. Previous architecture
- Directory hero used `GeoSearchBar` with four primary inputs: **What + State + City + Neighborhood** (cascading selects) plus Search.
- Header used `LocationPicker` (featured-city grid) writing to `useUserLocation`.
- Two location surfaces existed conceptually; the hero selects were local component state and did **not** feed the shared location context.

## 2. New hero architecture
- `src/components/directory/DirectorySearchBar.tsx` — **What + Where + Search** (3 controls, responsive grid; stacked on mobile).
- `src/components/directory/WhereField.tsx` — unified location combobox (city / ZIP / neighborhood) writing to the canonical Active Location.
- `GeoSearchBar` is no longer used by the Directory hero (file retained, unreferenced).
- Popular chips preserved; each executes a real What search through the same path (`apply()` → `BusinessListings` → D4 RPC) and emits `popular_search_clicked`.

## 3. What search
Unchanged D4 stack: `search_businesses` weighted PostgreSQL FTS + trigram fuzzy + facets. No client-side string filtering, no relevance changes. Suggestion layer reuses `SearchAutocomplete` (`scope="directory"`).

## 4. Where resolution
New security-definer, read-only RPC `directory_location_suggest(_q, _limit)`:
- **City** — `public.cities` (name/metro match, prefix-first, population-ranked)
- **ZIP** — distinct `businesses.zip` on public statuses, joined with city/state
- **Neighborhood** — `public.neighborhoods` joined to its city
- Ambiguous names always render state context (`Springfield, IL` vs `Springfield, MO`); limit clamped to 10; requires ≥2 chars; 250 ms debounce + React Query cache.
- No match → "No matching location found." Raw text is never assigned to an invalid geography.

## 5. Current location
- `📍 Use my current location` inside the Where dropdown only. **No geolocation request on page load.**
- On success, `directory_nearest_city(lat,lng)` resolves display context (`Near Naperville, IL`); coordinates are held in memory for Near Me.
- Denied / timeout / unsupported → non-blocking notice "Location access wasn't available. Search by city or ZIP instead." and focus returns to the Where field.

## 6. Shared Active Location
`useUserLocation` is the single canonical store: `state, city, citySlug, zip, neighborhood, latitude, longitude, label, source ("user" | "device" | "approx" | "none")`, plus max-5 recent locations. Explicit user selection always wins; device coords are only set on explicit request.

## 7. Header ↔ hero synchronization
Both `LocationPicker` (header) and `WhereField` (hero) read/write the same context — one value, cross-tab synced. `LocationPicker`'s "Use my location" now resolves to the same nearest-city model instead of a bare "Near me".

## 8. Near Me
Uses real coordinates through the existing D4 RPC distance path (`_lat/_lng/_radius_mi`, `sort=distance`). No second client-side distance engine. Radius controls live on the results page only (5/10/25/50/100 mi).

## 9. URL state
Unchanged D4/D5 grammar (`q, category, state, city, neighborhood, verified, featured, open, rating, price, sort, lat, lng, radius`). Hero submit resolves Where into `state`/`city`/`neighborhood` (+ optional `lat/lng`). No new indexable URL shapes.

## 10. Mobile / tablet
Single-column stack: What → Where → full-width Search; popular chips wrap. Responsive `md:` grid on wider viewports. Verified at 390 px and 1280 px.

## 11. Analytics (D6, same table/ingestion)
Enum `directory_event_type` extended with: `location_selected`, `current_location_requested`, `current_location_success`, `current_location_denied`, `location_autocomplete_selected`, `popular_search_clicked`, `radius_filter_applied`. Existing `search_performed` / impression / profile-view logic untouched.

## 12. Privacy
Precise coordinates are **never** persisted to localStorage (stripped on write) and never surfaced to owners. Location analytics carry city/state/radius context only.

## 13. SEO
No changes to `indexRules.ts`, canonical handling, noindex-on-faceted-search, sitemap or JSON-LD. Arbitrary What/Where searches remain non-indexable; city/category pages remain the SEO surfaces.

## 14. Commercial
Featured placement, capacity and D7/D9 promotional separation untouched; no plan/subscription signal entered organic relevance.

## 15. Test matrix
| Case | Result |
|---|---|
| What only ("biryani") | PASS |
| Location only (Naperville, IL) | PASS |
| What + Location (dentist + Naperville, IL) | PASS |
| ZIP prefix suggestions | PASS (sourced from published business ZIPs) |
| Neighborhood suggestion | PASS |
| Current location (granted) | PASS (nearest-city resolution) |
| Current location denied | PASS (non-blocking notice, focus returns) |
| No location search | PASS (nationwide results) |
| Header → hero sync | PASS |
| Hero → header sync | PASS |
| Mobile layout | PASS |
| Typecheck / build | PASS |

Browser verification: `/directory` → typing `nap` returned `Naperville, IL (CITY)` first; selecting it + "biryani" produced `?q=biryani&state=IL&city=Naperville`.

## 16. Remaining limitations
- ZIP suggestions derive from published business ZIPs (no standalone ZIP gazetteer), so ZIPs with no listings won't autocomplete.
- Neighborhood suggestions depend on seeded `neighborhoods` rows.
- No IP/approximate-region provider is wired; `source: "approx"` is modelled but unused.
- `GeoSearchBar.tsx` remains in the repo unused (other surfaces may adopt the new bar later).
