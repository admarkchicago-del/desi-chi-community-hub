# H5.4a — Discovery Measurement Production-Readiness Decision Packet (documentation only)

Status 2026-11-08: approved packet recorded. No activation, migration, deployment, runner, event, data write or publish occurred. Every later sub-phase and any rollout needs separate explicit authorization.

Starting point: commit `72fc64ac`. Rollout is **NOT authorized** by this plan. Nothing here activates collection, rearms runners, writes data, migrates, deploys or publishes.

Read-only planning check (2026-11-08): normal events 0, canary events 2; leads/inquiries/applications 2/1/7.

## 1. Controls and evidence inventory

**Proven (connected and isolated evidence)**
- One browser entry point (`ingest-discovery-events`). It matches the exact Origin and echoes CORS only for that match. Missing or lookalike origins get 403.
- Strict v1 envelope: at most 25 events, only impression/open, no unknown keys, UUID/enum/time bounds checked.
- Identity comes from Auth verification. The user id in the payload is never trusted. Arbitrary bearer tokens are rejected, and the anonymous legacy JWT transport is handled correctly (fixed after the v1 401).
- Service-only ingestion function with pinned `public, pg_temp`. Browser roles have no SELECT/INSERT on events and no EXECUTE on `discovery_track_v1`. The CHECK constraint is validated.
- Canonical eligibility and dedupe. A duplicate creates no new row and an unexpected event is rejected (v2, 2/2).
- Global switch OFF and both origins blocked, with null pointers. Canary rows are kept out of summaries.
- Both runners are consumed and permanently disabled. The temporary runner UI is removed.

**Partially proven**
- Rate limits and abuse friction: tested in isolation only. They are per-isolate and in-memory, not distributed.
- GPC/DNT suppression: unit and browser-intercepted tests only. Not tested on real devices or browsers.
- 180-day retention: the function exists, but its schedule and deletion of normal rows are unproven under load. Canary rows are excluded from retention.
- Expiry at both the Edge and the database: isolated plus one connected run.

**Unproven**
- Multi-connection concurrency and capacity, database contention, cost ceilings.
- A procedure for rotating the public key.
- Consent, legal basis, export/deletion handling for verified-identity rows.
- Alerting, SLOs, named owners, a rehearsed kill switch.
- Cryptographic provenance (impossible with Origin/UA alone). Bot/DDoS resistance.

## 2. Data flow and classification
```text
browser (measurement.ts: GPC/DNT gate, 50%/1s impression, page-view dedupe, UUID request id, tab sessionStorage)
  -> ingest-discovery-events (Origin exact, schema, Auth verify -> user_id|null, friction)
  -> service-only SECURITY DEFINER ingest (revalidate, eligibility, dedupe, rate limit, gates, canary expectations)
  -> discovery_events_v1 (normal | canary_run_id audit-only)
  -> admin-only aggregates / readiness RPC
```
| Field | Class | Notes |
|---|---|---|
| user_id (verified) | Personal (pseudonymous) | Signed-in only. Needs a deletion/export policy |
| session/page-view/request UUIDs | Pseudonymous device-linked | Tab-scoped. Never cross-tab |
| entity module+id | Public content reference | Eligibility checked |
| surface (home_rail etc.), event_name | Non-personal | Enum |
| client/server timestamps | Behavioural | Bounded skew |
| location scope | Coarse (city/state of the surface) | No coordinates or IP stored |
| query text/titles | Not collected | Stopped in H5/H5.1. The legacy `search_events` (separate) still exists and is out of scope |
| UA/IP | Not stored | UA is heuristic only |
| canary rows | Audit-only | Retained indefinitely by decision. Excluded from summaries and retention |

## 3. Privacy and consent (decisions that need an owner)
- Signed-out users: anonymous rows only. Signed-in users: verified identity is attached. **Decision needed:** should signed-in rows store user_id, a hashed id, or nothing until there is consent?
- GPC/DNT is a hard suppress on the client. **Proposal:** the server also honours a `Sec-GPC` header; this needs design work.
- Consent banner and withdrawal (stop now, plus delete past rows): product/legal owner.
- Minimization: keep the enum-only contract and add no free text.
- Retention: 180 days for normal rows. Audit rows are retained indefinitely, which needs an explicit written justification and an owner.
- Access/export/deletion: add a self-service export/delete path keyed by user_id. It must be designed before production.
- Internal access: admins see aggregates only. Raw rows are service-only, and a review of who holds service access is required.
- Legal basis by jurisdiction (US states such as CCPA/CPRA; EU visitors): legal owner.

