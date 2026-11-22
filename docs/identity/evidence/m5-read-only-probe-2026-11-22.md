# M5 user-triggered read-only probe — 2026-11-22 UTC

Starting SHA: `1dc1c92d09d501444374ffc6488873286788dfee`. Migration baseline 0033 unchanged. Staging-only frontend/test/documentation work; no hosted queries, mutations, deployments or bridge retries in this task.

## Operator-reported assurance observation (03:57 UTC)
The operator personally ran the existing `/staging/assurance-probe` in Opera and reported:
- Recent authenticator verification: **no**.
- All four checks **PASS**, each expected denial with SQLSTATE **42501**: server freshness agrees with the page; nonstaff protected approval creation; consumption of absent approval; unreviewed action.

These are **operator-reported only**, not independently captured HTTP/provider/session evidence. The previous bridge was unavailable. No identity, email, token, MFA code or session identifier is recorded. This report does not establish fresh MFA, positive staff authority or an M5 API result.

## Separate read-only M5 check
Existing URL: `https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app/staging/assurance-probe`.
Button: **Run M5 read-only checks**. The original **Run check** and its five fixed calls/four assertions remain unchanged.

The M5 button makes no automatic calls on mount. It first checks the exact approved preview origin and staging backend configuration, then verifies the designated disposable account via provider `getUser`. It repeats identity checks before/after each fixed read. No token/claims access, raw payload display, arbitrary parameters, staff grants, invitations, flags, approvals, fixtures or Auth changes are implemented. Output is ephemeral component state with only fixed labels and optional sanitized SQLSTATE; there is no persistence/export.

Fixed RPCs:
1. `identity_my_access_v1()` — 0033 caller-scoped STABLE read. Requires `professional_enabled === false`, arrays for roles/exceptions/assignments, valid scope identities privately, and recorded-state/effective-decision separation. Every returned authority must be ineffective with `launch_disabled` under the preserved OFF flag. Empty arrays are a legitimate read result, **not coverage of populated quarantine/entitlement/freshness cases**.
2. `identity_decision_v1(...)` — fixed `team.invite`, organizer scope, one fixed absent synthetic scope identifier from code; no fixture is created. Capability/scope are supported in 0032 and 0033 checks launch state before scope existence. Requires exactly `allowed === false` and `reason === 'launch_disabled'`; an HTTP success or unrelated denial is insufficient. This is a professional-launch denial, not proof of ownership, scope eligibility, freshness, entitlement or a valid invitation.

**Bootstrap is deliberately OMITTED.** `identity_bootstrap_v1` calls `private.identity_bootstrap`, which calls `private.actor_ensure_profile` (0032 lines 403–405). It can insert an actor even though existing actors may make a particular execution idempotent. No call is permitted in this no-write scope, and no alternative synthetic bootstrap is presented as genuine evidence.

Unexpected response, flag ON, another identity or error stops the run; there is no retry/fallback. M5 checks remain read-only even if server behavior is unexpected. The original assurance probe is separate and was not expanded.

## Validation and pending evidence
- Approved staging preflight **PASS** before editing and after tests. Isolation self-tests **12/12**.
- Final Vitest run **6 files / 70 tests PASS**: stagingM5ReadProbe **21**, stagingAssuranceProbe **5**, stagingAssuranceProbePage **3**, stagingTransportGuard **4**, identityPermissionEngineMigration **6**, identityPermissionCorrectionSql **31**. These are LOCAL mocks/static checks/PGlite fixtures, not genuine hosted session results. The PGlite Auth fixtures remained local; no hosted DB runner was used.
- LOCAL Playwright at 1280×1800 and 390×844: M5 button displayed, click on localhost correctly blocked before Auth/RPC by exact origin gate; screenshots inspected, mobile horizontal overflow false, runtime error count zero. External network requests were aborted. No signed-out browser is substituted for genuine session acceptance.
- Automatic preview build log **build OK at 2026-11-22T03:59:40Z** after application/test edits; no manual build/typecheck. Hosted build status at this point still describes the older committed SHA/run (03:36:15Z), not these uncommitted edits. One diagnostics invocation without its required run ID returned CLI usage error; not a compiler failure or evidence of a new hosted build.
- Whitespace check PASS. No bridge retry or previous hosted harness replay.

**Genuine signed-in M5 operator results are still PENDING.** All automated evidence above is local. Existing reported assurance results are explicitly operator-reported only.

Expected copyable M5 lines after a successful operator run:
```text
OMITTED — Bootstrap can create a profile actor; not called.
PASS — My access: valid caller-scoped response; professional access off.
PASS — Fixed professional decision: denied with launch_disabled.
```
If a blocked/FAIL label appears, copy only that sanitized label and stop; do not share account screenshots, credentials or request headers.

## Preservation and readiness
No backend/fixture/role/Auth/provider mutation or delivery occurred; no cleanup writes are needed. No fresh database residue/count verification is claimed because this task performs no hosted database reads. Professional activation has not been toggled; its last verified state is OFF, with current caller read-back pending. No source/live access, publication, deployment, professional screens or Prompt 6.

Remaining dependencies: operator M5 read results; bootstrap separately authorized outside read-only scope; genuine fresh exact-action staff/transfer paths with legitimate second actor and bounded cleanup; hosted two-writer proof; entitlement adapter; real-data rehearsal. Item 5 remains unresolved/unaccepted. Recommended next scope is only the two user-triggered reads; do not enable professional workflows, grant roles or promote. Accept scoped read evidence only on both exact PASS labels; stop on unexpected outcomes. Rollback removes only this M5 frontend addition while retaining original assurance checks and all security guards. **Safe to run the bounded reads; M5 remains NOT PROMOTABLE.**