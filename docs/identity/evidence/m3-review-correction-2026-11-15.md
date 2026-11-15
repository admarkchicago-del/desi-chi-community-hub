# Bounded Prompt 3 review correction — isolated staging only

## Reviewed scope / applied changes
Baseline `1ad8478`; user authorized only this review correction. Exact-origin/ref preflight passed before mutation. All database tools were bound to the existing isolated staging backend. No source-project tool call, source checkout, publication, Edge deployment, secret/provider configuration or Auth endpoint invocation occurred. User migration 0003 remains unchanged.

- 0007 makes `account_security_fresh_v1()` return `COALESCE(...,false)` and requires an actual JSON string aal/session and numeric bounded TOTP timestamp. Enforcement uses `IS DISTINCT FROM TRUE`.
- Other newly introduced security predicates audited: session/active-account helpers and all role/approval existence predicates are `EXISTS` (never NULL); approval absence uses `IS NULL`; row-write role checks are positive checks, not nullable negative authorization. Active-account/session enforcement was changed defensively to `IS DISTINCT FROM TRUE`.
- Nullable approval action/object/size, privacy kind and preference validation now reject any acceptance predicate not explicitly TRUE. No ACL/grant/RLS widening. Global staff-membership and same-transaction protections remain intact.
- Initial 0007 literal-prefix escape had an over-escaped PostgreSQL escape character; read-only applied-definition inspection caught it before approval execution. Additive 0008 replaces that validation with exact `left(_action,6)='admin_'`. Both applied versions retained; latest definition tested. No historical migration was edited.

## Exact surface / concrete implementation gaps
`m3-review-coverage-2026-11-15.md` lists all **79 wrapped RPC signatures and current definition MD5s**, literal caller references, unsupported adapter status and all **171 guarded tables / trigger definitions / MD5s / enabled states**. Companion JSON contains canonical applied function/trigger definitions and hashes, including changed assurance/helpers. MD5 is catalog drift evidence, not cryptographic attestation. Local applied-definition fixture also has SHA-256 recorded there.

**NOT operationally complete; not only provider-blocked:**
1. Global staff membership blocks ordinary personal domain writes outside profiles/preferences/privacy exemptions. Implement exact action/resource/table classification and governed personal-vs-privileged flows before relaxing any restriction.
2. Only organizer verification has an explicit exact-argument approval adapter (1/79; genuine success unverified). **78/79 wrapped RPCs have no reviewed adapter.** Inventory of literal references does not certify dynamic/external/service callers. Implement canonical argument objects, resource/permission recheck, cancellation/errors/retry/no-effect handling per sensitive caller.
3. A same-transaction approval marker alone does not map every row effect to an exact action/resource. Review wrapper effect sets, cross-table side effects and service workflows. Keep current fail-closed restrictions until precise replacements are approved/tested.
4. Direct provider credential/factor endpoints lack independently certified enforcement; privacy requests lack governed export/closure/retention fulfillment. These are implementation tasks in addition to genuine-provider test dependencies.

Safe bounded fix evaluated: NULL-hardening is additive and does not reclassify actions or reopen writes. Narrowing the staff heuristic or auto-adding adapters without effect/ownership review would exceed this bounded correction and risk weakening security; neither was done.

## Evidence actually run
- Reproducible `scripts/staging/m3_review_sql.sql`: **39 passed /0 failed** on actual isolated PostgreSQL, real `SET LOCAL ROLE authenticated`, synthetic request claims and one temporary approval. Missing/null/malformed aal/amr/session; lower assurance; missing/null/malformed/string timestamps; stale >600 seconds/future; cross-session and apparently fresh forged claims all return boolean false and require exact 42501. Wrong action/session consume probes deny; approval remains unconsumed. Deliberate final `P0001 M3_REVIEW_ROLLBACK: 39 passed, 0 failed` rolls the statement and fixture back; tool error is expected rollback reporting, not a successful commit.
- **Important limitation:** no retained factor/session was modified, so hosted cases cannot supply real higher assurance. All mismatch probes stop at assurance before lookup. They prove fail-closed denials, not successful provider MFA or deep hosted approval-lookup coverage.
- `src/test/accountSecuritySqlReview.test.ts` uses copied applied definitions plus local synthetic Auth schema: **20/20**. Synthetic matching aal2 control is TRUE, missing/null/malformed claims become FALSE/42501 with otherwise matching session/factor evidence; database AMR stale/future denied; fresh second-session mismatch reaches and denies exact lookup; wrong action/target, one-shot replay, transaction marker and null/invalid action/target checks pass. **Local synthetic tests, not provider E2E.** No managed Auth schema write.
- Existing focused account rules **13/13** and transport safeguards **4/4**; total **37/37**, preflight self-test **12/12**. Initial local fixture ordering failure (session helper defined too late) produced 20 skipped, not passes; corrected dependency order and rerun green.
- Shell SQL connection was rejected before query execution (`EAUTHQUERY user not found`); no retry against another target or credentials. Actual SQL cases used the already-bound database tool. Broad historical-migration-dependent suite not rerun; old failures remain documented.
- No UI changes; previous signed-in UI evidence is unchanged, not rerun or upgraded to higher assurance.

## Preservation / cleanup
Read-only complete-row MD5 fingerprints before/after match exactly (not just counts):

| Retained set | Before → after count | Before = after fingerprint |
| --- | --- | --- |
| Auth users | 1 → 1 | `549b25f51615f7aff92645a409e97a94` |
| Auth sessions | 1 → 1 | `3f3f800305b3444d2da007036ba178e9` |
| Auth factors | 0 → 0 | `d41d8cd98f00b204e9800998ecf8427e` |

Roles 0→0; approvals 0→0. No identity/session/factor contents or tokens saved. SQL fixture rollback confirmed by zero approvals. Source/live unchanged by this run: no access/mutation commands targeted them; no claim of independently comparing live state (forbidden source access). Staging remains unpublished. Existing staging egress guards untouched.

## Readiness / next scope / rollback
**Prompt 3 exits NOT met; not safe to operate privileged workflows, promote, publish or begin Prompt 4.** Remaining gaps are the four implementation tasks above plus disposable provider-account/no-delivery capability for genuine MFA/recovery/refresh/logout/revocation and direct-provider tests. Preserve historical test-user approval-unavailable error; no attempt to create another account or change the retained account was made.

Recommended next separately authorized Prompt 3 scope: exact action/resource classification and narrowly reviewed per-caller adapters, then genuine provider assurance/lifecycle acceptance with a disposable approved account. Explicit exclusions: broad unrelated refactor, retained Auth account/factor changes, provider delivery/payment activation, source/live mutation, publication and Prompt 4.

Acceptance: ordinary staff personal writes authorized only by canonical ownership; sensitive success only with live recent factor/session and exact permitted action/target; stale/future/missing/null/malformed/replay/other actor/session/target/removed permission deny; transactional rollback and cross-table effects verified; provider-boundary limitations and original account restoration recorded. No rollout until both implementation and genuine integration exits pass and user explicitly decides. Fail-closed rollback: hide affected controls/disable affected workflows; retain MFA/approval predicates, M0 guards and private grants. Never revert to nullable enforcement or broad staff bypasses. Candidate 0004–0008 bodies require source-version re-authoring and independent review; no journals/snapshots/staging fixture or identifiers promoted.