## 4. Capacity and reliability test plan (non-production first)
1. Isolated PGlite/local Postgres load: concurrent ingests (10/50/200 workers), dedupe races, rate-limit correctness, lock contention on the canary ledger.
2. Local Deno Edge harness with intercepted Auth: batch limits, timeouts, retries plus idempotency, Auth outage (fail closed, no identity guessing), DB outage (client drops silently, user actions never blocked).
3. Expiry/clock-skew fuzzing.
4. Cost model: invocations per 1k page views at batch 25. Set ceilings and stop thresholds at 70/80/90%.
5. Any connected load test needs separate authorization and a non-production project. Not proposed here.

## 5. Threat model
- Spoofable Origin/UA: these are recognition, not authorization. Accept that rows can be forged within the schema. Mitigate with eligibility checks, dedupe, rate caps, and anomaly alerts.
- Public-key rotation: the trusted key set must update without accepting arbitrary bearers. Document and test both the old and new keys.
- Arbitrary or expired bearer tokens: rejected (regression tests exist).
- Direct DB grants: add a grant regression to CI. Alert on any grant drift.
- Replay/duplication: page-view-keyed dedupe plus request UUIDs.
- Bots/DDoS: per-isolate friction only. Production would need a platform/WAF layer (a decision, possibly a cost).
- Logging/redaction: no tokens, user ids, IPs or entity titles in logs. Add a log-redaction test.
- Residual surface: `prepare-/finish-discovery-canary` are still deployed and fail closed. **Recommend removing them** under a separate authorization.
- Incident response: block both origins, then turn the global switch off, then preserve audit, then investigate read-only.

## 6. Monitoring and operations
- SLIs: ingest 2xx/4xx/5xx ratio, p95 latency, rejection reasons, dedupe rate, rows/day, rate-limit hits, Auth-verify failures, grant drift, retention job success.
- Proposed SLOs: ingest availability 99% (best-effort telemetry); p95 under 500ms; zero PII-field violations.
- Alerts: 5xx over 2% for 10 minutes; rejects over 20%; rows/day over 3x baseline; any grant change; retention failure; budget at 70/80/90%.
- Dashboard: admin-only readiness page extension (read-only).
- Owners: product owner, measurement operator, security on-call. **All unnamed — a decision is needed.**
- Runbooks: kill switch, key rotation, incident, deletion request. Kill switch rehearsal in non-production only.

## 7. Staged rollout (NOT authorized)
| Stage | Gate to enter | Stop/rollback trigger |
|---|---|---|
| S0 non-prod verification | H5.4 sub-phases approved | Any test failure |
| S1 preview-only, internal staff, capped rows/day, ≤7 days | Separate explicit release decision plus acceptance matrix | Any alert in §6, PII, normal/audit mixing |
| S2 production 5% capped | S1 report approved | Same, plus budget/abuse |
| S3 production 100% | S2 report approved | Same |

Rollback steps: block both origins, global switch off, verify pointers and gates, preserve rows, revert code only with approval.

## 8. Acceptance matrix (for a later release decision)
| Item | Evidence | Owner |
|---|---|---|
| Privacy/consent/retention policy | Signed document | Legal/product |
| Signed-in identity storage choice | Decision record | Product/legal |
| GPC/DNT, client and server | Tests plus a manual cross-browser record | Engineering |
| Capacity at target load | §4 report | Engineering |
| Key rotation | Rehearsal log | Engineering |
| Abuse limitations accepted | Signed risk acceptance | Security |
| Alerts/dashboard live, owners named | Screenshots plus roster | Ops |
| Kill switch rehearsed | Non-prod log | Ops |
| Grant/redaction regressions in CI | Test run | Engineering |
| Business counts unaffected | Read-only diff | Engineering |

## 9. Work breakdown (each step needs approval; none activates collection)
- **H5.4a, docs only:** this packet as `.lovable/home-h5-4-decision-packet.md`. Reconcile stale H5.3 language. Update `roadmap.md`. **This can be done safely after review.**
- **H5.4b, isolated tests only:** concurrency/dedupe/rate-limit/expiry load tests in PGlite; Edge harness for outages, key rotation and log redaction; grant-drift test.
- **H5.4c, read-only admin observability:** extend the readiness RPC/UI with SLI aggregates. This needs a migration, so separate approval.
- **H5.4d, separate authorization:** delete the dormant prepare/finish endpoints; server-side `Sec-GPC`.
- **H5.4e, owner decisions:** privacy, identity storage, retention of audit rows, budgets, owners, WAF.
- Dependencies: H5.4e blocks any S1. H5.4b informs the capacity limits.
- Exclusions: activation, origin opening, runners, new event types, ranking/personalization/eligibility/location changes, publishing, paid services.
- Risks: forged-but-valid rows; per-isolate limits; an indefinitely retained audit row holds a verified identity.

