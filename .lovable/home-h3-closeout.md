# DesiHerald H3 — Unified Saves & Intent Foundation

## Environment and scope
- Implemented only in the unpublished development/editor frontend. No frontend publication occurred.
- Verified running development app at `http://localhost:8080`, corresponding to editor preview `https://b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovableproject.com`.
- Fresh visits to both `https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app` and `https://preview--desiheraldusa.lovable.app` redirected to Lovable's authentication bridge. H3 content on those shareable URLs remains unverified, not asserted stale or current.
- Additive migration applied to the shared Lovable Cloud database; database changes are independent of frontend publication.
- Requested baseline `4ce8098a603621329b353ba454301f3c973b51cb` was available for inspection. Work preserved the current checkout and subsequent changes; no Git reset/checkout was performed.
- No inventory, existing saved rows, accounts, launch settings or existing RLS were changed. No persistent canary user/content, notifications, payments, public save counts, Marketplace activation or ML personalization.

## Architecture and source mapping
| Module | Authoritative private source |
|---|---|
| Directory | content_saves_v1, module=directory |
| News | content_saves_v1, module=news |
| TV | content_saves_v1, module=tv |
| Events | content_saves_v1, module=events |
| Jobs | saved_jobs, unchanged |
| Marketplace | saved_listings, unchanged |
| Reels | reel_saves, unchanged; native engagement counter refresh retained |
| Deals | deal_saves, unchanged; native add/count behavior retained and removal decrements only for an actual removed row |

- Typed `UnifiedSavedItem` / `SavedModulePage`, policy `saves-h3.1`, canonical H2 module/path helpers and explicit public-only projection. No cached title/URL/media snapshots.
- New store is restricted to the four missing modules, unique user/module/entity, indexed by user/newest. Authenticated direct access allows own SELECT/DELETE only; INSERT uses validated RPC. Anon denied. No browser-supplied user_id determines ownership; helpers use auth.uid(). Internal helpers are not callable by authenticated or anonymous roles.
- `saved_set_v1`: authenticated explicit desired state, idempotence, caller/module/entity transaction advisory lock, public eligibility required to save; own removal allowed after unavailability/gating. Jobs/Reels/Deals remain native. Existing native module-specific workflows and Jobs device-only signed-out saves remain.
- `saved_state_v1`: one coalesced private batched state read across all eight sources; 200-target hard cap; returns only module/entity/saved. Visible-card requests are debounced and split into batches only above the cap, not one RPC per card.
- `saved_list_v1`: independently requested per module, exact private total/unavailable/gated counts, deterministic newest/source-id pages, maximum 60 (client 24). Returns generic unavailable/gated rows with only caller-owned save identity/date; details null. No staff bypass and no signing of unavailable media.
- Public boundaries: Directory approved/published; News published editorial/status + current published_at; TV videos_public_v; Events published/approved/non-test/current publish boundary/not cancelled, including publicly valid historical events; Jobs jobs_qualifying_supply_v; Reels approved; Deals deals_is_publicly_live/deals_public_v; Marketplace public gate, active/unexpired/non-test, active category/subcategory and pilot scope.
- Marketplace native saved page now uses the safe facade rather than reading listing details directly. Native write hook uses explicit server desired state, pending lock, rollback and reconciliation; own ID-only reads remain private RLS-scoped.
- Shared DiscoveryCard Save is outside its main Link, signed-out action navigates to sign-in, unknown/pending disables account save, optimistic state rolls back on failure. Generation and per-target revision isolation reject old-user and old-read responses. Auth changes clear private store/previous-user query caches. Native save-change events invalidate unified lists and refresh native state caches without changing ranking.
- Saved Items removes mockSaved entirely. Nine tabs, real counts, independently retryable requests, empty/error/gated/unavailable presentation, safe Open only when available, Remove for all saved availability states. All tab sorts the newest first-page items from each module, explicitly indicates when more exist; individual module tabs have Load more. Counts include unavailable/gated bookmarks and are not page lengths.
- H2 scores, diversity, sponsor placement and eligibility unchanged; save state never becomes ranking or public social proof. No new telemetry.

