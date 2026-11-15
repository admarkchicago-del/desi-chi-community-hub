# Prompt 3 continuation (b) — 2026-11-15 ~22:00–22:40 UTC

Staging only (cd5a7799 / aixgvkpakcwjudcrofxb). Started from 925d7d1. No source/live access, publication, Sites change, provider configuration/delivery, Auth record writes or Prompt 4. **Prompt 3 remains incomplete** (provider acceptance blocked; 32 mappings still unavailable).

## Applied migrations (this continuation)
| Migration | Effect |
| --- | --- |
| 0021 | NULL-safe native permission predicates; batch import requires the exact approved batch (first attempt rolled back by its own precondition; corrected version applied) |
| 0022 | Removed anon/authenticated privileges on approval, claim-scope and import-scope tables (service role retained) |
| 0023 | Import source accepts only the defined values `csv`, `gcal`, `ical`, `facebook`; earlier `manual` fallback failed real local test |
| 0024 | Owner-renewal delta for Marketplace excludes only the generated `search_vector` column (definition-MD5 precondition, exactly two occurrences). Found by hosted harness: every legitimate owner renewal was rejected |

Applied definition MD5 (after 0024): write guard `ce649f0cdbbf840f605d419b700a3c4c` (was `ab89cf7e…`); claim `bb3bfbfe707c31c85fe29f768232729e`; transfer `05395f520b6886a8927e0f5b753c855e`; import stage `35c987cf064b1669df02ddefecde2a90`; import child `d15b83fa2cc0660793ff37dc8a57106b`; Marketplace renew `3c1e0f2faca25f93e3699d99a0f9d670`; Jobs renew `13226b080cf3e858ddae9b8f8b1ba224`.

## Tests — real vs simulated
- Hosted, real database roles/RLS, synthetic low-assurance claims, rollback-only fixtures, no managed Auth writes:
  - `scripts/staging/m3_native_contracts_sql.sql`: **41/41** (ACL/child privilege, member+staff owner renewals, foreign/revoked/direct/role/scope/low-assurance denials, context restore, no leaked scope). First run failed (0024 cause).
  - `scripts/staging/m3_continuation_owner_sql.sql`: **15/15**. First rerun stopped because a nonstaff `admin_deals_assign_prospect` denial arrives as `Not authorized` (P0001) rather than 42501; harness now classifies that only for nonstaff. Whole transaction rolled back either way.
- Local PGlite (**simulated higher assurance, not provider MFA**): native contracts 14/14 incl. generated `search_vector` and invalid-source rejection keeping the approval unconsumed.
- Mocked provider client driving real AuthProvider/ResetPassword (`accountAuthLifecycle.test.tsx`, 14): failed sign-out vs same-session SIGNED_IN/refresh/reload, new session reopens, same-account refresh keeps drafts/privileges, other account purges and stays pending, queued callbacks discarded, same-account denial cleanup; recovery on reload/remount, expired/future claims, replacement identity, USER_UPDATED outcome, interrupted outcome reported, unconfirmed cancel.
- Focused account suite: 225 passed. `accountHubSql.test.ts` fails at setup (`event_orders` missing) because it replays staging migration 0000 onto a local fixture — pre-existing since 0000, unrelated.
- Preflight OK; preview build OK.

## Code
- Mappings: claim approval, business transfer and batch import now executable (79 available / 32 unavailable with reasons). Binding no longer drops canonical keys when an optional field is `undefined`.
- Events import page lists every failed row separately ("Row N (title): reason"); returned results carry no title, so it comes from the uploaded row.
- AuthProvider: tab-local closed session id; pending state while a new identity verifies (guards wait, not redirect); no admin flicker on refresh. Sign-out buttons report unconfirmed server sign-out.
- ResetPassword: validates persisted session on mount; phase machine; truthful late outcome across remount.

## Auth / fixtures (nonsecret)
After: users 1, sessions 1, factors 0; selected-field user fp `b1c0c60f30910bdd51b8b055704eb37c`, session fp `b9b0ca5bd780a4bc8453efc285c067e1` (id/user/created/aal). No comparable before value with this serialization this run; earlier hashes used other serialization. Unexplained historical full-row changes are not evidence of credential change. Roles 0, approvals 0, synthetic listings/jobs/employers/businesses/events 0.

## Remaining / blocked
- Provider-native disposable session approval unavailable — real MFA/recovery E2E not run; not retried.
- 32 unavailable mappings; staff UI for transfer has no caller yet; signed-in browser import/claim flow not exercised.
- Rollback: revert 0024 by restoring prior guard definition (MD5 ab89cf7e…) — fails closed (owner renewals blocked). Frontend revert is safe; server checks are authoritative. Portable: 0021–0024 (not 0001/staging files).

## Follow-up: account table ACL gap (0025)
Independent review found anon/authenticated held all seven privileges on `account_preferences_v1` and `account_privacy_requests_v1`. 0025 revokes all from PUBLIC/anon/authenticated, grants authenticated SELECT/INSERT/UPDATE on preferences (owner RLS + validation trigger unchanged) and SELECT on privacy requests (writes only via `account_privacy_request_v1`), service_role ALL.
- Hosted rollback harness `scripts/staging/m3_account_table_acl_sql.sql`: **45/45** — exact catalog grants incl. TRUNCATE/TRIGGER/REFERENCES for both roles, no PUBLIC; anon read/truncate denied; owner upsert/update and privacy RPC + own read succeed; cross-user rows invisible and cross-user insert denied; direct delete/truncate/privacy insert/update/delete/trigger creation denied. REFERENCES denial is catalog-only (temp tables cannot reference permanent tables). Retained session id read only; no Auth writes; fixtures rolled back (both tables 0 rows before/after).
- Audit: all Prompt 3 `account_*` tables now have no anon grants and only the above authenticated grants. Pre-Prompt-3 `content_saves_v1`, `reel_poster_policy_v1`, `reel_poster_provenance_v1` still show broad default grants — outside Prompt 3; reported, not changed.
- Rule: every new table migration must explicitly `REVOKE ALL ... FROM PUBLIC, anon, authenticated` before granting intended privileges (static test `accountTableAclMigration.test.ts`).

## Follow-up: recovery cancel/submit race (code review of 3755ccd)
- Each submission is an operation token, revoked by cancel, unmount or session/actor change before dispatch; token, bound identity and phase are rechecked immediately before `updateUser`. No password write starts after cancel.
- A write already dispatched cannot be recalled: cancel says so and the provider outcome is reported ("Cancelled after sending: …"), never as a rollback. No automatic retry.
- Origin-check early return now has its own cleanup; outcome subscriber registers after it. Late outcomes are scoped to the initiating user id and shown only to a mounted form bound to that same account; cleared when that account submits again.
- Mocked-provider deterministic tests (deferred getClaims/signOut/updateUser): cancel during pending verification + pending sign-out → 0 writes; cancel during dispatched write → truthful outcome; actor change during verification → 0 writes, form closed; thrown result → 1 call, no retry; replacement account never sees the late outcome. Lifecycle file 19/19; account suite 233 passed (accountHubSql setup failure pre-existing). Preflight OK. Not provider E2E.
