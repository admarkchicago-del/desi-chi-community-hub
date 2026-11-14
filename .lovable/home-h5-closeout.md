# H5 — Discovery Measurement & Feedback Foundation: closeout

Base: H4.1 checkpoint bf20496. Frontend not published.

## Delivered
- Migrations 0009–0012 (additive): `analytics_settings` (single row, **ingest_enabled = false**, retention 180 days), `discovery_events_v1` (no email/phone/address/query/title/message/IP/token/metadata/place columns), `discovery_track_v1` RPC, staff-only `discovery_weekly_leads_v1`, `discovery_measurement_summary_v1`, `analytics_settings_get_v1`, audited `analytics_set_ingest_v1`, retention job `discovery_events_retention_v1` (pg_cron daily, guarded). `owner_weekly_leads_v1` exists but has no grants (owner card deferred).
- Ingestion: identity from auth.uid(); environment from server setting; traffic_class = internal only when the verified user holds a staff role, else public. No user-agent/origin/bot heuristics in SQL (not inferable there). Browser-sent user_id/owner_id/environment/is_sponsored/eligibility/query/title are ignored. Eligibility reuses H3 `saved_public_eligible_v1` (all eight modules, no staff bypass); `save_unset` skips eligibility so removal of now-unpublic items stays measurable. Batch ≤200, 2,000 events/session/hour, duplicate event_key no-op, invalid rows rejected without failing neighbours.
- `is_sponsored`: no shared authoritative paid-placement lookup exists, so it is never written truthfully; column marked DEPRECATED and always false. Do not read it.
- Client: `src/lib/discovery/measurement.ts` (fire-and-forget queue, GPC/DNT opt-out, tab-scoped session rotating after 30 min idle, queue cleared on sign-in/out, disabled in dev mode, stops when server reports disabled) and `useCardImpression` (≥50% visible for ≥1 s, once per card). Instrumented: shared DiscoveryCard (Home highlights, Search results; impression/open/save-after-success) and H1 Home rail InventoryCard (impression/open). Reel thumbnails in the Home Reels rail are not instrumented.
- Search telemetry: client no longer stores/sends query text or titles; `ingest-search-events` (redeployed) writes `title = null`, `query = ''` while accepting v1/v2 payloads.
- Admin: `/admin/discovery-measurement` "Discovery & Leads" — measurement status + pause/resume, ISO-week qualified leads by module (Directory leads joined to owned businesses; Marketplace inquiries on non-test listings; Jobs applications on non-test jobs and non-test employers), contact intent separate and labelled browser-reported, card-event panel shows "Measurement paused" instead of counts.

## Evidence
- Tests: full suite 21 files / 175 tests passed; new suites `discoveryMeasurement`, `discoveryMeasurementSql` (full PGlite chain + rerun of 0012, kill switch, no table access for anon/auth, spoofing, idempotency, partial/oversize batches, eight-module rejection, staff-only lead aggregate with test exclusions and no identity columns, 180-day retention, schema PII check) and `discoveryImpression` (offscreen, dwell, rerender, GPC, save-after-success, non-blocking open). Typecheck and targeted lint clean.
- Browser (dev preview): Home desktop 1280 and mobile 390 rendered 35 cards, card click navigated, no page errors, zero ingestion calls. Signed-in admin page on both widths showed "Measurement paused" and an honest empty leads table (latest authoritative lead rows are from Aug 2026, outside the 8-week window).
- Counts before/after (unchanged): leads 2, marketplace_inquiries 1, job_applications 7, saved_jobs 3, saved_listings 2, reel_saves 19, deal_saves 0, content_saves_v1 0. search_events: the 1,221 pre-existing rows unchanged; total rose to 1,256 from live published-site traffic (the published frontend is unchanged; new rows are stored without title/query).

## Limitations / honest notes
- Before the user's correction arrived, ingestion was briefly enabled by default and three live verification events were written via the public API; they were deleted, the table holds 0 rows, and ingestion is now off.
- Existing module `log_*` RPCs still accept a browser-reported environment; contact-intent counts inherit that. Not changed in H5.
- No Edge provenance endpoint was added, so no Origin/Referer provenance hint exists; bot filtering is not implemented.
- Live end-to-end ingestion was not exercised after the correction because collection stays paused.
