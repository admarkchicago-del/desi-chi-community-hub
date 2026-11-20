# Prompt 3 recovery-contract correction (staging only, 2026-11-19)

Base HEAD: ba0fb89. Staging cd5a7799 / aixgvkpakcwjudcrofxb only. No provider writes, emails, factor/session/password changes, settings or template changes, migrations, publication, or source/live access.

## Observed failure (user-assisted)
Single Forgot-password request for the disposable account (4d9375f8-…); newest link opened within 10 minutes in the same private browser. Page showed "Reset password" with no fields and "Open a valid, recent password-recovery link to continue." Result: delivery/landing PASS, recovery form acceptance FAIL.

## Diagnosis
- Root's read-only scoped metadata: newest session AMR row `otp` (≈7.6 min old), no `recovery` row. Auth logs show `/verify` 303 from the recovery link with `login_method: implicit` (22:06:47Z), and a later reused-link `/verify` 403 "One-time token not found" (22:14:44Z, expected for a used link).
- The managed provider records recovery-link sign-ins as AMR `otp`, the same as other email OTP/magic-link sign-ins. Code required `method === "recovery"`, so a genuine recovery could never open the form. This is the demonstrated defect. Causality is supported by the database row and code path. The failing browser JWT itself was not independently observed, because the preview session bridge is unsupported and was not retried.
- SDK (auth-js 2.107.0, implicit flow): `_initialize` validates the `type=recovery` redirect, saves the session, then emits `PASSWORD_RECOVERY` in a timeout. ResetPassword is a lazy route, so a listener there can miss that event. It previously did not use the event at all.

## Fix (UX eligibility only)
- `recoveryIntentBoot` loads at startup and records, on the SDK `PASSWORD_RECOVERY` event only, `{userId, provider sessionId, observedAt}` in tab-local storage. It stores no tokens and no URL contents. It clears on SIGNED_OUT or on a different session.
- `recoveryIdentity` requires: verified claims sub = user, a valid session_id, a fresh (≤600 s, not future) `otp`/`recovery` AMR, AND an intent bound to the same user and session, observed ≤600 s ago, not future, and not earlier than the authentication. A plain fresh OTP/password sign-in never qualifies. The window is unchanged.
- Cancel and success clear the intent. A provider `insufficient_aal`/`reauthentication_needed` response is reported as "authenticator check required, password not changed", once, with no retry.
- Existing operation-token, reload, replacement, in-flight-cancel and cross-account outcome protections are unchanged.

## Limitation (not hidden)
The provider JWT cannot distinguish recovery from other email-OTP sessions. The intent is client-side UX evidence derived from the SDK's handling of a provider-issued redirect, not authorization. Provider password endpoints accept updates from any valid session under provider policy, so client gating does not protect them. Stronger options, each a separate decision:
(a) PKCE flow with a server-side recovery ledger written by a supported Auth hook;
(b) a backend-verified recovery step (for example a reauthentication nonce) before password change;
(c) a provider "secure password change" policy (a settings change, not done here).

## Tests (mocked provider; not hosted Auth)
`accountAuthLifecycle.test.tsx` 28/28 and `accountAuthSafety.test.ts` 13/13 pass. They cover:
- an OTP sign-in without the event being denied;
- malformed, other-session, other-user, expired and future markers being denied;
- the listener recording only the recovery event and clearing on sign-out or another session, with no token stored;
- the MFA-required outcome;
- cancel clearing the marker;
- all prior reload, cancel, in-flight and replacement cases.
Build OK. Preflight run.

## Remaining acceptance (unmet)
A genuine recovery on staging after this fix still needs testing: form opens, reload, cancel, success or MFA-required outcome, used-link replay, and an over-10-minute link. Other Prompt 3 exit criteria are unchanged and still unmet.

