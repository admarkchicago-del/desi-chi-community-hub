# Phase H5 — Discovery Measurement & Feedback Foundation (plan only)

Checkpoint: bf20496 (H4.1). Nothing in this turn edits code or data.

## 1. Current-state audit (verified this turn)

| Area | Evidence | Assessment |
|---|---|---|
| Shared discovery telemetry | `supabase/functions/ingest-search-events` writes `search_events` (1,221 rows, 686 with non-empty `query`). Schema v1/v2 accepts `title` (500 chars), full `query` (256), `city`, `state`, client `ts`, `clientId`; `type` only `impression`/`click`. Caller is `src/lib/search/analytics.ts` / `sync.ts`. | Measurement exists but is too weak to trust: it stores full query text and titles, has no environment column, no dedupe key, no "visible" semantics, no eligibility check, and no rate limit. |
| Module event logs | `log_directory_events`, `log_marketplace_events`, `log_job_discovery_events`, `log_event_discovery_events`, `log_deal_events`, `log_news_events`, `reels_track_events` (all SECURITY DEFINER, signature `_events jsonb, _session_id text, _environment text`). Tables store `search_query`, `city`, `state`, UTM. | Identity comes from the server (good). Environment comes from the browser: `src/lib/analytics/track.ts` decides `production`/`preview` from `window.location.hostname`, so it is untrusted. `directory_events` has 1,183 rows across 3 environments. |
| Authoritative leads | `leads` (2 rows, from `LeadFormsDialog`, includes name/email/phone/message), `marketplace_inquiries` (1, from `ContactSellerButtons`), `job_applications` (7, via `jobs_apply` RPC). Directory phone and website clicks exist only as `directory_events` types (`phone_clicked`, `website_clicked`); Deals has `deals_phone_click`/`deals_website_click`. | The real lead actions exist and are stored in the database with server-assigned ownership. These tables are the source of truth for the north star, not client events. |
| Owner rollup | `business_metrics_daily` exists and has 0 rows. | It is unused, so there is no weekly lead number today. |
| Consent | No consent or cookie layer in `src` (only News subscription/audience copy). | Gap. H5 must stay first-party, essential-only and identity-light. |
| North star | "Business leads received by owners each week". No `.lovable/events.json` exists. | This metric is not measured anywhere today. |

## 2. Recommendation and why it beats the alternatives

H5 = **measurement only**: one trusted discovery event path, plus a weekly leads rollup computed from the authoritative lead tables.

- **Central notifications:** these need producers, an outbox and delivery guarantees. They don't help us learn what works, and the H4 audit found no unified producers.
- **DashboardDeals mock cleanup:** worth doing for trust, but it is small and narrow. Keep it as its own H4.2-sized task, not the next milestone.
- **Immediate personalization:** without trusted impressions and outcomes there are no labels, so we would be optimizing noise. The audit also requires measurement to come first.

H5 is the correct next milestone because it turns the north star from unmeasured into a weekly number, without changing ranking.

## 3. H5 boundary

**In scope**
1. A versioned `discovery_events_v1` table and an ingestion RPC that the server controls.
2. A client tracker for shared DiscoveryCards on Home rails, Home highlights, Search results and autocomplete. It records visible impressions, opens, and save outcomes.
3. A weekly qualified-leads aggregate built from `leads`, `marketplace_inquiries` and `job_applications`, plus counts of existing Directory/Deals phone/website click events. Clicks are labelled "contact intent", never "leads".
4. A read-only admin view and owner RPCs (counts only).
5. A kill switch, retention job, and tests.
6. Retiring PII in `search_events`: stop writing `title` and full `query` from the client. Existing rows are left alone; whether to purge them is a user choice (see §9).

**Deferred:** personalization, embeddings, A/B tests, ranking changes, public counters, notifications, the consent banner UI, DashboardDeals, migrating the seven module logs onto the new contract, the `business_metrics_daily` backfill, and Reels watch telemetry (already separate).

## 4. Event and data-flow contract

