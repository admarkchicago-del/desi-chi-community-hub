# H5.4b — Isolated production-readiness tests (closeout, 2026-11-08)

Start commit `d9c92fbff8ea07e1df75d7fc173eff499654653e`. Isolated tests, harness and docs only. No migration, deployment, secret/config change, publish, connected query/mutation, live endpoint call, runner rearm, run or event. Collection remains OFF in every connected environment; synthetic enablement exists only inside throwaway in-memory PGlite databases.

## Isolation
All runs use `scripts/media-p0/isolated_run.py`, which strips backend/session/credential variables and excludes every test file that constructs a direct client. Gateway/identity tests use in-process stubs. The client test stubs the sender. Database tests use in-memory PGlite with the full committed migration chain (0000–0027).

## New evidence (41 tests, 3 files + 1 model)
- `src/test/discoveryH54bSql.test.ts` (15): grant drift, concurrency/dedupe, batch, retry, caps, window reset, DB clock bound.
- `src/test/discoveryH54bGateway.test.ts` (23): canary friction, expiry/skew, Auth/DB outage, malformed input, key rotation/identity, redaction, cost model.
- `src/test/discoveryH54bClient.test.ts` (3): client outage/hang/disabled.
- `scripts/discovery/costModel.ts`: pure assumption-driven model.

| Area | Result | Status |
|---|---|---|
| Concurrency/dedupe | 10/50/200 barrier-released attempts of one event_key: exactly 1 row, n-1 duplicates. 10/50/200 distinct events: n rows. Retry of an accepted batch (x3 concurrent): 0 new rows | Partially proven (logic only) |
| Batch limits | 25 accepted; 26 rejected with 0 rows; in-batch repeats counted as duplicates | Proven (isolated) |
| DB caps | Session 200/hour: 199th and 200th accepted, 201st refused; another session stays independent. Verified user 500/hour: 500th accepted, 501st refused; another user stays independent. Rows older than 61 minutes stop counting | Proven (isolated) |
| Canary friction | 60 per minute per isolate: 60 pass, 61st 429, resets at 60s. A second isolate has its own counter | Proven. Limitation documented |
| Expiry/skew | Canary open before expiry, closed at/after; expired never falls through to live and never calls ingest. client_ts +300000ms and -86400000ms accepted, one ms beyond rejected (gateway); DB rejects older than 24h | Proven (isolated) |
| Auth outage | Throw → 503, no ingest, no guessed identity. Rejection → 401, never downgraded to anonymous | Proven (isolated) |
| DB outage | Gateway returns 503. Client drops the batch once, never throws or retries, a hanging sender never blocks tracking, disabled stops sends | Proven (isolated) |
| Malformed input | Invalid JSON, extra key, empty, 26 events, save event → 400; oversized → 413; ingest never called | Proven (isolated) |
| Key rotation | Old and new keys both anonymous during overlap, without calling Auth. Removed/empty key goes to Auth and is rejected. Arbitrary, forged role=anon, prefixed, expired and matching apikey/bearer attacker tokens rejected. Real verified user preserved; public key never yields an identity | Proven (unit); a rotation rehearsal on the managed platform is unproven |
| Grant drift | anon/authenticated have no SELECT/INSERT/UPDATE/DELETE on events, origins, settings, runs, expectations, runner v1/v2. No browser EXECUTE on track/ingest/canary/retention functions. Exact allowlist of browser-executable `discovery_*` functions pinned (readiness, summary and weekly leads, which check staff internally, plus the lexical/normalize search helpers). Ingest/canary functions are SECURITY DEFINER with `public, pg_temp` | Proven (static, isolated chain); connected grant parity was proven in H5.3 and not re-queried |
| Redaction | Thrown Auth/DB/origin errors containing bearer, apikey, user UUID, IP, title, query, session values: no console calls, body keys only `disabled,error`. Success bodies contain only counts | Proven for gateway code. Platform request logs are outside the test |
| Cost model | 1k views, 8 impressions + 0.5 opens, 10% opt-out, batch 25 → 7,650 events/rows (upper bound), 900 invocations. 60 impressions → 3,000 invocations. Alerts at 70/80/90% of an owner-supplied ceiling | Model only; no prices or capacity asserted |

## Failures corrected (test-side only, no production code changed)
1. The first draft counted rows as `service_role`, which RLS shows as zero, so 11 tests failed falsely. Read-back now runs as the database owner.
2. The first draft's grant-drift regex matched the staff-gated readiness RPC. The test now pins the exact intended allowlist instead of asserting none.

## Suite results
- 466 tests across 43 files passed: the previous 425 plus 41 new.
- Focused ESLint on the touched files is clean.
- Automatic build is OK.
- The two existing direct-client Jobs files are excluded as before.

## Limitations
- PGlite is single-connection, so it serializes the barrier-released attempts. This proves statement-level idempotency and cap arithmetic, not managed-Postgres lock contention, throughput, connection limits or cap races under real parallelism. Concurrent cap overshoot by a small margin is plausible on managed Postgres and unmeasured.
- Canary friction is in-memory per isolate. It is not DDoS or bot protection.
- Origin and UA remain spoofable.

## Readiness review for H5.4c–e
- **H5.4b complete:** yes, for isolated scope. It does not establish managed capacity.
- **Remaining gaps and risks:** real-parallel contention and throughput, a platform key-rotation rehearsal, platform log redaction, distributed rate limiting or a WAF, and owner decisions on privacy, identity storage, audit retention, budgets and operators.
- **H5.4c (read-only observability):** needs a migration, so it needs approval. Scope is SLI aggregates only, staff-gated, with no writes. Excludes activation.
- **H5.4d:** removal of the dormant prepare/finish endpoints and server-side `Sec-GPC`, under separate authorization. Must preserve the v1/v2 audits.
- **H5.4e:** owner decisions. These block any rollout stage.
- **Rollout and rollback:** unchanged; nothing is authorized. The rollback path is unchanged (block both origins, global off, preserve audit).
- **Judgment:** safe to plan the next sub-phase. NOT safe to activate collection until H5.4c–e, a managed contention test under separate authorization, and a separate explicit release decision are all satisfied.
