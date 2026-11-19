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
