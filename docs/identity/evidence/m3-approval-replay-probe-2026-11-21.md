# Temporary approval/replay probe — prepared, NOT executed

Base: `f5796fdc4bc2e3427e8a86d370060292401280e0`. Staging only; no migrations, database writes, Auth writes/settings, role grants, cleanup, Edge deployment or publication this turn. Live/source untouched. Disposable and retained accounts preserved without credential reads.

Route: https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app/staging/approval-replay-probe

## Read-only catalog verification

Current staging `pg_get_functiondef`/privilege inspection confirms authenticated EXECUTE on summary, require, approve and consume. Approve requires mapped action, fresh assurance, staff role (including moderator), canonical target; it expires older unconsumed same-session/action/target approvals under an advisory lock and creates one two-minute approval. Consume is directly executable: it requires freshness and consumes exactly one unexpired caller/session/action/target approval, setting consumed transaction. Its standalone use DOES NOT authorize a later business transaction. No grants were changed. Internal target helper remains non-executable by authenticated.

Mapping definition includes `jobs_renew` → jobs/job_moderation_logs. Canonical arguments are `_job_id uuid, _days integer DEFAULT NULL`. A direct read-only invocation of the internal mapping helper was denied (42501); catalog definition inspection supplied the mapping without relaxing ACLs.

Fixed action `jobs_renew`; A = `{ "_job_id": "00000000-0000-4000-8000-000000000003", "_days": 1 }`; B differs only in final job ID digit `4`. No arbitrary inputs. No call to the actual `jobs_renew` function or any business operation.

## Exact user-triggered calls

Both modes verify normal-client getUser/getClaims identity against the exact disposable user, exact preview origin and configured staging backend. Session binding is compared in operation memory only; never rendered/logged/persisted. No managed session or impersonation is used.

- Stale: summary must report `fresh_mfa=false`; require must deny 42501; approve(action,A) must deny 42501. If summary is fresh, no approval attempt. If require unexpectedly allows, stop before approval. If approve unexpectedly allows or its commit is uncertain, stop WITHOUT trying consume/cleanup and require operator review.
- Positive: summary must report `fresh_mfa=true`; require allowed; approve(action,A) returns a valid UUID (discarded, never displayed); consume(action,B) denies 42501; consume(action,A) allowed with void/null result; repeat consume(action,A) denies 42501.
- Stop on any unexpected result, identity/session replacement or page invalidation. No retries. An uncertain/unconsumed approval persists only a nonsensitive tab-local safety latch across remount/reload; no approval/session identifier is stored. Successful runs clear the latch after exact consume. Use one tab; never bypass the review latch by opening another tab. Operator cleanup is separately reviewed, not implemented here.
- Ordinary repeat runs create exactly one approval per run and consume it once. SQLSTATE is sanitized to five uppercase alphanumeric characters; raw errors/responses never enter reports. Summary retains only the fresh boolean.

## Verification

- New mock/unit contract tests: 19/19.
- New isolated page tests: 4/4 (route, fixed controls/no arbitrary input, exact-user gate, no automatic calls, double-click guard, safe rendering, persistent review latch).
- Existing assurance tests: 5/5 + 2/2.
- Total focused: **30/30 across 4 files**.
- Preflight PASS; isolation self-tests **12/12**.
- Automatic build **OK**, latest checked 2026-11-21T01:04:44Z; no manual build/typecheck run under harness policy.
- Local Playwright: exact route renders staging heading, localhost rejected, mutation buttons absent; external requests aborted, no genuine session used. Screenshot reviewed. This is gate evidence only, NOT genuine-session acceptance.

## Readiness / next step

Item10 positive genuine-session approval/target/replay remains PENDING. After the separately reviewed temporary moderator grant, use the disposable user's normal sign-in in staging: click “Check without recent verification” after freshness expires, record safe results; verify authenticator through Account & security, return within ten minutes and click “Run exact approval and replay check” once. No role grant is performed by this page or this turn. Unexpected approval outcome requires operator review before repeat testing.

Prompt3 remains PARTIAL/CONDITIONAL. Item13 confirmation and item5 direct-provider limitation remain open; this page does not certify provider recovery windows, business transaction binding, cross-action/session replay or any untested boundary. Safe to conduct the bounded user-triggered probe after role/session readiness, not safe to declare full exit/promotion. Rollback removes this temporary page/module/tests and route; any server approval cleanup or role restoration requires separately authorized scoped handling. Do not publish or start Prompt4.

## Files

`src/App.tsx`; `src/lib/staging/approvalReplayProbe.ts`; `src/lib/staging/AGENTS.md`; `src/pages/staging/ApprovalReplayProbe.tsx`; `src/test/stagingApprovalReplayProbe.test.ts`; `src/test/stagingApprovalReplayProbePage.test.tsx`; `roadmap.md`; this evidence document.
## Result and cleanup (2026-11-21)

Item 10 PASS (UA + PROV corroboration, 2026-11-21): stale session — require and approve('jobs_renew', fixed target A) denied 42501, zero approval rows; fresh same session — require allowed, approve target A allowed, consume target B denied 42501, consume exact A allowed once, repeat consume denied 42501. Provider ledger: exactly one jobs_renew row for target A {"_job_id":"00000000-0000-4000-8000-000000000003","_days":1}, consumed_at set, consumed_transaction 5364, no target-B row. Proves stale/fresh gate, exact-target binding, single consumption, mismatch denial and replay denial for the mapped jobs_renew approval contract only. NOT proven: actual jobs_renew business-effect execution (never called), provider-direct endpoint enforcement, cross-session cases (not run). Operator cleanup outside this turn: consumed approval row and temporary moderator role deleted; read-back zero approval/role rows for disposable user. Temporary probe route/page/module/tests removed.
