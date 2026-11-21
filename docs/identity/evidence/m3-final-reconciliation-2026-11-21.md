# Prompt3 final verified staging-scope reconciliation — 2026-11-21

Target: isolated unpublished project cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0, backend aixgvkpakcwjudcrofxb. Code base ab1ab1f4e981c852ea0dcd6b8c04eb0fa092bc3c. This turn is documentation + local tests + staging read-only verification only; no database/Auth/provider/role/user/session mutation, cleanup, migration, deployment, live/source access or publication.

## Item13 PASS — UA + user-supplied provider corroboration
Bounded setup changed ONLY auto_confirm_email true → false; public settings read-back/comparison showed only mailer_autoconfirm changed. One user-controlled email/password signup created test UUID 5101474b-b3ac-4f9f-bd68-870f56716b57:

| Provider event | UTC timestamp |
|---|---|
| created_at | 2026-11-21 03:34:47.831674Z |
| confirmation_sent_at | 2026-11-21 03:34:47.938983Z |
| email_confirmed_at | 2026-11-21 03:35:23.816791Z |
| last_sign_in_at | 2026-11-21 03:35:23.830695Z |

User screenshots show confirmed dashboard and Account & security “Email confirmed”. Timeline + UA evidence corroborate delivery, link acceptance, confirmation and signed-in access; not automated HTTP capture. Earlier generic failed sign-in occurred BEFORE account creation and is NOT valid pre-confirmation denial evidence. **Pre-confirmation sign-in denial NOT independently observed.**

Immediate restoration changed ONLY auto_confirm_email false → true; full public-settings diff was mailer_autoconfirm false → true only. No other exposed field changed. User explicitly approved irreversible cleanup outside this turn: exact signup test user deleted, with only one dependent identity, one session and one profile. No business record or live resource changed.

## Current read-only verification
Supported staging project-info confirmed tools/client bound to exact backend above. Public Auth settings currently mailer_autoconfirm=true. Supported DB read returned:

| Nonsensitive count | Current |
|---|---:|
| users | 2 |
| identities | 3 |
| sessions | 2 |
| profiles | 2 |
| roles | 0 |
| account_step_up_approvals_v1 | 0 |
| signup-test UUID: users / identities / sessions / profiles | 0 / 0 / 0 / 0 |
| existing disposable UUID present | 1 |

Existing retained and disposable IDs unchanged per supplied preservation evidence; read-only totals and exact disposable presence corroborated this turn. No retained identity inventory/credentials/security hashes/session identifiers read or recorded. Original retained baseline 1 user / 0 sessions / 0 factors predates tests; no absent session recreated or attributed to testing. Remaining two accounts intentionally preserved, not cleanup residue. No temporary test role/approval or deleted signup-account residue.

## Preserved acceptance
- Item10 PASS UA + PROV: genuine stale/fresh gate, fixed jobs_renew target A approval, target-B mismatch refused, exact A consumed once, replay refused. No jobs_renew business mutation called; cross-session cases and provider-direct endpoints not claimed. Approval/moderator cleanup exact; retired route/page/module/tests remain absent. See m3-approval-replay-probe-2026-11-21.md and ab1ab1f.
- Item14 PASS UA + supplied PROV: ban-window sign-in denial and post-expiry sign-in success; currently_suspended=false corroboration preserved. Immediate harness 42501 UI text not separately captured. Temporary privileged suspension deployment retired (prior GET 404 NOT_FOUND), code/client/UI/tests absent. No universal session-revocation claim.
- Recovery/MFA prior UA PASS preserved: actual password reset/new-password sign-in, used-link refusal, valid-form reload, wrong-code denial/correct-code acceptance, cancel/closed reload, AAL2 persistence/freshness UI expiry, privacy pending review, other-session revocation with secondary request rejected. AAL1 sign-out at recovery MFA BEFORE Cancel consistent with provider behavior, not cancellation fault. Prior 256/256 and 274/274 retained as historical local results.

