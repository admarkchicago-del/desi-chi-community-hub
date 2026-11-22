# One authorized staging bootstrap attempt — 2026-11-22 04:05 UTC

Starting SHA `7b2effcf553774117fc1a2b095a4515f57816ca6`; migration 0033 unchanged. User explicitly authorized ONE genuine hosted bootstrap call for the designated disposable account, including at most its missing profile actor creation, and no other backend changes/cleanup.

## Preparation and authoritative baseline
- Approved staging preflight PASS before hosted read.
- Supported attachment check: viewers **0**. Separate supported execute check **skipped / no_active_preview_viewers**, zero responses/timeouts. No bootstrap attempted through the bridge; no session minted, token accessed or substituted.
- Narrow authoritative database SELECT scoped privately to the designated account: **profile actors=1**, exclusive profile arc **true**. No account/actor identifier returned or retained in evidence.
- Caller browser cannot directly SELECT `actors` (0032 grants revoked). No grants or schema changes are introduced to obtain access. Before/after authority comes from the supported read-only database tool, not a guessed bootstrap flag.
- No hosted bootstrap has been called by the agent. Operator path is the ONLY selected execution path. Do not invoke via bridge later as well.

## One-shot operator control
URL `https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app/staging/assurance-probe`.
Separate button **Run authorized bootstrap once**; no automatic call. Original assurance and separate M5 read controls remain independent.

Exact origin/backend gates precede provider getUser verification of designated identity. Fixed argument-free `identity_bootstrap_v1` uses canonical server current-caller gate. Response asserts professional OFF, one personal workspace, has_profile=true, one valid profile actor and zero professional assignments; provider identity is rechecked afterward. Raw name, actor/user ID, errors and tokens are never displayed/stored. This validates caller binding by verified provider identity + argument-free canonical RPC, not by pretending the response contains a user ID.

Browser localStorage holds only a fixed nonsensitive `reserved` marker, written and read back before awaiting identity. Web Locks serializes same-origin tabs. React synchronous ref blocks repeated clicks; storage latch survives reload/remount. No reset/retry control exists. Missing lock/storage, wrong identity/origin, or unmount before dispatch stays closed. Network/error/identity-change after dispatch is indeterminate and cannot retry. A successfully validated response still reports **actor creation indeterminate pending authoritative read-back**: RPC has no `created` flag.

Limitations: browser safeguards are not a server-side one-shot approval. Clearing site data, another browser/profile/device, or modified client code can bypass a browser latch; do not switch browser/profile or clear storage to repeat. No new server guard is authorized. Once clicked, operator must not use any other path even if outcome uncertain. Before=1 makes insertion normally unnecessary, but not a guarantee against an intervening delete. Matching before/after counts alone cannot conclusively establish no transient recreation; report creation indeterminate unless stronger authoritative evidence exists. No cleanup is authorized or needed for the permitted persistent actor.

## Pending hosted outcome
**NOT EXECUTED by agent; operator call and post-call authoritative read-back PENDING.** A second baseline SELECT after preparation is not presented as post-bootstrap evidence. No creation/noncreation claim yet. Operator should click once and copy only the sanitized outcome; if page closes or errors, report it and do not retry. Agent may subsequently perform a read-only scoped actor count/arc comparison, never a second bootstrap.

Earlier assurance (03:57 UTC) and M5 reads (04:01 UTC) retain operator-reported hosted Opera provenance in `m5-read-only-probe-2026-11-22.md`; they are not re-executed as hosted tests here. Professional activation stays OFF; Item 5 unresolved/unaccepted. No roles/flags/Auth/provider changes, fixture cleanup, source/live access, delivery, deployment, publication or Prompt 6.

## Validation/readiness
Local mock tests: **5 files / 50 PASS** (stagingM5BootstrapProbe 16, stagingM5ReadProbe 21, stagingAssuranceProbe 5, stagingAssuranceProbePage 4, stagingTransportGuard 4). Covers one argument-free dispatch, simultaneous clicks, reload/remount closure, unavailable storage/lock, wrong origin/account, deferred identity/unmount, unknown network result, replacement identity and strict response semantics. No hosted bootstrap in tests. Isolation self-tests **12/12**, final staging preflight/whitespace PASS. Automatic build log **build OK 2026-11-22T04:07:24Z** after final application/test changes; no manual build/typecheck.

Never send local fixture Auth writes or bootstrap mocks to hosted database. Safe next action is only the already authorized button once, then authoritative read-only follow-up. Staff/transfer and second actor/writer/cleanup, entitlement and real-data acceptance remain open. No production readiness or activation authorization. Rollback removes the temporary bootstrap UI/helper only and never resets the attempt latch or deletes the permitted actor.
## Hosted outcome and authoritative read-back — 2026-11-22 21:04 UTC
**Operator-reported (Opera, not agent-captured):** "PASS — Bootstrap: caller-scoped personal response; professional access off. Actor creation indeterminate pending authoritative read-back. Attempt closed." The agent did not invoke bootstrap and will never invoke it again; latch not reset.

**Database-observed (agent, after staging preflight OK for aixgvkpakcwjudcrofxb; single read-only SELECT, no identifiers returned):**
- Designated profile actors: **1** (before 1); exclusive profile arc **true**.
- That actor's `created_at` precedes the preparation commit `876cde8` (2026-11-22T04:07:45Z): **true**.
- Actors total 2, entity actors 0, entities 0, profiles 2, user_roles 0; launch flags enabled 0; `professional_workspaces` **false**. Auth users 2, MFA factors 1 (nonsensitive counts only).

**Determination: PRESERVED (not created).** Count unchanged and the only designated actor row predates the bootstrap preparation; actors are immutable, so a delete/recreate would carry a later default timestamp. Caveat: the pre-call baseline retained no row identity, so "same row" rests on the timestamp, not an ID comparison. Bootstrap item: hosted personal path PASS (operator response + database read-back); professional bootstrap positives remain unverified because the flag is OFF.
