# H5.4c — read-only operational monitoring

Date: 2026-11-13. Requested historical base: `86f5e873595952b5bfc2e6ba70d917d9ee86e4e6`; actual current HEAD at start: `84ef485cc1dfb8138461c26ebfe2d669c5ee47c3`. Continued current HEAD without resetting later Reels/security work. Official saved commit is reported in the closing response (this document belongs to that commit).

## Scope and boundaries
Applied only `0029_discovery_operational_monitoring_v1.sql`, migration name `discovery_operational_monitoring_v1`. One stable SECURITY DEFINER RPC is necessary because browser roles cannot read protected tables. Fixed `search_path=public, pg_temp`; established `analytics_is_measurement_staff_v1()` gates admin/super_admin/sales_admin; PUBLIC/anon/service_role denied and authenticated granted EXECUTE only. No event/config/business DML, triggers, schedules, controls or table grants in this migration. Applied file byte-compared equal to isolated-reviewed SQL.

Existing Discovery & Leads page extended, no second dashboard. Replaced older identifier-bearing readiness sections with validated aggregates; existing settings/weekly leads/card-summary workflows remain. Loading, valid paused zero, populated aggregates, permission denial and failed request distinguish unavailable from zero; only read-only Retry added. No activation/rearm/deletion/deploy action. No Edge/provider/auth/Home/Search/media/ranking/location/eligibility changes, publication, connected load, paid service or delegation. H5.3 audits remain immutable and collection OFF.

## Connected evidence (read-only)
| Fact | Pre migration | Independent post migration |
|---|---|---|
| Global collection / retention | OFF / 180 days | OFF / 180 days |
| Origins | 2 enabled, both collection blocked, pointer and expiry NULL | same |
| Runners v1/v2 | both consumed, disabled, enabled=false | same |
| Retained events | 2 canary / 0 normal | same |
| Leads/inquiries/applications | **2/0/7** | **2/0/7** |
| Browser direct SELECT/INSERT/UPDATE/DELETE on seven protected tables | 0 granted combinations | 0 granted combinations |

Historical inquiry baseline was 1; current baseline was already 0 before changes. No row was restored, deleted or otherwise changed; cause is unverified. Do not assert historical 2/1/7 was observed today. Initial baseline SELECT used a mistaken `used` column and failed without writes; corrected to `prepared` plus `used_at` and `disabled_at`.

Post read-back independently confirmed v1 aborted/closed 0/2 and v2 completed/closed 2/2; zero unvalidated event constraints, zero browser ingestion/canary/retention EXECUTE drift, latest normal timestamp NULL, overdue normal count 0. New function exists with stable/definer declaration and exact path; anon=false, authenticated=true, service_role=false, PUBLIC=false. Read-tool invocation received SQLSTATE 42501 permission denied for function: expected for the restricted read role, **not** an authenticated nonstaff or staff session check.

At implementation closeout, builder auth status was `signed_out`, so connected staff/nonstaff execution was unverified. The primary-agent staff acceptance recorded below now supersedes the staff gap. No minting or alternate identity was used. Live authenticated nonstaff execution remains unverified; exact-migration PGlite tests pass but do not replace that live session check.

### Primary-agent connected staff acceptance — complete (2026-11-13)
Evidence supplied by the primary-agent acceptance report; this documentation-only closeout did not repeat connected checks or change deployment state. The existing signed-in staff preview session successfully loaded `/admin/discovery-measurement`. Successful strict UI parsing verifies connected staff output against the field allowlist below.

- Visible collection posture: OFF; retention 180 days; 2 configured/enabled origins, both blocked; 0 open and 0 canary pointers.
- Normal 1h/24h/7d/all-time totals all 0; latest normal **None**; 2 retained canary events; overdue normal rows 0.
- Runners: 2 configured, 2 consumed, 2 disabled, 0 enabled. Browser table drift 0; ingestion/canary boundary drift 0; service ingestion permission present.
- Platform latency/errors unavailable; platform-log redaction and distributed limiting not certified. These are not zero/healthy certifications.
- No raw UUID in rendered page text; no activation, enable, rearm, delete, deploy or resume controls.
- Desktop: viewport innerWidth 1173; body/document client widths 1158/1158 and scroll widths 1158/1158, no horizontal overflow.
- Mobile 390×844: body/document client widths 375/375 and scroll widths 375/375, no horizontal overflow.
- Browser console: zero warnings/errors in both connected desktop and mobile checks.