## Addendum: provider source evidence (root review, 2026-11-19 22:18Z)
- Source: supabase/auth master `internal/api/verify.go`, reviewed by root. `verifyGet` parses `params.Type` into an authentication method only on the PKCE path (≈L127–133). The implicit branch issues `issueRefreshToken(..., models.OTP, ...)`, while the PKCE branch uses `issueAuthCode(..., authenticationMethod)` (≈L174–181).
- These match the scoped metadata observed for the disposable account: an implicit recovery produced `otp`. The deployed version is not independently confirmed. This is reviewed source plus observation, not a version pin.
- SDK compatibility (auth-js 2.107.0, local): the PKCE code verifier stores a `/PASSWORD_RECOVERY` redirect type, and `exchangeCodeForSession` emits `PASSWORD_RECOVERY` for it. The app's generated client is fixed to the implicit flow and cannot be edited.
- PKCE option (not implemented): a dedicated recovery-only client with `flowType: "pkce"` and separate storage. It would request the email and exchange the code in the same browser, which should yield a signed `recovery` AMR, and would require `method === "recovery"` with no OTP fallback. It needs no provider-setting or template change, but needs a fresh PKCE email and session-handoff review against AuthProvider. Whether PKCE preserves `recovery` AMR on the deployed backend is UNVERIFIED until that real test.
- The current fix stays as committed. Generic OTP sessions and URL-type-only markers are already denied by tests. No new email was requested.

## SUPERSEDED: OTP + intent fallback rejected (root review, 22:20Z)
The "Fix (UX eligibility only)" section above (bd726bc) is REJECTED and REMOVED. A correctly forged same-user/same-session/now marker on any fresh OTP session would open the form, and the earlier tests only forged mismatching fields. The SDK implicit-flow `PASSWORD_RECOVERY` event comes from the redirect type, not from a signed method. `recoveryIntent.ts`/`recoveryIntentBoot.ts` and the startup import are deleted. `recentRecovery` no longer accepts `otp`.

## Correction: recovery-only PKCE client
- `src/lib/account/recoveryClient.ts` is a separate SDK client with `flowType: "pkce"`, storageKey `dh-recovery-pkce-v1` and localStorage (same-browser callback/reload). It has no URL detection and no auto refresh. The generated shared client is unedited.
- The same client requests the email (Auth.tsx), exchanges `?code=` once per page load, verifies claims/user, runs the existing-factor TOTP challenge, updates the password and signs out.
- Main-client isolation: the shared implicit client only consumes `?code=` when its own `-code-verifier` exists, and it never creates one. The recovery client never reads the shared key.
- Eligibility: verified `getClaims` + `getUser`, sub = user, a UUID session_id, and a fresh (≤600 s, not future) `recovery` AMR. The exchange must also report redirectType `recovery`, derived from the stored verifier suffix; the AMR check stays authoritative. Generic otp/password/magiclink/totp, URL `type=recovery` and sessionStorage markers never qualify.
- MFA: if a verified TOTP factor exists and aal≠aal2, the page asks for a user-entered 6-digit code for that existing factor. After verification the binding must be unchanged (same user:session) or the form closes. Nothing is enrolled or removed.
- `insufficient_aal` and `reauthentication_needed` now get distinct truthful messages. Each is sent once, with no retry.
- Success: the recovery session signs out (local) and the user is asked to sign in normally. No session transplant; the original normal session is untouched.
- The code is stripped from the address immediately. A remount shares the single exchange. Failed, replayed or foreign-browser (no verifier) exchanges close the form.
- Preserved: the operation token, a recheck immediately before dispatch, cancel/unmount/replacement revocation, truthful in-flight outcome, no auto-retry and late-outcome isolation.

## Tests (22:2xZ)
- `accountRecoveryPkce.test.ts` 6/6. Uses the REAL auth-js SDK with mocked HTTP and covers:
  - the S256 challenge equalling the SHA-256 of the stored verifier;
  - the token call carrying `auth_code` + the exact verifier, with the verifier consumed;
  - typed claims → identity;
  - replayed, foreign, provider-rejected and non-recovery-verifier exchanges denied;
  - an exchanged otp-AMR session denied;
  - only the recovery storage key written.
