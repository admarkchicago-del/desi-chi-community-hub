# DesiHerald Events — E3 Public Discovery Activation Closeout

## 1. Scope

E3 converted Events from a client-filtered prototype into a server-authoritative public
discovery product built on real published events, reusing the shared DesiHerald
search/location architecture already proven in Directory and Marketplace.

## 2. Backend delivered

| Object | Purpose |
| --- | --- |
| `events_search` | Canonical discovery RPC: keyword, category, city/state, geo radius (Haversine), date windows (today / weekend / week / month / past), free-only, virtual handling, sorting (date, distance, relevance), paging with `total_count`. Public-safe columns only. |
| `events_location_suggest` | City/ZIP autocomplete derived from real published inventory. |
| `events_facets` | Category / city / free / virtual / this-week counts for discovery UI. |
| `event_discovery_events` + `log_event_discovery_events` | Anonymous, PII-free discovery telemetry (searches, filters, impressions, detail views, registration clicks). |
| Indexes | `pg_trgm` GIN on title, composite indexes on (status, moderation_status, is_test, starts_at), category, city/state. |

Discovery visibility rule enforced in SQL, not the client:
`status = published AND moderation_status = approved AND is_test = false`.

## 3. Frontend delivered

- `src/lib/events/search.ts` — API + URL contract for search params/rows.
- `src/hooks/useEventsSearch.ts` — URL-as-truth state, results, near-me.
- `src/components/events/EventsSearchBar.tsx` — single WHAT + WHERE + WHEN bar (hero and results modes), location autocomplete, Near Me.
- `src/components/events/EventCard.tsx` — search-row shape, distance display, deduped impression tracking.
- `src/pages/Events.tsx` — curated hero hub that switches to a faceted results grid.
- `src/pages/EventCategoryPage.tsx`, `src/pages/EventsCityPage.tsx` (`/events/in/:citySlug`) — programmatic landing surfaces.
- `src/pages/EventDetail.tsx` — central SEO/meta + `Event` JSON-LD, ended/cancelled lifecycle banners, registration-click tracking, noindex when ended or cancelled.
- `src/lib/events/seo.ts` — single SEO authority: paths, city slug parse/format, indexation thresholds, JSON-LD.
- `public/sitemap.xml` — canonical events hub + all 11 category landing URLs.

## 4. Verification (live database, anonymous role)

| Check | Result |
| --- | --- |
| Baseline search returns only published/approved/non-test | PASS (1 of 2 seeded records) |
| `is_test = true` event hidden from every surface | PASS |
| Keyword match / no-match | PASS (1 / 0) |
| Wrong city filter | PASS (0) |
| Near Me 10 km from venue | PASS (0.47 km, distance sort) |
| Near Me 5 km from a distant point | PASS (0) |
| Date windows today/weekend/week/month/past | PASS (0/0/1/1/0) |
| Free-only filter | PASS |
| Location suggest | PASS (`Schaumburg, IL`, count 1) |
| Facets payload | PASS |
| Discovery analytics RPC as anon | PASS |
| Direct `events` table read of `submitter_id` as anon | DENIED (column-level grants hold) |
| UI: hub, `?q=`, category, city, detail | PASS — correct titles, canonicals, JSON-LD (`CollectionPage` / `Event`), no internal record leakage |
| Filtered/thin pages | `noindex,follow` applied |

Verification used two temporary records (`[E3 VERIFICATION] …`), one public and one
internal-only; both were deleted after the run. No mock or seeded fake events remain.

## 5. Known limitation

Public inventory is currently zero live events. The discovery engine is functionally
complete and safe, but organic value depends on E4 organizer supply activation.

## 6. Status

E3 COMPLETE — READY FOR E4 ACTIVATION & GROWTH INFRASTRUCTURE