## Migration
- `drizzle/migrations/0006_private_unified_saves_v1.sql`: minimal table, grants/RLS/index, eligibility helper, own-native-source union, batch state, explicit set, safe details and list facade.
- Created/applied by migration tool with journal and snapshots managed by that tool; generated application database types refreshed automatically.
- Live SELECT verified table exists, anon list EXECUTE=false, authenticated list EXECUTE=true, authenticated internal-details EXECUTE=false.
- Full seven-entry Drizzle journal executes in isolated PGlite against captured discovery schema/functions plus private-save fixtures. Platform auth/views/counter functions are represented by fixtures: this is not a hosted full restore or a live-write test.

## Live aggregate counts, before and after (read-only)
| Source | Before | After |
|---|---:|---:|
| saved_jobs | 3 | 3 |
| saved_listings | 2 | 2 |
| reel_saves | 19 | 19 |
| deal_saves | 0 | 0 |
| content_saves_v1 | absent | 0 |
No native source rows were copied, modified or deleted.

## Validation
- `bunx vitest run src/test/saves.test.tsx src/test/savesSql.test.ts src/test/discovery.test.tsx src/test/discoverySql.test.ts src/test/homeDiscovery.test.tsx src/test/homeHeroHandoff.test.tsx src/test/jobsGeoContract.test.ts src/test/jobsStructuredAlerts.test.tsx src/test/searchLocationHydration.test.tsx`: **75 passed, 9 files** (26 H3 tests plus 49 H1/H2 regressions).
- H3 coverage: isolated migration chain; table constraint/uniqueness/own-row RLS; anon/direct insert/cross-user denial; canonical four-module eligibility; unavailable removal; Marketplace closed gate and eventual-open expiry/test/taxonomy/pilot boundaries; native source retention and Reels/Deals counters; batched caller-only state/cap; exact totals and ID pagination; all eight mappings; safe unavailable fields; signed-out honesty; partial failures/retry; optimistic rollback/double-click/read-race/auth-generation isolation; nine tabs/Open/counts; unchanged H2 output with saved flags.
- `bunx eslint src/lib/saves src/components/saves src/hooks/useAccountSaves.tsx src/hooks/useSavedListings.ts src/hooks/useJobs.ts src/hooks/useDealEngagement.ts src/lib/deals/engagement.ts src/lib/reels/engagement.ts src/pages/dashboard/SavedItems.tsx src/pages/SavedListings.tsx src/components/search/DiscoveryCard.tsx src/App.tsx src/test/saves.test.tsx src/test/savesSql.test.ts src/test/discoverySql.test.ts`: **clean, zero errors/warnings**.
- Existing unrelated baseline: `bunx eslint src/components/layout/Header.tsx` still reports one pre-existing explicit-any error at 68:29.
- Automatic preview compilation/typecheck: latest observability entry **build OK**. No manual project build/typecheck was run, per harness instructions. A temporary test mock tuple typing error was corrected and subsequent automatic compilation passed.
- Real public browser checks (Playwright, desktop 1280x1800; mobile 390x844): Home 10 sign-in Save links; Search food 15 visible sign-in Save links; Save click reaches /auth?redirect=%2Fdashboard%2Fsaved; /dashboard/saved redirects signed-out visitors to that sign-in page; no nested card Link/button controls; no horizontal overflow on Home, Search, signed-out dashboard or native Marketplace saved page; no page runtime errors.
- Browser-only mocked account/session and intercepted RPC fixtures (no hosted auth/account or save writes): nine Saved Items tabs, partial News failure preserving other bookmarks, Retry recovers, canonical available Open, unavailable/gated details withheld, one remove call reconciles and updates counts, Marketplace mobile tab has zero Open links and no overflow. Screenshots reviewed. Fixture data exists only in the disposable browser process.

## Limitations and deferred work
- Auth status was signed_out; no authenticated hosted development session was already available. Real-user save/remove browser verification is deferred per instruction; no credentials requested and no session minted. Contracts and authenticated rendering/removal were tested with isolated SQL and browser-only fixtures, not represented as a live authenticated end-to-end certification.
- The All view uses bounded first pages, labelled honestly; full cross-module cursor merge is deferred. Module tabs support pagination with exact totals.
- Native list/detail pages other than the required Marketplace page retain their prior UI/contract behavior; they can converge gradually to the new safe facade. Native Jobs/Deals saved-list RPC legacy projections were not broadened or used in unified rendering.
- Unified Reels/Deals rows intentionally use fallback imagery; no new private media signing path was introduced.
- New H3 service adds no logs containing titles/queries or public counts. No ML personalization is active.
- No frontend publication occurred. Shareable preview remains login-gated; verified environment is the development/editor app.
