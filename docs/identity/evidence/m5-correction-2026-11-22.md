# Prompt 5 bounded staging correction — 2026-11-22 UTC

## Revision, isolation and scope
- Before: `9e96ff3ce727a063e04fc79e9c0dbfc51960be22` (clean checkout).
- Migration-tool checkpoint: `e6030a8c71907c59c3603233b911dfdd94bd547a`.
- After tested correction/harness: `0c44fc25e5320b90289eae04fd8de13a4db4c136`.
- This evidence/status closeout is a subsequent documentation commit; its full SHA is the enclosing Git revision, reported in chat. No self-referential commit hash is fabricated.
- Approved preflight ran BEFORE migration, then before/after verification: exact approved staging Cloud origin/ref accepted. No source/live access.
- Journal head verified as 0032 before applying the candidate; next additive migration is `drizzle/migrations/0033_p5_suspended_invites_effective_access.sql`.
- Applied ledger readback: 34 entries, newest id 34 / created_at 1795315746815; migration SHA-256 matches the local file: `82fea590e0d314f5ab27a2ce2592338c965aef54994675b259e299b5e8e2246b`.
- Professional activation persisted **false** throughout; the hosted fixture temporarily enables it inside its doomed transaction only. Item 5 **UNRESOLVED / UNACCEPTED**.
- No real staff grants, hosted Auth writes, retained-session/factor changes, delivery, provider changes, deployment, publication, billing/telemetry, Prompt 6 or real-data rehearsal.

## Applied change and preserved contracts
Used the supplied three-function candidate SQL, without changing transfer semantics:
1. `private.identity_invite_accept`: locks entity, invitation and matching membership; suspended membership denies facet AND event invitations without reinstatement, token consumption, authority or audit effects. A separate authorized reinstatement is needed; the test reinstatement is synthetic and rolls back.
2. `private.identity_decide`: explicit `membership_suspended` for eligible facet/event scope; unchanged active-account, known-scope, launch, eligibility, grant, entitlement and current-caller freshness checks.
3. `private.identity_my_access`: recorded role/membership/assignment state is separate from effective decisions, partial effectiveness and stable denial reasons. This is aggregate effective access, not a claim that each individual grant is the source of authority.

No new table or grant. Catalog checked all three functions remain SECURITY DEFINER with empty search_path and ACL `{postgres=X/postgres}`; anon/authenticated execute=false. Public entry-point guards remain unchanged.

| Function | Hosted body MD5 = local migration body MD5 |
| --- | --- |
| identity_invite_accept | 29ebed2ef626adf6085c714a96431c5c |
| identity_decide | 508351fb7e5ed799bf084e6f7ebf50fe |
| identity_my_access | 29727ab00caceb1e458f63bf66e06e4c |
| entity_transfer_core (unchanged 0031 body) | 338c6219ba7b248d6bd6014cb6e2033b |

Only schema/function hashes are recorded, never hashes of credentials or retained identity/session fields.

## Actual tests and environment labels
### Evidence-only follow-up — 2026-11-22 03:12 UTC
- Prior evidence commit: `f66bb94f0844eb30dc30b1ef033093ba5a371284`.
- User independently reports running `scripts/staging/m4_entity_registry_sql.sql` from `e6030a8c71907c59c3603233b911dfdd94bd547a` on the approved hosted database after user approval, obtaining exactly `M4_ENTITY_REGISTRY_ROLLBACK: 146 passed, 0 failed`. Recorded as user-supplied independent hosted corroboration, separately from the agent's earlier supported-runner result; no assumption about the independent runner's role/session. Neither requested nor rerun in this follow-up.
- Approved preflight passed again. Fresh read-only 20-item residue inventory matches every entry in the table below: profiles=2, actors=2, all other row counts=0, professional_enabled=0. No cleanup or other database mutation performed.
- Other suites remain the actual earlier hosted results: correction 29/29, Prompt 5 21/21, Prompt 4 closeout 14/14. They were not rerun in this evidence-only follow-up. Earlier tool responses contain their exact intentional rollback markers.
- Saved local output re-read: final 21-file focused suite 243/243 at 03:11:29 UTC; correction-only 31/31 at 03:09:40 UTC (also included in that full suite, not added again).
- Automatic build was independently observed OK at 03:11:43 UTC in the previous closeout, after all code/test changes. The current observability build log is absent, so no fresh build observation is claimed here; only documentation changed and no manual build ran.
- No new Auth query/write, fixture execution, role grant, delivery, activation, deployment, publication, source/live access or Prompt 6. Prior nonsensitive Auth preservation evidence remains prior evidence, not a new readback.
- Item 5 remains unresolved/unaccepted; hosted genuine signed-in positive paths/second writer, entitlement adapter and real-data rehearsal remain unverified. This corroboration does not remove those blockers or establish production readiness.

