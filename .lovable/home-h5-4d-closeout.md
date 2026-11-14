# H5.4d — endpoint retirement and server privacy defense

Date: 2026-11-13. Starting HEAD: `4c3299d43d084b2bc1b8cfee2e7728a2a02c7cf0`. The official saved commit is returned in the closing response; this document belongs to that commit.

## Approved scope and result
Only `ingest-discovery-events/gateway.ts` changed in surviving Edge code. Only `ingest-discovery-events` was deployed. Only `prepare-discovery-canary` and `finish-discovery-canary` were deleted from the connected project. Their source directories, two endpoint-only shared helpers and obsolete gateway test were removed. No endpoint config entries or endpoint-only scripts existed. `supabase/config.toml` was inspected and left unchanged. Historical migrations 0026/0027, every database canary function/table, audits, runner state and settings were untouched. No schema migration, database DML, activation, load, paid service, provider/auth/Home/Search/inventory/ranking change, delegation or frontend publish.

### Endpoint/deployment evidence and limitation
| Exact function | Read-only pre-check | Connected operation | Post-check |
|---|---|---|---|
| prepare-discovery-canary | GET 405 / POST required | successful exact-name deletion | GET 404 / NOT_FOUND |
| finish-discovery-canary | GET 405 / POST required | successful exact-name deletion | GET 404 / NOT_FOUND |
| ingest-discovery-events | GET 405 / Method not allowed | successful exact-name deployment | GPC POST 200 / disabled zero counts |

GET checks never executed prepare/finish/abort. No safety interstitial appeared or was bypassed. Available project metadata/CLI/tools do not expose a management deployed-function enumeration: complete pre/post inventory listing is **unverified**, not claimed. Safe endpoint-specific HTTP checks established the three exact deployed targets independently before changes; deletion/deploy tool results and post-404 establish their current states. No other deployment was requested. Repository inventory/diff confirms no other Edge source/config was changed. Tests prevent those two targets from being recreated from repository source/config; they do not claim live management inventory coverage.

Submitted ingestion source/settings SHA-256:
`ffcdc53f40c21b1b641bb7e8c529ff5565405918d22d9add06a414a6a12d30d4`.
This is the deployment tool's submitted hash, not an independently retrieved live bundle hash.

## Privacy contract
Exact Fetch-normalized `Sec-GPC: 1` on POST returns HTTP 200 JSON:
```json
{"disabled":true,"accepted":0,"rejected":0,"duplicates":0}
```
It runs before origin lookup, identity verification, body access/size/schema validation, canary friction, eligibility or database access. It performs no console logging/persistence. The only extra response behavior is noncredentialed wildcard CORS for this constant identity-free suppression response, with Vary Origin and Sec-GPC; it does not enable ingestion, return sensitive data or echo arbitrary origin/identity. No Access-Control-Allow-Credentials. OPTIONS still uses existing exact configured-origin lookup and now advertises sec-gpc in allowed headers. Non-GPC paths retain exact-origin/schema/Auth/grant controls. Missing, 0, malformed signals and body/query flags never opt out. Fetch Headers trims transport whitespace; exactness applies to the resulting header value. No server DNT handling added.

Client inspection: `src/lib/analytics/privacy.ts` already suppresses when navigator.globalPrivacyControl=true or navigator.doNotTrack="1", and outside browser context. Discovery uses this shared gate and sends nothing under opt-out. Those files were unchanged. Server privacy defense is not a consent/legal-basis determination or client cross-browser certification.

### Safe live evidence
One synthetic POST with exact Sec-GPC:1, recognized preview Origin and trusted public transport, body `{}`, no account/content identity. HTTP 200 with exactly the disabled response above. No real event envelope, body/query privacy signal or live non-GPC POST was sent. Independent database read-back followed this request. Platform-added execution/request response headers are not reproduced here and do not certify platform-log redaction.

## Independent connected invariants
| Fact | Before work | After deletion/deployment/live GPC |
|---|---|---|
| Global collection / retention | OFF / 180 days | identical |
| Origins | 2 configured/enabled, 2 blocked, 0 pointers/expiry | identical |
| Runners | both prepared/consumed/disabled, enabled=false | identical |
| Runs | v1 aborted/closed 0/2; v2 completed/closed 2/2 | identical |
| Expectations | 4 | 4 |
| Retained events | 2 canary / 0 normal | identical |
| Protected browser table/column drift | 0 | 0 |
| Ingestion/canary/retention boundary drift | 0 | 0 |
| Leads / inquiries / applications | 2 / 0 / 7 | identical |

