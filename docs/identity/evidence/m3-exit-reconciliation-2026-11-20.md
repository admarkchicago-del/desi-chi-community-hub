# Prompt 3 exit reconciliation — 2026-11-20 (staging only, code at b856780)

Evidence classes: **SQL** (local PGlite / hosted rollback harness, synthetic), **MOCK** (vitest with mocked or real-SDK + mock-HTTP transport), **UA** (user-assisted: user action + screenshot/report, disposable user 4d9375f8-35de-45cd-acc0-137868397de4; not automated HTTP capture), **PROV** (provider metadata/catalog read, counts only).

Latest disposition: see `m3-final-reconciliation-2026-11-21.md`. Verified staging implementation/testing finished, cleanup complete, unpublished; production exit **CONDITIONAL / NOT PROMOTABLE** on Item5 provider boundary. Historical follow-ups below retain their original evidence scopes.

## New user-assisted results at b856780 (all PASS, UA)
1. Fresh recovery link (same private window) reached existing-authenticator prompt — screenshot.
2. One incorrect TOTP code rejected; no password fields shown.
3. Correct fresh code accepted; password form shown.
4. Cancel with empty password fields; clean `/reset-password` reload stayed closed with the fixed staging reference (blocked).
Normal AAL1 tab sign-out happened at recovery MFA verification, BEFORE Cancel — consistent with the published provider rule that AAL2 verification invalidates lower-AAL sessions. Not a cancellation fault. The prior fresh-link failure (pre-b856780) remains recorded; the exact reproduced verifier-loss path that caused it remains unknown. No further recovery requests needed absent a new defect.

## Rerun this turn (targeted, not full)
- 13 focused account/recovery/SQL files: 256/256 passed (MOCK + SQL).
- Staging preflight OK; preflight self-test pass.

## Finite Prompt 3 exit checklist
| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | One shared normal AuthProvider/client plus an intentional dedicated recovery-only PKCE client (separate storage); profile trigger, profiles.id vs user_id preserved | MET (not literally one client) | SQL, PROV (m3-account-security) |
| 2 | Safe return URLs, exact callback origins, OAuth cancel/error, neutral resend/recovery | MET (MOCK); Google provider calls disabled in staging | MOCK; intentional staging disable |
| 3 | Password sign-in, refresh, logout | MET | UA + PROV (disposable session/AAL metadata) |
| 4 | Recovery: request, link, MFA challenge, wrong code, update, new-password sign-in, used-link replay denied, reload, cancel, fresh-link after fix | MET | UA + MOCK (PKCE/verifier/callback suites) |
| 5 | Recovery cannot be a weaker bypass (signed fresh `recovery` AMR only; generic OTP/forged markers denied) | ARCHITECTURAL / PROVIDER BOUNDARY: app gating tested; provider-native direct endpoints do not enforce app custom 10-minute window; NOT fixed/passed/waived/production-certified | MOCK real-SDK; UA wrong-code |
| 6 | TOTP enrollment / AAL2 persistence / freshness expiry UI | MET | UA + PROV |
| 7 | Server-enforced 10-min step-up, boolean fail-closed, exact action/target/session, replay/stale/future/low assurance, permission removal | MET (synthetic) | SQL hosted rollback 41/41, 15/15, 45/45; local 256 |
| 8 | Session review / sign-out-others | MET (UA, DB count corroboration; no universal JWT-revocation claim) | UA |
| 9 | Preferences, privacy request entry point, table ACLs | MET | UA + SQL ACL 45/45 |
| 10 | Real-session approval replay / forged direct RPC after freshness expiry | PASS (UA + PROV corroboration, 2026-11-21): stale session — require and approve('jobs_renew', fixed target A) denied 42501, zero approval rows; fresh same session — require allowed, approve target A allowed, consume target B denied 42501, consume exact A allowed once, repeat consume denied 42501. Provider ledger: exactly one jobs_renew row for target A {"_job_id":"00000000-0000-4000-8000-000000000003","_days":1}, consumed_at set, consumed_transaction 5364, no target-B row. Proves stale/fresh gate, exact-target binding, single consumption, mismatch denial and replay denial for the mapped jobs_renew approval contract only. NOT proven: actual jobs_renew business-effect execution (never called), provider-direct endpoint enforcement, cross-session cases (not run). Operator cleanup outside this turn: consumed approval row and temporary moderator role deleted; read-back zero approval/role rows for disposable user. Temporary probe route/page/module/tests removed. | User-assisted screenshots + provider ledger read-back |
| 11 | Email/password change, identity linking, factor removal, backup codes, account deletion | INTENTIONALLY DISABLED with explicit reasons; direct provider endpoints not secured by app/SQL | Documented limitation |
| 12 | Passkeys | INTENTIONALLY DISABLED (spec allows) | — |
| 13 | Signup + email confirmation delivery | PASS (UA + supplied PROV): confirmation delivery, link acceptance, confirmation and signed-in access; pre-confirmation sign-in denial NOT independently observed; original setting restored and exact signup-test cleanup verified | PROV settings read |
| 14 | Suspended account | PASS (UA + PROV supplied evidence): in-window sign-in denial and automatic restoration; temporary mutation surface retired | Ban expiry 2026-11-21T00:05:36.947857Z; post-expiry sign-in success; scoped currently_suspended=false. Immediate harness 42501 UI not separately captured; prior probe/MOCK preserved |
| 15 | 32 sensitive-operation mappings unavailable | INTENTIONALLY UNAVAILABLE with reasons (fail closed); enabling is later-phase | Ledger |
| 16 | `accountHubSql.test.ts` | CLOSED for baseline compatibility only, not staging migration replay | Source-journal provenance; local SQL 18/18 at 58a9247 |