Hosted runner confirmed separately with harmless P0001 marker:
`M5_RUNNER_READONLY_MARKER: current_user=postgres, session_user=postgres, service_role_member=t, superuser=f`.
This is the database-owner fixture runner, NOT a genuine authenticated API session and NOT an actual `service_role` invocation.

| Environment / harness | Actual result |
| --- | --- |
| Hosted rollback DB: `scripts/staging/m5_correction_sql.sql` | final C01–C29: **29 passed, 0 failed**; earlier C01–C26 also 26/26 |
| Hosted rollback DB: `scripts/staging/m5_permission_engine_sql.sql` | **21 passed, 0 failed**; H11 expected partial effectiveness updated, not removed |
| Hosted rollback DB: unchanged `scripts/staging/m4_closeout_sql.sql` | **14 passed, 0 failed** |
| Hosted rollback DB: unchanged `scripts/staging/m4_entity_registry_sql.sql` | **146 passed, 0 failed** |
| LOCAL PGlite: `src/test/identityPermissionCorrectionSql.test.ts` | **31 passed**: 29 concrete rules + demonstrated pre-fix suspended-accept failures + residue |
| LOCAL focused Vitest (21 files below) | **243 passed** |
| Approved preflight / self-test | **OK / 12 passed** |
| Automatic build | **build OK**, 2026-11-22T03:09:32Z (after replaceAll compatibility fix) |

Exact deliberate rollback marker prefixes returned with SQLSTATE P0001 / SUPABASE_BAD_REQUEST:
```text
M5_CORRECTION_ROLLBACK: 26 passed, 0 failed {}
M5_CORRECTION_ROLLBACK: 29 passed, 0 failed {}; checks={...all 29 named values true...}
M5_PERMISSION_ENGINE_ROLLBACK: 21 passed, 0 failed {}
M4_CLOSEOUT_ROLLBACK: 14 passed, 0 failed {}
M4_ENTITY_REGISTRY_ROLLBACK: 146 passed, 0 failed
```
The braces with ellipsis above summarize the returned boolean-only detail, not literal raw output. Each named rule and concrete assertion is retained in the harness. A missing/different marker is failure, not accepted rollback evidence. No committed success is inferred from these expected errors.

### Correction coverage
- C01–C05: suspended facet/event acceptance denied 42501, both token hashes/state pending and unused, complete membership/binding/grant/assignment row snapshots and audit count unchanged on denial.
- C06–C08: unrelated entity's owner authority remains allowed; suspended facet and event return `membership_suspended`.
- C09–C12: legitimate event-only acceptance after separate synthetic reinstatement; no facet binding/grant, exact scoped assignment effective, unrelated event/organizer edits denied; replay denied, exactly one acceptance audit.
- C13–C16: recorded owner stays active but partially effective; entitlement unverified, noncaller assurance unavailable, synthetic current caller WITHOUT real session/factor proof gets assurance required. No forged AAL2 is accepted as provider proof.
- C17–C21: suspended roles, exceptions and assignments are recorded but ineffective; quarantine makes all scoped decisions ineligible; unrelated entity unaffected.
- C27–C29: recorded active exception entitlement and freshness denials are ineffective; active assignment freshness denial also ineffective.
- C22–C26: exact shared transfer updates both canonical owners/version; former owner's independent exception grant and active membership retained; independently issued event assignment remains effective; former-owner-issued assignment is revoked; owner bindings end without erasing independent event authority.

The candidate's **65/65 local PGlite** result was supplied by the user; it was not rerun as a 65-case suite here. Our independently executed local correction test is the 31-case suite above. Its local base/Auth/assurance stubs are explicitly labelled; local Auth seed statements were never sent to hosted Cloud. Prior local two-writer race evidence is preserved but not rerun here.

Local harness iterations: initial missing migration filename corrected; pre-fix fixture was restricted to the actual suspension checks because pre-fix code had already consumed the token before the later success step; TypeScript replaceAll target incompatibility changed to split/join. Final tests and automatic build passed. These were test/compatibility fixes, not extra database migrations or provider changes.

