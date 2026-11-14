# DesiHerald Deals — D3 Closeout
Redemption, claims, saves & engagement analytics

## Funnel now measured end to end
Search → Impression → Detail view → CTA (website / phone / directions / promo code) →
Save → Claim → Voucher issued → Redemption.

Observational events (search, impression, detail view, CTAs) are emitted by the
client through `log_deal_events`. Conversion events (save, unsave, claim,
voucher issued, voucher redeemed) are authored **server-side only** — the
ingestion RPC explicitly drops them if a browser tries to send them.

## Database
- `deal_events` (+ `deal_event_type` enum): private event store. Readable only by
  the owning business and staff. Owner/staff traffic is flagged and excluded from
  reporting.
- `log_deal_events(jsonb, text, text)` — batched, rate limited (1000/session/hour,
  50 per call), timestamp-clamped, PII-free. Deal-derived business/category/city
  are resolved server-side, never trusted from the client.
- `deals_toggle_save` / `deals_my_saves` — saves persisted in `deal_saves`;
  new saves require the deal to be publicly live; `save_count` maintained.
- `deals_claim` — idempotent claim with `business_id`, expiry inherited from the
  deal, rate limit 20/hour, unique per (deal, user) while not void.
- `issue_deal_voucher` — re-checks live/public eligibility and inventory at issue
  time, one open voucher per deal per user, 10/hour cap, writes a backing claim,
  an analytics event and an audit record.
- `redeem_voucher` — canonical Directory ownership or staff only, refuses already
  redeemed / void / expired vouchers, rate limited, logs to
  `deal_redemption_logs` + audit.
- `deals_void_voucher`, `deals_lookup_voucher` — authorized merchant tools.
- `deals_owner_performance(business, days)` and `admin_deals_performance(days)` —
  real per-deal and platform funnel metrics.
- Removed leftover `anon` grants on `deal_saves`, `deal_claims`, `deal_vouchers`,
  `deal_redemption_logs`; direct client INSERTs on saves/claims are gone (RPC only).

## Frontend
- `src/lib/analytics/dealsEvents.ts` / `dealsTrack.ts` — Deals analytics client,
  same fail-safe batching contract as Directory/Marketplace; started in `main.tsx`.
- `src/lib/deals/engagement.ts` + `src/hooks/useDealEngagement.ts` — typed RPC
  wrappers and hooks for saves, claims, vouchers and performance.
- `DealDetail` — server-backed Save button, detail-view tracking, phone/website/
  directions/promo-code CTA tracking.
- `DealResultCard` — session-deduped impressions on every deal surface.
- `DealsSearch` — one search event per settled result set, zero-result flagged.
- `CardActions` — deals now save to the database; localStorage is no longer the
  source of truth for deal saves.
- `MerchantRedeem` — "Check code" lookup before redemption, with status and
  already-redeemed warnings.
- `MerchantAnalytics` — mock charts replaced with real owner performance
  (impressions, views, contacts, saves, claims, vouchers, redemptions, rates).

## Canary
- Anonymous `log_deal_events` batch accepted the search event (zero_result true)
  and silently dropped a forged `deals_voucher_redeemed` event.
- Anonymous `deals_toggle_save` → "Please sign in to save deals."
- Anonymous `issue_deal_voucher` → permission denied.
- Canary event row deleted; `deal_events` is back to a clean baseline.
