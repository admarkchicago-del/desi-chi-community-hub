# H5.4 — Discovery Measurement Production-Readiness Decision Packet (plan only)

Starting point: commit `72fc64ac`. Rollout is **NOT authorized** by this plan. Nothing here activates collection, rearms runners, writes data, migrates, deploys or publishes.

Read-only check this turn: normal events 0, canary events 2; leads/inquiries/applications 2/1/7.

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
- **Safe next, without activation:** H5.4a (docs), H5.4b (isolated tests).
- **Needs separate approval:** H5.4c and H5.4d.
- **Unsafe now:** any collection (preview or production), opening origins, rearming, connected load tests, publishing.

## Stale or contradictory language found
- `.lovable/home-h5-3-closeout.md`: line 41 still lists the retired runner URL as a handoff. Lines 48 and 70 still say "execute v2 click" / "only after a successful canary". They sit under the superseding header, but should be marked historical inline.
- `roadmap.md` line 40 is accurate. `AGENTS.md` canary rule is accurate. The operations doc correctly says the endpoints remain deployed, which is a residual surface (see §5).

## Files likely involved (later sub-phases)
- Docs: `.lovable/home-h5-4-decision-packet.md` (new), `.lovable/home-h5-3-closeout.md`, `.lovable/h5-3-operations.md`, `roadmap.md`, `AGENTS.md` (only if a rule changes).
- Code under review (no edits in H5.4a): `supabase/functions/ingest-discovery-events`, `prepare-discovery-canary`, `finish-discovery-canary`, `_shared`; `src/lib/discovery/measurement.ts`, `src/lib/analytics/privacy.ts`; admin Discovery Measurement page.
- Tests: `discoveryH52Gateway`, `discoveryH53Gateway`, `discoveryH53Sql`, `discoveryAnonymousTransport`, `discoveryMeasurementSql`, `discoveryH51`, `discoveryImpression`, `discoveryRunnerV2Sql`, fixture `h5Canonical.sql`.
