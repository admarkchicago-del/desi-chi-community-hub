# Prompt 3 gap test plan — for root review (NOTHING below executed)
Base: 58a9247. Staging only (aixgvkpakcwjudcrofxb). No minted/impersonated sessions; no tokens displayed/stored/exported.

## Fixture label (item 16)
`source-journal-91319945` is a **baseline-compatibility** fixture: it proves the account hub/media contracts against the canonical source baseline. It does NOT prove that staging migrations 0000–0026 replay on top of it.

## Verification at this revision
- Related Prompt 3 suite (14 files incl. accountHubSql): 274/274 passed.
- Staging preflight: OK. Build log: no entry available in the sandbox this turn (no build was triggered by these doc/test-only changes); not claimed.

## Item 5 — provider constraints vs app window (documentation, no test)
App enforces the 10-minute fresh AAL2/AMR window only in database RPC guards and UI. Provider direct endpoints (user update, factor enroll/unenroll, logout, verify) apply provider rules only (e.g. AAL2 required for factor ops when a verified factor exists; password-change reauthentication per hosted setting). They do NOT enforce the app window. Status: OPEN limitation; never claimed met. Mitigation already in place: email/password change, linking, factor removal disabled in UI.

## Item 10 — staging-only user-triggered probe (proposed)
Route `/staging/assurance-probe` (staging-only module under `src/lib/staging`, never promoted), uses the existing normal client and the user's own signed-in session; shows only pass/fail per case and the returned SQLSTATE; no claims/tokens rendered or stored.
Cases and assertions (all with `_action='account.privacy_request'`-style existing action literal from the shared mapping; exact literal fixed at implementation from the mapping table):
1. Session at AAL1 / stale (>10 min since TOTP): `rpc('account_security_approve_v1', {_action, _target})` → expect error SQLSTATE 42501, no row.
2. `rpc('account_security_consume_v1', {_action, _target})` with no approval → expect 42501.
3. After fresh in-app TOTP: approve → ok; consume with DIFFERENT `_target` → 42501; consume exact → ok; consume exact again (replay) → 42501.
4. Wait ≥11 min after approve without consuming → consume → 42501 (stale).
5. Sign-out-others from second tab, then probe in revoked tab → request rejected (record status class only).
User input needed: sign in as disposable user in the staging preview, open the probe, run cases 1–3 (and 4 after waiting). Root approves route before I build it.

## Item 14 — suspension (proposed, not executed)
Mechanism: no agent Auth-admin tool exists for bans; direct SQL on auth.users is forbidden. Supported path: a staging-only Edge Function `staging-disposable-ban` (service role, hard-coded single UUID 4d9375f8-35de-45cd-acc0-137868397de4, rejects any other id, staff caller + exact staging origin) calling `auth.admin.updateUserById(id, { ban_duration })`.
Steps: (a) read-only baseline: `select banned_until from auth.users where id='4d9375f8-…'` (expect NULL); (b) call with `ban_duration:'15m'` (auto-expiry); (c) user, in existing session, attempts a protected write (privacy request) → expect 42501 via `account_security_actor_active_v1`; token refresh → expect provider rejection; fresh password sign-in → expect "banned" rejection; (d) call with `ban_duration:'none'` → restore NULL; (e) re-read banned_until = NULL; retained counts unchanged.
Interruption recovery: ban self-expires at 15 min; rerun step (d); function deleted after test.

## Item 13 — signup confirmation (proposed, not executed)
Tool: `supabase--configure_auth` with only `auto_confirm_email:false` (current observed value: true). Window ≤30 min, then `auto_confirm_email:true` restore and re-read public settings.
Requires: a user-controlled synthetic inbox address not already registered. Assertions: signup returns no session; password sign-in before confirmation → "email not confirmed"; after inbox link → sign-in succeeds; resend response neutral. Cleanup of that single new account only on explicit approval; no deletion of any existing account.

## Smallest missing user input
1. Root approval of the probe route (item 10) and a time window when the disposable user can sign in with password + TOTP.
2. For item 13: one synthetic inbox address you control.
3. For item 14: approval of the staging-only ban function mechanism.
