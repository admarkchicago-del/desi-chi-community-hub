# H5.1 — Discovery measurement hardening (closeout)

Base: ec03932e1ddf0bd5120a3d26657a3a7c013a0f8b. No frontend publish. Ingestion stayed OFF throughout; no discovery/search/lead/inquiry/application/save/inventory/account/gate/content rows were written, updated or deleted. No canary rows. No subagents.

## Changes
1. **Save outcomes removed from client telemetry.** Migration `0013_discovery_measurement_h5_1_hardening.sql` (additive; 0009–0012 untouched) replaces the `event_name` CHECK with `card_impression|card_open` (NOT VALID, table had 0 rows) and replaces `discovery_track_v1` with the same allowlist. Client type, `buildEvent`, DiscoveryCard `onSaved` tracking removed; `AccountSaveButton` restored to `{target,title}`. **Deferred:** authoritative save-outcome telemetry until each native/H3 save producer emits it transactionally.
2. **No browser activation.** `analytics_set_ingest_v1` EXECUTE revoked from PUBLIC/anon/authenticated (owner only). Admin Resume/Pause button and mutation removed; page shows "Measurement paused — activation requires a separate trusted ingestion/provenance release." Settings/leads remain read-only for staff. `analytics_settings.environment` is documented (column comment + UI) as a server configuration label, not deployment provenance.
3. **Page-view semantics.** `syncPageView` rotates a client-only UUID once per React Router pathname+search change (`DiscoveryPageView` in App, render-time, idempotent per location). Impression dedupe is scoped to that page view; the UUID is the `request_id` fallback. The route string is never sent.
4. **Home Reels rail measured.** `ReelThumb` takes an explicit optional `measure` prop: shared ≥50%/1s impression hook and `card_open` only on its canonical detail link. Only the Home rail opts in; explore/entity strips unchanged. The tile has no save/share/mute/playback controls.
5. **Pinned search_path** `public, pg_temp` on all nine H5 SECURITY DEFINER functions (tracking, helpers, aggregates, settings, toggle, retention).
6. **Legacy search buffers.** Loaded/pending local events are sanitized (title removed, query ''); client id moved to per-tab sessionStorage and the old localStorage id removed at startup; GPC/DNT suppresses enqueue and transmission and clears queued local analytics without sending. Edge function unchanged (still stores title=null/query=''). No database search_events touched.
7. **Accepted count** now reflects actually inserted rows; duplicates return a separate `duplicates` count.

## Validation
- SQL (PGlite, full migration chain + 0012/0013 rerun): save_set/save_unset rejected for anon and authenticated with zero rows and direct insert blocked by CHECK; positive acceptance for all eight modules via `saved_public_eligible_v1` (Marketplace only once its canonical launch gate opens); duplicate → one row, `accepted:1,duplicates:1`; toggle not executable by anon/authenticated; search_path pinned on all nine functions.
- Client: save events refused; same-page rerender dedupe; navigate away/back counts again; router rotation without route leakage; Reels rail impression/open and unmeasured default; admin read-only source checks; legacy buffer sanitize, sessionStorage id, GPC clearing.
- 192 tests / 23 files passed; TypeScript clean; targeted lint clean; preview build OK.
- Browser (dev preview): signed-out Home → Search → Home and signed-in admin at 1280 and 390: no horizontal overflow, no page errors, zero `discovery_track_v1` / toggle requests, admin shows paused/read-only message with no Resume control. Toggle never called.
- Connected DB after: ingest_enabled=false, retention 180, environment label production; discovery_events_v1 = 0; toggle EXECUTE false for authenticated and anon; owner rollup not executable; leads 2, marketplace_inquiries 1, job_applications 7, saved_jobs 3, saved_listings 2, reel_saves 19, deal_saves 0, content_saves_v1 0 (all unchanged from H5). search_events 1,290 — changing external live traffic from the published site, not a preservation failure.

## Retained disclosure (from H5)
Before H5's corrected instructions arrived, ingestion was briefly enabled and three temporary verification events were written and then deleted. That remains part of the record.

## Not in scope / remaining
Edge origin provenance, bot classification, transactional save-outcome telemetry, owner lead cards, notifications, DashboardDeals, public counters, production activation. Published site still runs the H4-era frontend until a publish is requested.
