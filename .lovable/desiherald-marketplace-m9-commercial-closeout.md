# Marketplace M9 — Monetization, Featured Placement & Commercial Entitlements (closeout)

## What shipped

**Data model**
- `marketplace_promotion_products` — catalogue (code, kind, duration, price, currency, active, sort).
- `marketplace_placement_inventory` — capacity + `sellable` per category × market; default 3 slots.
- `marketplace_promotions` — the ledger (reserved → active → completed/cancelled/refunded, with `source`).
- `marketplace_promotion_checkouts` — Stripe session ↔ reservation link.

**Authority (server-side only)**
- `marketplace_promotion_offers` — the single source of what a listing may buy right now.
- `marketplace_promotion_effective` — a promotion is visible only while the listing is publicly live.
- `marketplace_reserve_promotion` — atomic slot reservation under advisory lock (no oversell).
- `marketplace_activate_promotion` — webhook-only settlement.
- `marketplace_cancel_promotion`, `marketplace_expire_promotions` — lifecycle.
- Admin: `admin_marketplace_commercial_overview`, `_promotions`, `_placement_inventory`,
  `_set_placement_inventory`, `_grant_promotion`, `_promotion_report`.

**Payments**
- `create-promotion-checkout` edge function (embedded checkout, one-time payment, reserves before Stripe).
- `payments-webhook` extended with the `marketplace_promotion` kind.

**Search & analytics**
- `marketplace_search` injects at most 3 promoted slots on page 1, only for relevance/newest sorts.
- Rows carry `is_promoted` / `placement`; the card renders a visible **Promoted** badge.
- `log_marketplace_events` records `placement`, downgrading unverified 'promoted' claims to 'organic'.

**UI**
- Seller: `PromoteListingDialog` (offers → embedded checkout) + Promote action on live listings.
- Admin: `/admin/marketplace?tab=commercial` — KPIs, inventory capacity/sellability, grants, ledger, 30-day report.

## Invariants held
- Moderation outranks money: suspension/expiry suppresses a paid placement without refund logic guessing.
- Money never rewrites relevance beyond capped, labelled slots.
- Grants are recorded at zero revenue so paid demand stays measurable.
- Every admin mutation re-checks `manage_featured` server-side and writes the audit log.

## Not in scope (M10)
Refund automation, self-serve promotion renewal reminders, cross-module bundles with Directory.