Read-only counts/state comparisons do not constitute bytewise audit checksums. No audit/data-writing action was performed. Historical inquiry count 1 differs from current 0 before this phase; cause remains unverified, no correction authorized or performed. An initial read-only query used nonexistent preview-prefixed audit table names and failed; corrected query used migration-defined names. No writes resulted.

## Validation
- Full credential-stripped eligible suite: **512 tests / 46 files passed**. Prior 496 comprises 489 retained tests and seven obsolete endpoint-gateway cases explicitly removed with the retired endpoint; 23 new isolated cases yield net +16. The retained v2 SQL source assertion now checks adapter retirement while still asserting v2 SQL never writes v1 audit. All other prior regressions and database forensic tests retained; no new exclusions beyond the existing direct-client exclusion runner.
- Exact header suppression with malformed/oversized bodies and a body getter that throws; zero dependency and console log/error/warn/info/debug/trace calls; missing-Origin and outage suppression; missing/0/malformed forged bearer rejection; verified Auth path; body/query non-bypass; OPTIONS known/unknown origins; repeated suppression does not touch friction; source/config retirement and preserved migrations/ingest.
- First full run: one failure from the obsolete v2 test reading deleted adapter; assertion corrected narrowly, full rerun passed.
- Focused lint on changed gateway and both affected tests: **zero errors/warnings**.
- Automatic preview build: **build OK**, latest observed 2026-11-13T20:05:29Z. No manual project build/typecheck under harness policy.
- No frontend behavior changed, so no new browser/layout checks. H5.4c connected staff acceptance remains historical evidence, not repeated here. No hardware/device claims.
- Residual isolated suite React Router future-flag warnings; no focused lint warnings. Live function inventory enumeration and independently retrieved deployment hash unavailable. Platform latency/log redaction/distributed protection not certified.

## Next-phase readiness / acceptance / rollout and rollback
**Proven:** isolated suppression/no-dependency/no-logging contract, preserved ordinary security regressions, exact endpoint deletion responses, safe live disabled response, unchanged connected aggregate invariants, focused lint/preview compilation.

**Partial:** deployed inventory established per exact target rather than enumerated management list; existing client suppression is source/isolated evidence rather than cross-browser consent certification; count/state audit comparison not bytewise identity-bearing export.

**Unproven / dependencies:** H5.4e needs named legal/product/security/operations owners; legal basis/consent/withdrawal, signed-in identity minimization/export/deletion, indefinite audit retention justification, normal retention schedule verification, budgets/stops, WAF/abuse limitations, alert/SLO/runbook ownership, managed multi-connection load, platform-log redaction and live authenticated nonstaff certification. Historical inquiry discrepancy stays unresolved.

Recommended H5.4e scope is owner decision documentation and approval matrix, with separately authorized evidence work only. Explicit exclusions: collection activation, endpoint recreation, new/rearmed canaries, audit/event/business DML, migration, provider/paid activation, connected load, new telemetry dimensions, personalization/ranking/eligibility/location/auth changes and publish.

Acceptance for future rollout: approved owner policy and retention/identity decisions, privacy tests plus cross-browser record, budget/abuse risk acceptance, separately authorized managed-load/operational redaction evidence, nonstaff denial evidence and bounded staged release/stop plan. All require separate decisions; this phase is not an activation gate pass.

Rollout impact: smaller dormant service surface and privacy defense only; no collection stage enabled. Stop on gate/grant drift, unexpected raw fields/logging or any data difference. Rollback must keep collection OFF/origins blocked, preserve audits and avoid reinstating retired endpoints or removing privacy defense; any further deployment requires separate authorization. No rollback executed.

**Safe to plan H5.4e. NOT safe and NOT authorized to activate preview or production collection.**

## Exact changed/deleted files
Changed/added:
- `supabase/functions/ingest-discovery-events/gateway.ts`
- `src/test/discoveryH54dGateway.test.ts` (new)
- `src/test/discoveryRunnerV2Sql.test.ts`
- `AGENTS.md`
- `roadmap.md`
- `.lovable/h5-3-operations.md`
- `.lovable/home-h5-4-decision-packet.md`
- `.lovable/home-h5-4d-closeout.md` (new)

Deleted:
- `supabase/functions/prepare-discovery-canary/index.ts`
- `supabase/functions/finish-discovery-canary/index.ts`
- `supabase/functions/_shared/canaryRunnerGateway.ts`
- `supabase/functions/_shared/canaryRunnerService.ts`
- `src/test/discoveryRunnerGateway.test.ts`