# create-portal-session

- Portal authorization resolves only via service-only billing_authorize_portal_payer_v1 (recorded original payer of the single current subscription in the exact environment, with a matching customer record); ownership, roles, staff permissions, the professional flag and submitted customer IDs confer nothing. Keeps payer rights independent of role changes and prevents cross-environment customer use.
- Every refusal is one generic message and the provider customer ID never leaves the function; the legacy owner/staff check has no execute grant and must not be re-granted.
- Browser entry points read current-caller lists (billing_my_payer_subscriptions_v1, billing_delegate_checkout_options_v1) and import no provider code until an explicit checkout click.