## 10. Judgment
- **Completed without activation:** H5.4a (docs), H5.4b (isolated tests); H5.4c implementation/isolated gates and primary-agent connected staff acceptance complete for approved scope (see below). Live authenticated nonstaff session certification is not claimed.
- **H5.4d approved and implemented:** exact endpoint retirement and server Sec-GPC only; see superseding results below. H5.4e still requires named owner decisions.
- **Unsafe now:** any collection (preview or production), opening origins, rearming, connected load tests, publishing.

## Stale or contradictory language found
- `.lovable/home-h5-3-closeout.md`: the retired runner URL and pre-click recommendations already sit under headings labelled historical/superseded and below the authoritative superseding section; reconciled by reference here rather than rewriting retained history.
- `roadmap.md` line 40 is accurate. `AGENTS.md` canary rule is accurate. The operations doc correctly says the endpoints remain deployed, which is a residual surface (see §5).

## Files likely involved (later sub-phases)
- Docs: `.lovable/home-h5-4-decision-packet.md` (new), `.lovable/home-h5-3-closeout.md`, `.lovable/h5-3-operations.md`, `roadmap.md`, `AGENTS.md` (only if a rule changes).
- Code under review (no edits in H5.4a): `supabase/functions/ingest-discovery-events`, `prepare-discovery-canary`, `finish-discovery-canary`, `_shared`; `src/lib/discovery/measurement.ts`, `src/lib/analytics/privacy.ts`; admin Discovery Measurement page.
- Tests: `discoveryH52Gateway`, `discoveryH53Gateway`, `discoveryH53Sql`, `discoveryAnonymousTransport`, `discoveryMeasurementSql`, `discoveryH51`, `discoveryImpression`, `discoveryRunnerV2Sql`, fixture `h5Canonical.sql`.

## H5.4b results (2026-11-08)
Isolated tests only; see `.lovable/home-h5-4b-closeout.md`. 41 new tests; full credential-stripped suite 466/43 passed; lint clean; build OK; no production code changed.

Moved to **proven (isolated):** batch limits, DB session and user caps at their boundaries, window reset, canary friction boundaries, expiry/skew boundaries, Auth/DB outage fail-closed paths, client best-effort under outage, malformed-input rejection, key-rotation overlap/removal, arbitrary/forged bearer rejection, a static grant-drift allowlist, and gateway redaction.

Still **partially proven:** concurrency. PGlite serializes the attempts, so contention and throughput on managed Postgres are unmeasured.

Still **unproven:** a platform key-rotation rehearsal, platform log redaction, distributed abuse protection, owner decisions and costs.

The decision is unchanged: safe to plan H5.4c–e, NOT safe to activate.

## H5.4c results (2026-11-13; supersedes pending-migration language above)
Separate approval authorized only additive read-only monitoring. Applied `0029_discovery_operational_monitoring_v1`; existing page now reads strict staff-gated aggregates, not origin/run identifiers. No activation, runner actions, event/config/business writes, Edge deployments or publish.

**Proven:** 496 isolated tests/46 files, including 17 new H5.4c tests; exact browser grant allowlist extended only for the read-only RPC. Full current migration chain executes in PGlite, including synthetic prerequisites added for the prior 0028 security-policy migration. Desktop/390 fixture checks passed all ten loading/zero/populated/denied/failed cases; focused lint clean, automatic preview build OK. Connected read-back confirms installed function/path/grants and unchanged collection/audit baseline.

**Connected staff acceptance — complete:** the primary agent reported successful loading of `/admin/discovery-measurement` through the existing signed-in staff preview session. Strict UI parsing verifies connected output against the field allowlist. Visible values: collection OFF; retention 180 days; 2 configured/enabled origins, both blocked, 0 open/pointers; normal 1h/24h/7d/all-time all 0, latest None; 2 retained canary events; 2 runners configured/consumed/disabled, 0 enabled; overdue normal 0; browser table and ingestion/canary boundary drift both 0; service ingestion permission present. Latency/errors are unavailable; log redaction/distributed limiting not certified. No raw UUID appeared in page text and no activation/enable/rearm/delete/deploy/resume controls were present.

Desktop innerWidth 1173, body/document client widths 1158/1158 and scroll widths 1158/1158; mobile 390×844 client widths 375/375 and scroll widths 375/375. Neither check had horizontal overflow; both connected browser consoles had zero warnings/errors.