- `accountAuthLifecycle.test.tsx` 30/30 (mocked recovery client). Adds:
  - generic OTP with a correctly forged marker + URL type denied;
  - password/magiclink/totp denied;
  - failed exchange closing the form and stripping the code;
  - the shared client never consulted;
  - MFA wrong-code / success / binding-change;
  - reauthentication_needed being distinct;
  - success requiring a normal sign-in.
- `accountAuthSafety.test.ts` 13/13. Preflight OK.
- No provider writes, emails, Auth writes, settings/template changes or cleanup.

## Remaining acceptance (unmet)
Deployed backend PKCE recovery AMR is UNVERIFIED. It needs one fresh user-assisted request from the corrected staging page, with the link opened in the same browser. Recovery reload/cancel/replay/success and MFA-step outcomes against the real provider are pending. Client gating does not protect direct provider endpoints.

## CORRECTION 2026-11-20: callback/startup defects in ede1cf7 (root review)
Earlier statements in this file that ede1cf7 makes failed/replayed callbacks or cancellation safe are WITHDRAWN. Root reproduced offline, with the exact ede1cf7 ResetPassword/authSafety, a React test renderer and mocked Auth transport (root's local `login-infrastructure/evidence/recovery-review-ede1cf7/reproduction-results.json`; local component observations, not hosted results): six expected behaviours failed and two controls passed.
- `?error=…` or empty `?code=` was stripped, then the page fell through to the cached recovery session and opened password fields.
- INITIAL_SESSION/SIGNED_IN during an unresolved exchange validated the older cached session, opened it, and bumped the generation, so the failed exchange result was ignored.
- Cancel during a deferred exchange did not persist. A late success saved a session that reopened `/reset-password` (reload too).
- Legitimate deferred callback with no cached session: INITIAL_SESSION closed the page permanently before the exchange succeeded.

### Fix (`src/lib/account/recoveryCallback.ts`, ResetPassword)
- Callback presence (code, error, error_code, error_description, tokens, type; query or fragment) is detected separately from validity. Only one well-formed code with no error/token params is exchanged. Errors, empty, malformed and duplicate codes close at once with no cached-session fallback.
- On any callback, the cached recovery session id is denied and every session is blocked until this callback's exchange definitively succeeds. Success binds this page load only to the exchanged session id. Nothing is eligible while the exchange is pending: auth events are ignored then, and the exchange outcome schedules its own validation independent of the event generation.
- Failure, replay, cancellation and completed password changes persist a deny-only gate (`dh-recovery-gate-v1`: block flag + denied session ids), surviving remount and reload. It can only deny. Deleting it returns to the base rule; malformed values deny. Signed fresh `recovery` AMR bound to sub/session_id remains required.
- Cancel during a pending exchange marks it cancelled. A late success is denied and locally signed out only if it is still the stored recovery session, so a newer recovery session and the normal client are never revoked. No password write can be dispatched for it.
- Preserved: operation token, pre-dispatch recheck, truthful in-flight cancel, no retry, late-outcome isolation, MFA step, valid recovery reload.

### Tests (2026-11-20, local only; not hosted provider)
- `accountAuthLifecycle.test.tsx` 46/46 (mocked recovery client). The new "callback gate" suite covers: explicit/fragment errors, empty/malformed/duplicate code, code+error and type-only, each with a cached valid recovery session plus INITIAL_SESSION/SIGNED_IN, remount and reload; a deferred rejected exchange after INITIAL_SESSION/SIGNED_IN/TOKEN_REFRESHED; a legitimate deferred callback with no cached session (INITIAL_SESSION, SIGNED_IN, success → opens; remount/reload keep it); success over an older cached session binding only to the exchanged id; cancel-before-exchange then late success (disposed once, zero updates, closed on remount/reload); a late cancelled exchange not revoking a newer session; cancel with failed sign-out and a completed change staying closed on reload; a malformed gate denying; generic OTP with a forged open gate + intent marker + URL type still closed.
- Run against ede1cf7's ResetPassword with the same tests: 14 of the 16 new cases failed. The control and the newer-session case passed.
- `accountRecoveryCallbackSdk.test.tsx` 5/5: REAL auth-js 2.107.0 + real page/gate, mocked HTTP with a deferrable PKCE token call (the SDK emits the real INITIAL_SESSION/SIGNED_IN): control, explicit error over cached session + reload, deferred 403 exchange over cached session + reload, legitimate deferred success + reload, cancel-before-exchange late success → one local logout, storage cleared, reload closed.
- `accountRecoveryPkce.test.ts` 6/6, `accountAuthSafety.test.ts` 13/13. Build OK; preflight OK; typecheck clean for the changed files.
- Not run: the broad suite. The known unrelated `accountHubSql` fixture failure remains; no global-green claim.

### Remaining acceptance (unmet)
Deployed PKCE recovery AMR, form open, reload, cancel, replay, success and MFA outcomes against the real provider remain unverified pending one fresh user-assisted recovery. Client gating still does not protect direct provider password endpoints.

## User-assisted PKCE recovery results after 9bfdc5f (2026-11-20, user-reported with screenshots)

| Check | Result | Basis |
|---|---|---|
| Same-browser PKCE recovery link -> existing TOTP challenge -> verify -> new password -> sign-in with new password | PASS (user-assisted) | screenshots of challenge/form; sign-in reported |
| Used email link replay | PASS (user-assisted) | rejected without fields, screenshot |
| Fresh recovery: fields persist after reload; gone after Cancel and clean /reset-password reload | PASS (user-assisted UI) | user report |
| Original normal signed-in tab preserved | FAILED as originally expected; reclassified below | signed out after refresh |

### Investigation of the normal-tab sign-out
- App code (concrete): the recovery client uses its own storage key `dh-recovery-pkce-v1`; the SDK's cross-tab BroadcastChannel and storage events are keyed by storage key, so they cannot reach the normal client. Every recovery sign-out uses `scope: "local"`. No app code issues a global sign-out from the reset page. New real-SDK test `src/test/accountRecoveryClientIsolation.test.ts` (mocked transport): recovery local sign-out sends only `logout?scope=local`, removes only the recovery key, emits no `SIGNED_OUT` on the normal client, normal refresh token unchanged. 1/1 pass. No app defect demonstrated.
- Provider semantics (primary source, supabase/auth master `internal/models/user.go` `UpdatePassword`, called from `internal/api/user.go` UserUpdate): a successful password change runs `LogoutAllExceptMe(session)` — deletes every other session of the user, "to ensure reauthentication after password change". The earlier successful recovery password change therefore revokes the normal tab's refresh session; its still-valid access token keeps the tab looking signed in until the next refresh, when refresh fails and the SDK signs out. Deployed version unconfirmed.
- Scoped read-only metadata (exact disposable ID, 2026-11-20 21:02 UTC): 0 sessions now. Consistent with revocation, but cannot time it; causality for the specific tab is a strong hypothesis, not proven.
- Correction to expected outcome: after a completed recovery password change, other sessions ending is intended provider security behaviour, not a failure. "Normal session preserved" applies only to recovery attempts that are cancelled/denied with no password change since the normal session was created. Not changed: no bypass to retain revoked sessions.

### Remaining (unmet)
- Optional decisive checkpoint: sign in normally in tab A, note Security -> Current session start time; in a separate private window run a recovery and Cancel before any password; refresh tab A. Expected: still signed in with the same start time. If signed out, that is an app/provider defect to investigate. Then (optional) complete a recovery password change and confirm tab A signs out on refresh (expected).
- Direct provider endpoint enforcement remains not proven by UI gating; Prompt 3 not complete.