Independent database verification after UI acceptance confirmed `ingest_enabled=false`, retention 180, 2/2 origins blocked with null pointers, both runners consumed and disabled, 2 canary/0 normal events, zero protected table grant drift and zero unvalidated event constraints. The new function is STABLE SECURITY DEFINER with exact `search_path=public, pg_temp`; EXECUTE is false for PUBLIC/anon/service_role and true for authenticated. Anonymous denial is catalog-proven, not a live anonymous session claim.

Business counts remain **2 leads / 0 marketplace inquiries / 7 applications**. The discrepancy from historical 2/1/7 predates H5.4c and remains unresolved; H5.4c neither caused nor corrected it. No live authenticated nonstaff session was available or substituted. This remains a transparent residual evidence gap despite passing isolated exact-migration authorization tests.

## RPC output field allowlist (names only)
Top level: `schema_version`, `ingest_enabled`, `retention_days`, `origins`, `normal_volume`, `retained_canary_total`, `counts_24h`, `retention_overdue_normal`, `grants`, `runners`, `platform_slis`.

Nested:
- origins: `configured`, `enabled`, `blocked`, `open`, `canary_pointers`
- normal_volume: `last_1h`, `last_24h`, `last_7d`, `all_time`, `latest_at`
- counts_24h item: `event_name`, `module`, `events`
- grants: `browser_table_drift`, `browser_boundary_drift`, `service_ingestion_execute`
- runners: `configured`, `consumed`, `disabled`, `enabled`
- platform_slis: `edge_latency`, `edge_http_errors`, `platform_log_redaction`, `distributed_rate_limiting`

No identifiers, origin URLs, titles, query text, payloads, IP/UA or raw rows. Client schema rejects unknown top-level and nested fields. Normal windows include the cutoff and exclude future timestamps; all-time retained normal count and latest timestamp include every normal row. Canary rows are excluded from normal windows, grouping, latest timestamp and retention cutoff. “All time” means currently retained rows, not lifetime deleted history. Retention cutoff uses configured days, strictly older; canary audits never counted as overdue.

Grant drift checks all seven direct-table privilege types and column privileges for anon/authenticated, plus protected ingestion/canary/retention function execution (existing staff readiness RPC excluded). Counts are aggregate violating role/object pairs, not raw grants. Not a complete effective-permission, function-body, owner or threat audit. No automatic remediation.

## Validation
- Credential-stripped full eligible suite: **496 passed / 46 files**; 479 pre-existing tests retained (including all historical H5.4b 466), 17 new H5.4c tests. Direct-client connected tests excluded by the existing runner; no new exclusions.
- Full journal chain 0000–0029 in PGlite, staff roles/nonstaff/anonymous, exact new grants, PUBLIC revocation/path/stability, concrete time and retention boundaries, aggregate grouping/canary separation, runner summary, unchanged read snapshot, column/function drift and strict field allowlist.
- Prior 0028 security-policy migration needed synthetic table/function prerequisites in `mediaCanonical.sql`; fixture-only, no production/schema changes to repair it. First new SQL run had two test-order failures after a rollback restored a nonstaff test role; corrected fixture role restoration. Final full suite passed.
- Focused ESLint: zero errors/warnings on changed feature/tests and H5.4b allowlist.
- Automatic preview compilation/typecheck: build OK, latest observed 2026-11-13T19:27:27Z. A transient pre-type-refresh missing-RPC type error cleared after migration-generated types; no manual project build/typecheck.
- Browser: **10/10** intercepted fixture cases (1280×1800 and 390×844; loading/zero/populated/denied/failed). No horizontal overflow, zero page errors, no Edge calls or external request escape. Screenshot inspection confirmed readable layout and accessible Retry/denial states. Evidence in `/tmp/browser/h54c/` is temporary, not a committed artifact.
- Residual test warnings: existing React Router future-flag warnings. Browser environment noted host requirements validation skipped by pre-set harness environment. Fixture failure HTTP responses are intentional. No physical-device, capacity or hardware claims.

