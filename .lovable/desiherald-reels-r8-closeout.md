# Reels R8 — Featured, Sponsored & Commercial Reels (closeout)

## What shipped

**Data model**
- `reel_promotion_products` — catalogue (kind, duration, price, provider price refs per environment).
- `reel_placement_inventory` — capacity + `sellable` per category × city × state; default 3 slots.
- `reel_promotions` — the ledger (reserved → active → completed/cancelled/refunded, with `source`, `environment`).
- `reel_promotion_checkouts` — payment session ↔ reservation link.

**Authority (server-side only)**
- `reels_promotion_offers` — the single source of what a reel may buy right now.
- `reels_promotion_effective` — a placement delivers only while the reel is publicly live.
- `reels_reserve_promotion` — atomic slot reservation under advisory lock (no oversell).
- `reels_authorize_promotion_checkout` — ownership + price + capacity authority (service role only).
- `reels_activate_promotion` (webhook settlement), `reels_cancel_promotion`, `reels_expire_promotions` (hourly).
- Staff: `admin_reels_commercial_overview`, `_promotions`, `_placement_inventory`,
  `_set_placement_inventory`, `_grant_promotion`, `_promotion_report`, `_promotion_delivery`.

**Payments**
- `create-reel-promotion-checkout` edge function (embedded checkout, one-time payment, reserves before Stripe).
- `payments-webhook` extended with the `reel_promotion` kind; unsettled sessions return the slot.

**Delivery & telemetry**
- `reels_public_feed` injects at most 3 promoted slots and carries `placement` / `promotion_kind`.
- `reels_track_events` verifies `placement` server-side, downgrading unverified 'promoted' claims to 'organic'.

**UI**
- Player: always-visible disclosure ("Sponsored · advertiser", "Promoted", "Featured").
- Creator: `PromoteReelDialog` (offers → embedded checkout), placement badge and paused-placement notice.
- Staff: `/admin/reels?view=commercial` — KPIs, capacity, grants, ledger, 30-day product report.

## Invariants held
- Moderation outranks money: unpublishing suppresses a paid placement immediately.
- Paid slots are capped and labelled; organic ranking is never for sale.
- Grants are recorded at zero revenue and consume real inventory, so paid demand stays measurable.
- Every staff mutation re-checks `reels_can_commercial` and writes the audit log.

## Not in scope (R9)
Refund automation, renewal reminders, advertiser self-serve reporting, cross-module bundles.