```text
DiscoveryCard (IntersectionObserver >=50% visible for >=1s, once per card per page view)
  -> in-memory queue (max 200, batch 25, flush 5s / pagehide via sendBeacon-equivalent fetch keepalive)
  -> rpc discovery_track_v1(_events jsonb)        [SECURITY DEFINER, anon+authenticated]
       - server sets: user_id = auth.uid(), environment = server setting, received_at = now()
       - validates module+entity against public eligibility (same adapters as H2)
       - drops invalid rows, never errors the batch for one bad row
       - ON CONFLICT (event_key) DO NOTHING
  -> public.discovery_events_v1  (no client SELECT)
```

**Event names (`event_name` enum `discovery_event_v1`)**
- `card_impression`: the card was actually visible, not merely served.
- `card_open`: the user clicked through to the detail page.
- `save_set` / `save_unset`: sent only after the H3 save RPC returns success. The native save tables stay the source of truth.
- Lead outcomes are **not** client events. They are read from the authoritative tables.

**Required fields:** `schema_version`=1, `event_key` (uuid generated by the client and used for idempotency), `event_name`, `module` (8-value enum), `entity_id` (uuid of a currently public entity), `surface` (enum: home_rail, home_highlight, search_results, search_suggest), `slot` (int 0–199), `ranking_policy_version` (text ≤32, from H2), `request_id` (uuid ≤ per result page), `session_id` (random per-tab id, rotated after 30 minutes idle), `client_ts`.

**Fields set by the server:** `user_id`, `environment`, `is_sponsored` (looked up from the paid slot record, never sent by the browser), `is_bot` (from the user-agent classifier inside the RPC, which receives no IP), `received_at`.

**Rejected or never stored:** query text (only `query_present boolean` and `query_len_bucket`), title, city/state names (only a `location_scope` enum: none/state/city), email, phone, message, address, IP, tokens, and any user_id/owner_id/environment/sponsored/eligibility value sent by the browser.

**Weekly leads aggregate (no new event producers)**
- `discovery_weekly_leads_v1` view (staff only, `security_invoker`), grouped by ISO week, module and business/owner, with counts:
  - Directory: rows in `leads`
  - Marketplace: rows in `marketplace_inquiries`, excluding staff/test sellers
  - Jobs: rows in `job_applications`, excluding test employers or jobs
  - Contact intent (shown separately): Directory and Deals phone/website click events where environment = production
- `owner_weekly_leads_v1()`: an RPC scoped to `auth.uid()` that returns counts for businesses, listings and employers the caller owns. It has no staff branch and exposes no applicant or buyer identities. The admin view gets a separate staff RPC.

**Training labels kept separate:** `discovery_events_v1` is operational only. A future labels table would be derived offline. H5 records `ranking_policy_version` so a later phase can join, but creates no labels table.

## 5. Security and privacy rules
- Trusted environment: a single-row `analytics_settings` table (staff-write) holds `environment` (`production` on the shared instance) and `ingest_enabled`. Browser hostnames are ignored. Preview, localhost and editor traffic is excluded by a server check that marks sessions where `auth.uid()` holds a staff role as `internal`; the client also sends nothing when `import.meta.env.DEV`. That client check is a convenience, not the trust boundary.
- Rate limits inside the RPC: at most 200 events per call; per-session cap of 2,000 events per hour (counted from the table and indexed); excess rows are dropped silently.
- Grants: EXECUTE on the RPC to anon and authenticated. No table grants to anon/authenticated. `service_role` gets ALL. RLS on with no client policies.
- Retention: a pg_cron job deletes raw events after 180 days. Weekly aggregates are computed on read, so they are not retained separately.
- Deletion: rows are linked by `user_id`. Add `ON DELETE` handling through a nightly cleanup of orphaned user_ids. Signed-out `session_id` values are random, are never linked to identity, and expire with the tab.
- Consent: essential first-party measurement only, with no cross-site identifiers, no third-party SDK and no fingerprinting. Respect `navigator.globalPrivacyControl` and Do Not Track by not sending events at all.