### Exact focused regression command
```bash
bunx vitest run \
 src/test/accountAuthLifecycle.test.tsx src/test/accountAuthSafety.test.ts \
 src/test/accountHub.test.tsx src/test/accountHubIsolation.test.tsx src/test/accountHubSql.test.ts \
 src/test/accountNativeContractsSql.test.ts src/test/accountOwnerIntegrationSql.test.ts \
 src/test/accountRecoveryCallbackSdk.test.tsx src/test/accountRecoveryClientIsolation.test.ts \
 src/test/accountRecoveryPkce.test.ts src/test/accountRecoveryVerifierLifecycle.test.tsx \
 src/test/accountSecuritySqlReview.test.ts src/test/accountSensitiveBinding.test.ts \
 src/test/accountSessionCleanup.test.tsx src/test/accountTableAclMigration.test.ts \
 src/test/identityPermissionEngineMigration.test.ts src/test/identityPermissionCorrectionSql.test.ts \
 src/test/newsWorkerAuth.test.ts src/test/stagingAssuranceProbe.test.ts \
 src/test/stagingAssuranceProbePage.test.tsx src/test/stagingTransportGuard.test.ts
bash scripts/staging/preflight.sh
python3 scripts/staging/preflight_selftest.py
```
20 prior files passed 212/212; adding the expanded correction file yielded 21 files / 243 tests. After the compatibility-only change, correction 31/31 and the full 21-file / 243-test command both passed again (final full run 03:11:29 UTC); automatic build OK. No manually invoked app build/typecheck.

## Residue and Auth preservation (nonsensitive counts only)
Pre-migration baseline: entities/members/bindings/grants/assignments/invitations/identity audit/businesses/organizers/events/roles=0; profiles=2, actors=2, professional=false.
Complete inventory below was captured after the three original harness reruns, immediately before the final expanded 29-case hosted correction run, and again after it. It is not retroactively described as the complete pre-first-run inventory. The three original suites each produced their expected forced rollback marker.

| Item | Complete pre-final-run | After final run |
| --- | ---: | ---: |
| entities | 0 | 0 |
| members | 0 | 0 |
| bindings | 0 | 0 |
| grants | 0 | 0 |
| assignments | 0 | 0 |
| mapping_exceptions | 0 | 0 |
| mapping_journal | 0 | 0 |
| invitations | 0 | 0 |
| identity_audit | 0 | 0 |
| invite_sink | 0 | 0 |
| businesses | 0 | 0 |
| organizers | 0 | 0 |
| events | 0 | 0 |
| profiles | 2 | 2 |
| roles | 0 | 0 |
| actors (intended prior profile backfill) | 2 | 2 |
| approvals | 0 | 0 |
| admin_audit | 0 | 0 |
| ownership_events | 0 | 0 |
| professional_enabled | 0 | 0 |

Auth count baseline/final: users 2/2; identities 3/3; sessions 2/2; factors 1/1. Excluding the authorized disposable: retained users 1/1; retained sessions 0/0; retained factors 0/0. No Auth inventories, security-field hashes, tokens or session identifiers queried/exported for preservation. Counts are not proof of credential equality. The retained absent session predates this task and is not recreated or attributed to it.
The exact disposable recipient's verified email was read only inside the rollback fixture to exercise canonical matching; never exported or included in evidence. No retained-user email read. No cleanup mutation needed: every fixture rolled back. Sequence counters can advance on rolled-back inserts; zero row residue does not claim sequence equality.

## Changed paths / portability / fail-closed rollback
- New applied 0033 migration and tool-generated journal/snapshot.
- `scripts/staging/m5_correction_sql.sql` (staging-only hosted harness).
- `scripts/staging/m5_permission_engine_sql.sql` (only H11 expectation updated).
- `src/test/identityPermissionCorrectionSql.test.ts` (LOCAL-only synthetic fixtures).
- roadmap, implementation status and this evidence.
No application UI, worker deployment, native permission adapter or transfer function changed.
For a separately authorized future promotion, re-author reviewed portable SQL as a new migration in that environment; never copy the staging journal/snapshot or local fixtures/test sink. No promotion done or authorized here.
Rollback remains fail closed: keep professional flag OFF and preserve suspension denial/Prompt 3 guards. Do NOT restore 0032 invitation reactivation or recorded-state-only reporting. Any future reversal requires a reviewed additive migration, never restoring browser execute grants or enabling features.

## Readiness review / remaining blockers
Bounded correction is verified by hosted rollback DB fixtures and local rules. Overall Prompt 5 remains **NOT PROMOTABLE**, not production-ready.
- Item 5 provider-direct freshness boundary remains unresolved/unaccepted; this correction does not address it.
- Genuine hosted signed-in positive invitation/role/transfer checks need supported current sessions and separately authorized role conditions; no real staff grants or Auth changes allowed in this task.
- Hosted independent second-writer race remains blocked; prior distinct local two-session result is not hosted proof.
- Entitlement integration, real-data rehearsal and production rollout remain deferred; invitation delivery intentionally disabled, no customer editor/UI or Prompt 6 adapters.
- Next permissible scope is only separately authorized staging verification with these boundaries intact; no automatic next-phase activation. Acceptance requires exact scope/session/action tests, effective denials after revocation, concurrent integrity, safe count/residue readback and clean preflight/build. Stop on unexpected state; leave professional off; rollback fixtures only. Not safe to promote or activate professional access.
