# Stripe test-mode E2E runner (D8B)

Automates the four purchasable directory plans end to end and writes the
PASS/FAIL table straight into
`.lovable/desiherald-directory-d8-billing-activation-closeout.md`
(between the `STRIPE-E2E` markers) plus a machine-readable
`.lovable/stripe-e2e-results.json`.

Covered per case (Premium monthly/annual, Featured monthly/annual):

1. `create-checkout` — server price + ownership authority (no client amount)
2. Provider-hosted embedded checkout paid with a Stripe test card
3. Webhook provisioning → `directory_subscriptions` → D7 entitlements

A case passes only when the entitlement engine reports the expected state —
reaching the return URL never counts as success.

## Run

```bash
E2E_EMAIL=owner@example.com \
E2E_PASSWORD='...' \
E2E_BUSINESS_ID=<business uuid owned by that account> \
python scripts/stripe-e2e/run.py
```

Optional: `E2E_BASE_URL` (default `http://localhost:8080`), `E2E_CASES`
(`premium:monthly,featured:annual`), `E2E_CARD` (e.g. `4000000000000341`
for the failed-payment path), `E2E_TIMEOUT`, `E2E_NO_WRITE=1`.

The runner refuses to start unless `VITE_PAYMENTS_CLIENT_TOKEN` is a
`pk_test_` key, so it can never transact against live. Screenshots of any
failure land in `/tmp/stripe-e2e/`.

The account must own the business and the business must be on Free before
the Premium cases run — otherwise the upgrade path is not offered and the
case reports the reason instead of silently passing.

## Payment failure, grace and downgrade (`failure_run.py`)

Proves the opposite direction of `run.py`: a *failed* payment degrades access
gracefully and never removes the listing from the public directory. It drives
the staff-only, test-mode-only simulator through
`fail` → `exhaust_grace` → `recover` for Premium and Featured, asserting
server truth at each step:

- failure → billing past due with a grace window open in the future
- grace → paid entitlements retained
- grace exhausted → subscription lapsed, entitlements fall back to Free /
  featured placement removed
- recovery → billing active, grace cleared, paid access restored
- after **every** step → an anonymous client can still read the listing and
  its moderation status is unchanged

```bash
E2E_STAFF_EMAIL=staff@example.com \
E2E_STAFF_PASSWORD='...' \
E2E_PREMIUM_BUSINESS_ID=<uuid> \
E2E_FEATURED_BUSINESS_ID=<uuid> \
python scripts/stripe-e2e/failure_run.py
```

Optional: `E2E_BUSINESS_ID` (fallback for either id), `E2E_CASES`
(`premium,featured`), `E2E_KEEP_FAILED=1` (skip recovery and leave the
subscription lapsed for manual inspection), `E2E_NO_WRITE=1`.

The staff account needs `manage_directory_billing`; the runner aborts early if
it does not. Each business must already have a test-mode subscription — run
`run.py` first. Results are written to
`.lovable/stripe-e2e-failure-results.json` and into the D8 closeout between the
`STRIPE-E2E-FAILURE` markers.

## Cross-owner billing authority (`authority_run.py`)

Security runner. Proves that no signed-in user can spend, cancel or manage
billing for a business they do not own, and that privileged billing RPCs are
not callable from the client at all.

For both directions (owner A → business B and owner B → business A) it asserts
a DENIED server response for: checkout on a foreign business, the billing
portal (the cancellation path) on a foreign business, checkout with an unlisted
plan code or unsupported interval, direct calls to `billing_authorize_checkout`
/ `billing_authorize_portal` / `billing_provision_business_plan`, the staff-only
failure simulator, and reads of the other business's subscription rows. It also
checks anonymous checkout and portal calls return 401.

Every denial is paired with a positive control on the caller's **own** business,
so a server outage can never masquerade as a passing security run.

```bash
E2E_A_EMAIL=ownerA@example.com E2E_A_PASSWORD='...' E2E_A_BUSINESS_ID=<uuid> \
E2E_B_EMAIL=ownerB@example.com E2E_B_PASSWORD='...' E2E_B_BUSINESS_ID=<uuid> \
python scripts/stripe-e2e/authority_run.py
```

Use two separate accounts owning different businesses. Results land in
`.lovable/stripe-e2e-authority-results.json` and in the D8 closeout between the
`STRIPE-E2E-AUTHORITY` markers. Exit code is non-zero if any assertion fails.