## Full relevant local Prompt3 suite this turn
All account*.test.* plus shared sensitiveInvocation and retained assurance/transport tests; no unrelated discovery/media suite reruns, no hosted fixture writes. **19 files, 314 passed, 0 failed, 0 skipped.** MOCK includes real SDK with mock HTTP; SQL uses isolated local synthetic fixtures, not deployed provider tests.

| Exact test file | Passed |
|---|---:|
| `src/test/accountAuthLifecycle.test.tsx` | 46/46 |
| `src/test/accountAuthSafety.test.ts` | 13/13 |
| `src/test/accountHub.test.tsx` | 28/28 |
| `src/test/accountHubIsolation.test.tsx` | 1/1 |
| `src/test/accountHubSql.test.ts` | 18/18 |
| `src/test/accountNativeContractsSql.test.ts` | 14/14 |
| `src/test/accountOwnerIntegrationSql.test.ts` | 12/12 |
| `src/test/accountRecoveryCallbackSdk.test.tsx` | 5/5 |
| `src/test/accountRecoveryClientIsolation.test.ts` | 1/1 |
| `src/test/accountRecoveryPkce.test.ts` | 6/6 |
| `src/test/accountRecoveryVerifierLifecycle.test.tsx` | 13/13 |
| `src/test/accountSecuritySqlReview.test.ts` | 20/20 |
| `src/test/accountSensitiveBinding.test.ts` | 3/3 |
| `src/test/accountSessionCleanup.test.tsx` | 1/1 |
| `src/test/accountTableAclMigration.test.ts` | 3/3 |
| `src/test/sensitiveInvocation.test.ts` | 119/119 |
| `src/test/stagingAssuranceProbe.test.ts` | 5/5 |
| `src/test/stagingAssuranceProbePage.test.tsx` | 2/2 |
| `src/test/stagingTransportGuard.test.ts` | 4/4 |

Commands: `bunx vitest run` with the exact 19 files above; `bash scripts/staging/preflight.sh`; `python3 scripts/staging/preflight_selftest.py`.
Preflight PASS; isolation self-tests 12/12 PASS. accountHubSql 18/18 is canonical source-journal BASELINE COMPATIBILITY only, not replay of staging 0000–0026. Unrelated historical missing-journal suite failures were not rerun or described as newly introduced.

Local Playwright (signed out, external requests blocked, no probe clicks): removed /staging/approval-replay-probe renders 404 catch-all; /staging/assurance-probe retains Run check and no suspension button. Screenshot evidence reviewed. Current unauthenticated staging suspension endpoint GET returns 404 / NOT_FOUND (no credentials or redirects), independently confirming deployment retirement. Public project URL tool reports published_url=null; staging remains unpublished. Automatic build initially had no log; subsequent read returned **build OK at 2026-11-21T03:44:48Z**. No manual build under harness policy.

## Final readiness and fail-closed boundary
**Prompt3 implementation/testing finished for verified staging scope; temporary cleanup complete; staging unpublished. Production exit CONDITIONAL / NOT PROMOTABLE.**
Item5 remains an architectural/provider boundary: app disables unvalidated identity operations in UI and protects its own privileged actions through server guards, but direct Auth provider endpoints (direct updateUser, factor unenroll, provider logout) follow provider-native rules and cannot be claimed to enforce app custom 10-minute freshness. NOT fixed, passed, waived or production-certified. No owner acceptance supplied.

Remaining dependency/decision: owner explicitly accepts this boundary OR chooses provider/control architecture capable of enforcing desired window. Risks: UI gates do not control direct provider calls; native MFA may invalidate lower-AAL sessions. Recommended next scope is only boundary decision/control review; exclude Prompt4, rollout, provider changes and disabled features. Acceptance for any future architecture requires real endpoint enforcement evidence against fresh/stale/recovery sessions and identity/session binding; existing MOCK/SQL/UA results cannot substitute. Rollout blocked; rollback remains fail closed, preserving M0 and unavailable operations, never restoring broad grants/bypasses. Safe to review evidence, NOT safe/authorized to promote, publish or begin Prompt4.
