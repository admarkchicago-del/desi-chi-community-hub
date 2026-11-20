# Prompt 3 exit reconciliation — 2026-11-20 (staging only, code at b856780)

Evidence classes: **SQL** (local PGlite / hosted rollback harness, synthetic), **MOCK** (vitest with mocked or real-SDK + mock-HTTP transport), **UA** (user-assisted: user action + screenshot/report, disposable user 4d9375f8-35de-45cd-acc0-137868397de4; not automated HTTP capture), **PROV** (provider metadata/catalog read, counts only).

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
| 1 | Single AuthProvider/client, profile trigger, profiles.id vs user_id preserved | MET | SQL, PROV (m3-account-security) |
| 2 | Safe return URLs, exact callback origins, OAuth cancel/error, neutral resend/recovery | MET (MOCK); Google provider calls disabled in staging | MOCK; intentional staging disable |
| 3 | Password sign-in, refresh, logout | MET | UA + PROV (disposable session/AAL metadata) |
| 4 | Recovery: request, link, MFA challenge, wrong code, update, new-password sign-in, used-link replay denied, reload, cancel, fresh-link after fix | MET | UA + MOCK (PKCE/verifier/callback suites) |
| 5 | Recovery cannot be a weaker bypass (signed fresh `recovery` AMR only; generic OTP/forged markers denied) | MET | MOCK real-SDK; UA wrong-code |
| 6 | TOTP enrollment / AAL2 persistence / freshness expiry UI | MET | UA + PROV |
| 7 | Server-enforced 10-min step-up, boolean fail-closed, exact action/target/session, replay/stale/future/low assurance, permission removal | MET (synthetic) | SQL hosted rollback 41/41, 15/15, 45/45; local 256 |
| 8 | Session review / sign-out-others | MET (UA, DB count corroboration; no universal JWT-revocation claim) | UA |
| 9 | Preferences, privacy request entry point, table ACLs | MET | UA + SQL ACL 45/45 |
| 10 | Real-session approval replay / forged direct RPC after freshness expiry | MET only as SQL synthetic; genuine-JWT forgery not captured | PROVIDER LIMITATION (no supported session bridge to the user's browser) — documented, not claimed |
| 11 | Email/password change, identity linking, factor removal, backup codes, account deletion | INTENTIONALLY DISABLED with explicit reasons; direct provider endpoints not secured by app/SQL | Documented limitation |
| 12 | Passkeys | INTENTIONALLY DISABLED (spec allows) | — |
| 13 | Signup + email confirmation delivery | PROVIDER LIMITATION: auto-confirm already on in staging; no email delivery/settings change authorized | PROV settings read |
| 14 | Suspended account | Implemented; not tested against a real banned user (would require Auth write) | SQL/MOCK only — limitation |
| 15 | 32 sensitive-operation mappings unavailable | INTENTIONALLY UNAVAILABLE with reasons (fail closed); enabling is later-phase | Ledger |
| 16 | `accountHubSql.test.ts` | PRE-EXISTING FIXTURE DEFECT, not Prompt 3 | see below |

### accountHubSql disposition
Fails in setup (`public.event_orders` missing). Cause: the remix repository never contained the SQL defining `account_hub_module_summary_v1`; the test replays the staging journal (0000–0026), whose 0000 expects ticketing tables absent from the local fixtures. Repairing requires a canonical source definition not present here; inventing one would be a fake fixture. Disposition: excluded from Prompt 3 gating, recorded as a known red test; required action at source-promotion review: restore the canonical hub-summary fixture from the source journal (read-only) and rerun. No global-green claim.

## Mandatory remaining
None that can be closed by noninteractive staging work. Items 10, 13, 14 are provider/authorization limitations; 11, 12, 15 intentional; 16 out-of-phase. Prompt 3 is therefore **staging-acceptance complete with documented limitations**, not production-certified; promotion and Prompt 4 remain unauthorized. Optional only: if genuine-JWT forged-call evidence (item 10) is required, the smallest step is a user-run DevTools-free check is not possible without token handling — so it stays a documented limitation rather than a request.

## Preservation
No Auth writes, emails, settings, cleanup, retained-credential reads, publishing or source/live changes this turn. Disposable account and its rows preserved.