## Acceptance status
Primary-agent exact URL: **https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app/admin/discovery-measurement**.

**H5.4c implementation and primary-agent connected staff acceptance are complete for the approved scope.** The existing staff session passed strict aggregate parsing and desktop/390 presentation checks with unchanged controls. Live authenticated nonstaff session certification remains unverified; if an authorized session becomes available, verify SQLSTATE 42501/no output without substituting identity. No additional ingestion/runner/retention invocation or modification of controls/rows is authorized.

## Readiness, risk and next phases
**Proven:** isolated SQL/UI behavior, exact grants and unchanged connected baseline, fixture browser presentation, connected staff UI/RPC strict parsing and desktop/390 checks; anonymous denial by catalog. **Partially proven:** connected authorization across identities, because a live authenticated nonstaff session was unavailable. **Unproven:** live nonstaff session certification, platform latency/error rates/log redaction/distributed limiting, managed contention/load/cost, retention scheduler, physical-device UX and owner policies.

Read-only full-table aggregate scans are appropriate for current retained zero-normal volume; large-volume latency is unmeasured. Do not infer healthy delivery from zero paused rows. Origin/UA remain spoofable, per-isolate limits are not distributed, indefinite retained identity-bearing audit still needs privacy ownership. No metrics auto-refresh, alerting service or schedule added.

Recommended next scope: plan H5.4d endpoint removal and server Sec-GPC design/tests, with separate authorization required before implementation; H5.4e must name privacy/product/security/operations owners and decide legal basis, identity retention/export/deletion, audit retention, budgets and abuse controls. Owner decisions remain unresolved. Explicitly exclude collection activation, new runs, load testing, paid tooling, new event dimensions and personalization.

Rollout: preview-only frontend, connected additive read-only function. No publish. Approved staff acceptance checks and unchanged-control verification have passed; this is not a collection rollout approval. Stop on identifier leakage, unauthorized output, unexpected grants, baseline/gate drift or misleading unavailable states. Rollback with explicit approval: revert UI/read path; optionally revoke new RPC EXECUTE through a separate migration. Never rollback by deleting events/audits or opening origins/rearming. No rollback controls added here.

**H5.4c implementation and staff acceptance complete for approved scope. Safe to plan H5.4d/H5.4e; H5.4d needs separate authorization and H5.4e owner decisions remain unresolved. NOT safe and NOT authorized to activate preview or production collection. No live nonstaff certification is claimed.**

## Documentation-only acceptance closeout
Starting commit: `2b943e8c3a5441ce29a7fd249e8e05d0e16fee9d`. Only `.lovable/home-h5-4c-closeout.md`, `.lovable/home-h5-4-decision-packet.md` and `roadmap.md` changed. No application code, SQL, migrations, grants, data, settings, tests, functions or deployment state changed; nothing published. No test rerun was needed or performed for these documentation-only edits. Prior test/lint/build and fixture warning evidence above remains historical; the newly reported connected console checks had zero warnings/errors. The official saved documentation commit is reported in the closing response.

## Exact implementation changed files (historical)
- `AGENTS.md`
- `roadmap.md`
- `.lovable/home-h5-4-decision-packet.md`
- `.lovable/home-h5-4c-closeout.md`
- `drizzle/migrations/0029_discovery_operational_monitoring_v1.sql`
- `drizzle/migrations/meta/_journal.json` (tool generated)
- `drizzle/migrations/meta/0029_snapshot.json` (tool generated)
- `src/integrations/supabase/types.ts` (tool generated)
- `src/pages/admin/AdminDiscoveryMeasurement.tsx`
- `src/components/admin/DiscoveryOperationalMonitoring.tsx`
- `src/lib/discovery/operationalMonitoring.ts`
- `src/test/discoveryH54bSql.test.ts`
- `src/test/discoveryH54cSql.test.ts`
- `src/test/discoveryH54cUi.test.tsx`
- `src/test/fixtures/mediaCanonical.sql`
- `scripts/discovery/verify_h54c.py`