### accountHubSql disposition
The previous missing `public.event_orders` setup failure was repaired at 58a9247 using the verbatim read-only source journal. Baseline compatibility 18/18 passed; staging migrations 0000–0026 replay on that baseline is NOT proved by this fixture. Provenance and related-suite 274/274 follow-up remain preserved; no unrelated global-green claim.

## Status (corrected after root review)
Recovery user-assisted acceptance: COMPLETE (items 4, plus UA passes in 3, 6, 8, 9). Focused 256/256 preserved.
Prompt3 implementation/testing finished for the verified staging scope, cleanup complete, staging unpublished. **Production exit: CONDITIONAL / NOT PROMOTABLE** until owner accepts Item5 provider boundary or chooses enforceable provider/control architecture; no implicit waiver. Item13 PASS with pre-confirmation denial not independently observed. Item16 remains baseline compatibility, not staging migration replay proof. Intentional disables (11,12,15) remain unavailable; no Prompt4/rollout.

## Preservation
No Auth writes, emails, settings, cleanup, retained-credential reads, publishing or source/live changes this turn. Disposable account and its rows preserved.

## Follow-up 2026-11-20 — fixture repair and gap investigation
### Item 16 — CLOSED (SQL, local)
Root cause: the remix replaced the source drizzle journal (35 migrations, 0000_jobs_structured_public_search … 0034_reel_poster_submission_guard) with the staging journal; accountHubSql replayed staging 0000 (expects event_orders) instead of the canonical chain defining account_hub_module_summary_v1 (source 0008) and media RPCs (0014–0034). Fix: verbatim read-only copy at src/test/fixtures/source-journal-91319945/ (PROVENANCE.md, SHA256SUMS; source commit 91319945, project b6ea0a2c, no writes). No stubs; authorization logic unchanged. Staging catalog definition of account_hub_module_summary_v1 matches source 0008. Result 18/18. About 20 other discovery/media/saves suites read drizzle/migrations and share this root cause; not repaired in this scope.
### Item 5 — OPEN (provider)
App gating tested (MOCK/UA). Direct provider user/factor/logout/verify endpoints enforce only provider rules (no app 10-minute window). Certification needs genuine-JWT HTTP calls; not performed.
### Item 10 — initial fixed-denial probe (historical; later positive acceptance in table supersedes pending language)
Fresh and stale runs of `/staging/assurance-probe` both PASS per the user's genuine-session assisted report. Fixed calls: summary, require, approve('jobs_renew',{}), consume('jobs_renew',{}), approve(unmapped,{}). No privacy mutation or invented action. This covers fixed denials/server freshness agreement, not successful staff approval/consume binding/replay; that remains synthetic. No mint/impersonation proposed or performed.
### Item 13 — historical proposed setup (superseded by final PASS and cleanup)
Public settings read: signup enabled, mailer_autoconfirm=true. Proposed reversible plan (NOT performed): autoconfirm off; user signs up one new disposable address and confirms by inbox; verify unconfirmed sign-in denied, confirmed allowed; restore autoconfirm=true; delete only that new user.
### Item 14 — PASS (UA + PROV supplied evidence), surface RETIRED — 2026-11-21
The user supplies scoped provider/database evidence: disposable user actively banned until **2026-11-21T00:05:36.947857Z**; sign-in denied during the active window; successful normal sign-in after expiry; scoped DB **currently_suspended=false**. This is UA + supplied PROV corroboration, not automated HTTP/JWT capture or a fresh agent account query. Immediate harness 42501 UI text was not separately captured; do not claim that exact existing-session result independently passed. Prior fresh/stale fixed probe UA PASS and handler/probe MOCK results remain preserved. No universal session-revocation claim.
Cleanup: staging-bound delete_edge_functions deleted only `staging-disposable-ban`; unauthenticated GET returned **404 / NOT_FOUND**, without redirects or credentials. Function directory, suspension client, temporary UI and suspension-specific tests removed; fixed assurance probe retained. Current focused MOCK **7/7**, preflight OK, isolation self-tests **12/12**, automatic build OK; signed-out page visibly retains Run check without suspension controls (no button click/session injected).
No Auth writes, account/factor/credential changes, settings, migration, source/live, publishing or account/data cleanup during retirement. Disposable preserved; retained baseline 1/0/0 not re-queried. Prompt 3 remains PARTIAL/CONDITIONAL: items 13 and 5 open (item 10 later closed, see above). Item 16 remains baseline-only compatibility.
