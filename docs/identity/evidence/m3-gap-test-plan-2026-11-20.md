# Prompt 3 gap test plan — current prepared / assisted boundaries
Base: 58a9247. Staging only (aixgvkpakcwjudcrofxb). No minted/impersonated sessions; no tokens displayed/stored/exported.

## Fixture label (item 16)
`source-journal-91319945` is a **baseline-compatibility** fixture: it proves the account hub/media contracts against the canonical source baseline. It does NOT prove that staging migrations 0000–0026 replay on top of it.

## Verification at this revision
- Related Prompt 3 suite (14 files incl. accountHubSql): 274/274 passed.
- Staging preflight: OK. Build log: no entry available in the sandbox this turn (no build was triggered by these doc/test-only changes); not claimed.

## Item 5 — provider constraints vs app window (documentation, no test)
App enforces the 10-minute fresh AAL2/AMR window only in database RPC guards and UI. Provider direct endpoints (user update, factor enroll/unenroll, logout, verify) apply provider rules only (e.g. AAL2 required for factor ops when a verified factor exists; password-change reauthentication per hosted setting). They do NOT enforce the app window. Status: OPEN limitation; never claimed met. Mitigation already in place: email/password change, linking, factor removal disabled in UI.

## Item 10 — historical proposed cases (REJECTED; not implemented)
Route `/staging/assurance-probe` (staging-only module under `src/lib/staging`, never promoted), uses the existing normal client and the user's own signed-in session; shows only pass/fail per case and the returned SQLSTATE; no claims/tokens rendered or stored.
The following original assumptions were rejected by actual catalog review. They are NOT instructions or accepted coverage:
1. Session at AAL1 / stale (>10 min since TOTP): `rpc('account_security_approve_v1', {_action, _target})` → expect error SQLSTATE 42501, no row.
2. `rpc('account_security_consume_v1', {_action, _target})` with no approval → expect 42501.
3. After fresh in-app TOTP: approve → ok; consume with DIFFERENT `_target` → 42501; consume exact → ok; consume exact again (replay) → 42501.
4. Wait ≥11 min after approve without consuming → consume → 42501 (stale).
5. Sign-out-others from second tab, then probe in revoked tab → request rejected (record status class only).
These proposed cases were never implemented; use only the corrected fixed cases below. No staff grant or standalone positive consume is authorized.

## Item 14 — suspension (PREPARED / DEPLOYED, NOT EXECUTED)
Current authority replaces the old staff/15m/arbitrary-duration/unban proposal: exact disposable caller only, server getUser(JWT), staging URL/ref hard fail, exact preview Origin, no body/query. `staging-disposable-ban` reads only that user's current ban and refuses active/malformed ban; fixed `updateUserById(uid,{ban_duration:'5m'})`. No staff role or unban endpoint. Button invokes once then require RPC once; PASS only 42501, but that code alone cannot distinguish expired freshness from actor suspension. User manually refreshes/signs in during ban, then after expiry. No agent Auth write. Auto-expiry recovery; `none` supported by SDK but separately reviewed path required if necessary.
See `m3-suspension-harness-2026-11-20.md` for exact calls, 24/24 focused tests, build/preflight, final unauthenticated checks, and hosting wire-CORS limitation (foreign requests denied before Auth despite reflected denial CORS headers). Function prepared and deployed, no real session test or suspension performed.

## Item 13 — signup confirmation (proposed, not executed)
Tool: `supabase--configure_auth` with only `auto_confirm_email:false` (current observed value: true). Window ≤30 min, then `auto_confirm_email:true` restore and re-read public settings.
Requires: a user-controlled synthetic inbox address not already registered. Assertions: signup returns no session; password sign-in before confirmation → "email not confirmed"; after inbox link → sign-in succeeds; resend response neutral. Cleanup of that single new account only on explicit approval; no deletion of any existing account.

## Smallest missing user input
1. Item 10 fresh/stale fixed probe both PASS by user-assisted report; no repeated recovery or item10 test needed except fresh pre-suspension control.
2. For item 13: one synthetic inbox address you control.
3. Item 14: user click once in one disposable-account tab, manual in-ban rejection and post-expiry sign-in result. Deployment authorized and complete, execution not performed by agent.

## Item 10 — corrected against actual catalog (supersedes the proposed cases above)
Catalog facts (read-only): `account_security_approve_v1(_action,_target)` requires a mapped action (`account_security_action_tables_v1`), fresh MFA (`account_security_require_v1` → 42501), then a STAFF role (42501 'Not authorized'), and writes an approval row. `account_security_consume_v1` requires mapped action, freshness, then an unconsumed exact approval (42501). Both granted EXECUTE to authenticated, not anon. `account_privacy_request_v1('export')` checks only an active session (not freshness) and dedups to an existing pending row — not a freshness denial test, so it is NOT called. No `account.privacy_request` literal exists. Positive approve→consume, target binding and replay need a staff role and the shared transactional wrapper: LEFT PENDING (synthetic SQL only).
Implemented `/staging/assurance-probe` (staging-only `src/lib/staging/assuranceProbe.ts`, `src/pages/staging/AssuranceProbe.tsx`). User-triggered button only; gated to staging backend/origin and exact user 4d9375f8 (no calls otherwise); normal client session; shows only PASS/FAIL, outcome, SQLSTATE.
Fixed calls / assertions:
1. `account_security_summary_v1()` → reads fresh_mfa (boolean).
2. `account_security_require_v1()` → allowed iff fresh_mfa true, else 42501 (server/page consistency).
3. `account_security_approve_v1('jobs_renew', {})` → 42501 (stale: freshness; fresh: non-staff). No row written either way.
4. `account_security_consume_v1('jobs_renew', {})` → 42501 (no approval).
5. `account_security_approve_v1('staging_probe_unmapped_action', {})` → 42501 (unreviewed action).
Unit tests (mock client): 5/5. Fresh and stale actual-session runs both PASS per user's assisted report in the current request; not independent JWT/HTTP capture. Positive staff action/target/session binding/replay remains synthetic. Next step only item14 bounded test above; no session mint/impersonation.
