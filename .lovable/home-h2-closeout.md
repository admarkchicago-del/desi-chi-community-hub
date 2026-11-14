# Phase H2 closeout

## Environment and boundaries
- Started at `393db6d6307105a2cdf3ec1c5aef3ac6e23537c6`. No frontend production publication, inventory writes, seed data, RLS relaxation, Marketplace switch changes or independent subagents.
- Verified development application at `http://localhost:8080`; editor: https://b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovableproject.com.
- Both supplied external shareable previews redirect fresh visitors to Lovable's authentication bridge; their H2 content is unverified. No static-preview rebuild/publication was attempted.
- Additive database migrations and compatible analytics ingestion were applied to the shared backend independently of frontend publication.

## Implementation
- Shared typed DiscoveryItem/DiscoveryPage with stable source/module identity, canonical links, safe public summary/category/tags, geography/scope, real dates, images/fallbacks, sponsorship, evidence and policy `discovery-h2.1`.
- Concurrent, independently failing public module requests with location/query keys, cancellation, no previous-location placeholders and 30-second bounded staleness.
- Replaced synchronous mock/cache aggregate and scorer; removed four unused search-cache files after checking consumers. All eight module adapters, nine tabs, per-module exact server counts, pagination, error/retry and gated states.
- Async 250ms-debounced autocomplete uses the same eligible service; requests start at two characters, stale arrivals cannot win, recent selection retains selected text.
- Community highlights retain H1 rails. Organic round robin follows declared module order, at most two per module, canonical URL deduplication, one separately disclosed paid final slot. Deterministic organic arrangement includes the final paid boundary: no same-module adjacency when multi-module supply permits; impossible sparse multi-module arrangements shorten the dominant organic bucket rather than force adjacency. Genuine single-module supply remains visible. Payment never changes scores or organic eligibility.
- Lexical tiers: normalized exact title 400, prefix 300, all title tokens 200, all public title/summary/category/tag tokens 100, otherwise zero. Freshness (past 30 days, maximum 0.5) and selected locality (0.5) cannot rescue zero lexical relevance. Empty query uses public module date ordering with the bounded freshness/locality inputs, then diversity composition. Stable IDs break ties.
- Cards measure impressions only after at least 50% exposure for 500ms. Click/exposure payloads carry module/source, position, surface, request ID and policy; new discovery events omit query text. Delivery failures remain nonblocking. Suggestion click events are implemented; suggestion viewability impressions remain deferred rather than counting rendered arrays.

## Migrations
- `0002_public_discovery_v2`: lexical helpers and eight backward-compatible public extensions; canonical safe module projections/lifecycle, exact locality before counts/pages; Marketplace staff gate/test bypass removed.
- `0003_discovery_measurement_v2`: optional request/policy identifiers on existing search events; ingestion accepts versions 1 and 2.
- `0004_discovery_deals_projection_correction`: removes unavailable tags from Deals lexical inputs.
- `0005_discovery_preserve_local_predicates`: regenerates Directory/Events keyword-only extensions using explicit canonical boundaries, preserving geography/category constraints. Isolated SQL tests identified and corrected an overly broad replacement before closeout.
- Full Drizzle journal chain executes in PGlite against schema fixtures and captured canonical public functions. Fixtures stub platform auth, gate/helper functions and public views; this is not a full hosted database restore or production write test.

## Checks and observed public inventory
- `bunx vitest run src/test/discovery.test.tsx src/test/discoverySql.test.ts src/test/homeDiscovery.test.tsx src/test/homeHeroHandoff.test.tsx src/test/jobsGeoContract.test.ts src/test/jobsStructuredAlerts.test.tsx`: 42 tests passed, six files.
- Targeted ESLint across discovery/hooks/search/Home integration/tests: zero errors, two existing unused-disable warnings in `src/lib/search/sync.ts`; Header retains pre-existing explicit-any baseline errors (not broadened here).
- Automatic preview typecheck/compilation: build OK; no manual build/typecheck was run because the project harness performs it.
- Browser public counts: All 51 = Directory12, News4, Reels28, TV4, Jobs3, Events0, Deals0, gated Marketplace0. Chicago37 = Directory6, News3, Reels22, TV4, Jobs2, others0. Los Angeles4 = community-wide TV4, local modules0. Returning All restores51.
- All nine tabs clicked; Chef yields two matching Jobs and real `/jobs/chef` and `/jobs/chinese-cuisine-chef` details show the matching titles. `zzzzunmatched8462` returns zero with Marketplace still gated.
- Simulated Events request rejection preserves the two Chef Jobs; Events Retry invalidates both module pages and summary counts and recovers the real empty state.
- Desktop/mobile Home and search checked at 1280/390 widths. Search header uses the already-established compact Home navigation sizing to prevent its previous desktop overflow.

