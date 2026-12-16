# create-checkout

- Entitlement-gated capabilities resolve only via private.identity_entitled (explicit capability+facet case, else false); business billing.manage is directory checkout eligibility only, delegated via the current-caller RPC reusing native validation; portal stays owner/payer-only. Keeps finance default-deny.
- Owner/staff use the native service-only authorization first; open-session reuse is limited to the same payer and environment so one payer never receives another's client secret.
- Organizer billing.manage and promotions.spend_authorized are eligible only from private operator-managed approval rows for exactly that facet (current, unrevoked, time-bound; budgets USD with a positive cap); no linked-facet, ownership, role or business-billing inference, no API write path. Eligibility authorizes no charge; a spend executor must bind budget, amount, currency and balance atomically.