Independent database verification after UI acceptance confirmed OFF/180 days, 2/2 origins blocked/null pointers, both runners consumed/disabled, 2 canary/0 normal events, zero protected table grant drift and zero unvalidated event constraints. Function is STABLE SECURITY DEFINER with exact `search_path=public, pg_temp`; PUBLIC/anon/service_role EXECUTE false, authenticated true.

**Partially proven:** connected authorization across identities. Connected staff output is now verified; anonymous denial is catalog-proven. No live authenticated nonstaff session was available or substituted. Exact-migration isolated staff/nonstaff tests already pass, but live nonstaff session certification remains an explicit residual evidence gap.

**Baseline discrepancy:** current leads/inquiries/applications remain **2/0/7**, as before and after implementation, not historical 2/1/7. The inquiry difference predates H5.4c and remains unresolved; H5.4c neither caused nor corrected it. Global OFF, 180 days, both origins blocked/null, consumed disabled runners, 2 canary/0 normal events and zero browser table drift remain unchanged.

**Unproven:** live authenticated nonstaff session certification, platform latency/error/log metrics, distributed limits, managed concurrency/capacity, scheduled retention, owners/privacy/budgets. Monitoring reports unavailable/not certified rather than health or zero for these SLIs.

**Judgment:** H5.4c implementation and connected staff acceptance are complete for approved scope. Safe to plan H5.4d/H5.4e; H5.4d requires separate authorization and H5.4e owner/privacy/budget decisions remain unresolved and block rollout. **NOT safe and NOT authorized to activate production or preview collection.** See `.lovable/home-h5-4c-closeout.md` for field allowlist, evidence, acceptance limits and rollback conditions.

Acceptance evidence above was supplied by the primary agent on 2026-11-13. Documentation-only closeout from `2b943e8c3a5441ce29a7fd249e8e05d0e16fee9d`: only this packet, the H5.4c closeout and roadmap changed. No connected checks, application/SQL/test changes, deployment or publish occurred in this closeout; no test rerun was needed or performed.

## H5.4d results (2026-11-13; supersedes endpoint/privacy proposals above)
Separate explicit approval authorized deletion of only `prepare-discovery-canary` and `finish-discovery-canary` and change/deployment of only `ingest-discovery-events`. No migration, database mutation, activation or frontend publish. Endpoint source/helper removal prevents auto-recreation; historical database migrations, forensic functions and audits remain intact.

**Proven:** exact targets executed safe GET before removal (405) and returned NOT_FOUND/404 afterward; deletion tool confirms both names. Ingestion deployed with recorded submitted-source hash. Exact POST Sec-GPC: 1 returns only disabled=true and three zero counts, before dependency calls/body parsing/logging. Safe synthetic public-transport live POST returned this exact 200 response. Strict non-GPC security and CORS regression tests retained; no live non-GPC POST performed. Pre/post read-only aggregate invariants remain OFF/180, both origins blocked/null, consumed disabled runners, v1 aborted 0/2 and v2 completed 2/2, four expectations, two canary/zero normal events, zero protected grant drift, authoritative counts 2/0/7.

**Partially proven:** available tools do not enumerate the management deployed-function inventory; endpoint-specific HTTP evidence and exact deletion/deploy results establish the requested target states, not a full project inventory comparison. Client GPC/DNT suppression remains unchanged; server adds only exact Sec-GPC, not server DNT. Standards header whitespace normalization follows Fetch Headers; body/query fields are never signals.

**Unproven/deferred:** consent/legal basis, identity storage/export/deletion, indefinite audit retention justification, scheduled normal retention, named owners/alerts, budgets, WAF/distributed abuse controls, managed multi-connection load, platform-log redaction and live authenticated nonstaff certification. Privacy suppression is defense in depth, not consent-policy completion.

**Judgment and next phase:** safe to plan H5.4e decisions only. Acceptance requires signed owner policy/risk/budget records and separately authorized missing evidence work. No preview/production collection activation is safe or authorized. Rollback must keep suppression and closed gates, preserve audits and never recreate retired endpoints; any code rollback/deployment requires a separate decision. Full checks and exact files are in `.lovable/home-h5-4d-closeout.md`.

## H5.4e link (2026-11-13)
Governance and owner items in this packet (§3 privacy/consent owners, §6 owners/alerts/budget, WAF, audit retention) are **superseded by the D1–D16 matrix** in `.lovable/home-h5-4e-decision-packet.md` (PROPOSED, NOT APPROVED). Historical facts above are unchanged. Collection remains OFF and unauthorized.