## Limitations/deferred
- N8 canary story is still returned by the authoritative public News contract; left untouched for editorial cleanup, never hidden by title.
- TV is explicitly community-wide; no supported public locality filter was invented. Reel keyword View all intentionally stays in scoped shared search because native reel feed URLs support geography, not keyword search.
- Totals on later empty pages without a server count remain unknown, not sample-length totals. Server totals remain authoritative; public safe projection evidence can differ from richer internal keyword fields.
- No semantic retrieval, embeddings, ML personalization, unified saves, payments, launch activation, hostname analytics redesign or inventory cleanup.
- H1 rails are retained, not deduplicated against highlights. Optional image failures use honest fallbacks; media quality is not fabricated.

## Focused correction — November 5, 2026
- Started from `dcc4e56d730904300a47c12d1dbb56382742d0de`; frontend-only changes. No publication, inventory mutation, gate/RLS change, migration or independent subagent.
- Search URL city/state now resolves through the existing canonical cities resolver and persists the resulting UserLocation including citySlug. URL geography replaces prior context immediately; location-keyed queries retain no previous-city placeholders. Cleanup and current-selection identity guards discard slower resolution after a newer choice or unmount. Unregistered cities retain their exact geography with a clear local-News location message, never a generated slug; lookup failures offer location reselection.
- Added four focused hydration tests (canonical registry/persistence/handoff, newer-selection isolation, unregistered city, failed lookup) and three composer tests (paid-slot boundary, single-module supply, impossible sparse multi-module quotas).
- `bunx vitest run src/test/discovery.test.tsx src/test/discoverySql.test.ts src/test/searchLocationHydration.test.tsx src/test/homeDiscovery.test.tsx src/test/homeHeroHandoff.test.tsx src/test/jobsGeoContract.test.ts src/test/jobsStructuredAlerts.test.tsx`: **49 passed across seven files**. SQL tests execute existing migrations only in isolated fixtures; no new migration or hosted writes.
- `bunx eslint src/hooks/useSearchLocationHydration.ts src/pages/SearchResults.tsx src/lib/discovery/ranking.ts src/test/searchLocationHydration.test.tsx src/test/discovery.test.tsx`: clean. Including Header confirms the one remaining baseline error: `src/components/layout/Header.tsx:68:29`, `@typescript-eslint/no-explicit-any`; Header unchanged.
- Automatic development preview compilation: `build OK` at `2026-11-05T21:49:22Z`; no manual build/typecheck (project harness handles compilation).
- Public browser verification at `http://localhost:8080`, desktop 1280×1800: direct `/search?city=Los%20Angeles&state=CA` persisted `{city: "Los Angeles", state: "CA", citySlug: "los-angeles-ca"}`; navigation Home yielded hero News `/news/search?city=los-angeles-ca&state=CA`.
- All-locations final slate observed: Directory → News → Reels → TV → Jobs → Directory → News → TV → Reels → sponsored TV. Ten distinct canonical cards, no adjacent same module, one disclosed paid final card. Los Angeles retained two organic community-wide TV cards and one sponsored TV card, honestly reflecting single-module supply. No browser runtime errors; screenshots inspected for both slates.
- Verified application remains the unpublished development/editor preview: https://b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovableproject.com (local execution above). External shareable previews were not rechecked in this correction; previous login-gated limitation remains, and this is not a production release.