## 6. UX and non-blocking behavior
- Tracking is fire-and-forget. Navigation, saves, inquiries and applications never await it, and every failure is swallowed (a console debug message in dev only).
- If the kill switch is off, the RPC returns `{accepted:0, disabled:true}` and the client stops sending for that session.
- No visible UI changes for visitors. The admin "Discovery & Leads" panel shows its own loading, empty ("No production events this week"), error with Retry, and "Measurement paused" states. A count we don't know is shown as "Unavailable", never as 0.
- Owner view (optional card in the account hub) shows weekly leads per module and handles each module's failure independently, following the H4.1 pattern.

## 7. Likely files and migrations
- `drizzle/migrations/0009_discovery_measurement_v1.sql`: enum, `analytics_settings`, `discovery_events_v1` with a unique `event_key` and indexes, `discovery_track_v1`, `discovery_weekly_leads_v1` view, staff and owner weekly RPCs, pg_cron retention, and grants. Also add a server-trusted environment to the seven existing `log_*` RPCs by ignoring `_environment` and reading `analytics_settings`. The signature stays the same for backward compatibility.
- `src/lib/discovery/measurement.ts` (queue, flush, session, GPC) and `src/hooks/useCardImpression.ts`.
- `src/components/discovery/DiscoveryCard.tsx` (impression ref, open hook), and save handlers in the H3 save control (send after success).
- `src/lib/search/analytics.ts` and `supabase/functions/ingest-search-events/index.ts`: stop sending/storing `title` and full `query`. Keep v2 compatible by accepting the fields and discarding them.
- `src/pages/admin/AdminDiscoveryMeasurement.tsx` plus an admin route/nav entry; optionally `src/lib/account/weeklyLeads.ts`.
- Tests: `src/test/discoveryMeasurement.test.ts`, `src/test/fixtures/discoveryMeasurement.sql`, and an SQL contract script.
- Docs: `AGENTS.md` rule (server-trusted analytics env + authoritative lead tables), `roadmap.md` H5 checkbox, `.lovable/home-h5-closeout.md`, `.lovable/events.json` only if built-in visitor-analytics events are also adopted (not required).

## 8. Rollout and validation checklist
- [ ] Full migration chain applies cleanly on a fresh database. Re-running is a no-op.
- [ ] Anon and authenticated callers can call the RPC but cannot SELECT/INSERT the table directly. One user cannot read another's rows. The owner RPC returns only the caller's businesses, and nothing for a non-owner.
- [ ] Spoofed `user_id`, `environment`, `is_sponsored` or `owner_id` in the payload is ignored, and the stored values come from the server.
- [ ] A duplicate `event_key` gets one row; a retried batch is idempotent.
- [ ] Unknown module, non-public or draft entity, bad event name, or oversize batch: the row is rejected and the batch is still accepted.
- [ ] Schema test: no column on `discovery_events_v1` can hold email, phone, query text, title, address or IP.
- [ ] Outage test: if the RPC is forced to fail, card navigation, H3 save/unset, the Directory lead form, Marketplace inquiry and Jobs apply all still succeed (unit tests plus a browser check).
- [ ] Browser checks at 1280 and 390 widths: an off-screen card sends no impression, a scrolled-into-view card sends one, and a re-render doesn't duplicate it.
- [ ] Kill switch off: zero rows accepted and the client stops sending.
- [ ] Weekly lead counts match direct counts against `leads`/`marketplace_inquiries`/`job_applications` using fixtures. Live row counts are recorded before and after so we can confirm nothing changed.
- [ ] The full H1–H4.1 test suite still passes, targeted lint is clean, and preview compiles. No publish.

## 9. Decisions that need you
1. **Existing `search_events` PII:** the 686 rows with full query text. (a) Keep them and only stop new collection (default). (b) Purge `query`/`title` in place. This is a data mutation, so it needs your explicit approval.
2. **Owner-facing weekly leads card:** (a) admin-only in H5 (default, smaller). (b) Also show it in the account hub now.
3. **Retention period:** 180 days by default. Confirm or set your own.
