# Marketplace M10.2 — Pilot Blocker Remediation & Gate Hardening (Closeout)

**Objective:** remove the technical and product-policy blockers preventing a controlled Marketplace pilot, while keeping paid Featured disabled and Marketplace state in `development`.

## 1. Gate bypass closed (blocker #1)

Public traffic no longer touches marketplace base tables. `SELECT` was revoked from `anon` on
`classifieds_listings`, `seller_profiles` and `marketplace_listing_media`; all public reads now flow through
security-definer authorities that apply launch state, pilot scope, test-inventory exclusion and seller-field
redaction server-side:

| Surface | Authority |
| --- | --- |
| Listing detail | `marketplace_get_public_listing(_id)` |
| Seller profile | `marketplace_get_public_seller(_ref)` |
| Cross-module strips / related | `marketplace_public_recent_listings(...)` |
| Sitemap generation | `marketplace_public_sitemap_listings()` |
| Search / browse | `marketplace_search(...)` |
| Inquiries | `marketplace_create_inquiry(...)` |

Verification: anonymous PostgREST reads of `classifieds_listings` and `seller_profiles` return
`42501 permission denied`; the readiness board's live privilege probes (`anon_can_read_listings`,
`anon_can_read_sellers`) both report `false`.

Frontend rewired: `ClassifiedListing.tsx`, `SellerProfile.tsx`, `NewsArticle.tsx`,
`InquiryDialog.tsx`, `scripts/generate-sitemap.ts`.

Seller profile routes now key on the public `seller_profiles.id` reference — auth user IDs are no longer
present in URLs or client payloads.

## 2. Pilot scope controls (blocker #2)

`marketplace_launch_settings` gained `pilot_category_slugs` and `pilot_cities`, enforced by
`marketplace_in_pilot_scope(...)` inside every public authority. In `pilot` state, only in-scope
categories/cities are discoverable, so the pilot can be opened to a narrow slice of inventory without
exposing the full catalogue.

## 3. State machine hardened

`admin_marketplace_set_launch_state` now requires a written reason (min. 10 chars) and only permits
ordered transitions:

```
development      -> internal_testing, paused
internal_testing -> development, pilot, paused
pilot            -> internal_testing, live, paused
live             -> pilot, paused
paused           -> development, internal_testing, pilot, live
```

(Verified directly against the transition helper.) Every change is written to the audit log with actor and
reason. `MarketplaceLaunchTab.tsx` renders only legal next states and blocks submission without a reason.

## 4. Test inventory isolation

`classifieds_listings.is_test` added; the 20 seed listings are flagged. Test rows are excluded from public
authorities, from inquiry creation, and — as of this pass — from `log_marketplace_events`, so pilot funnel,
category and location analytics contain only real buyer demand.

## 5. Product policy surface

`/marketplace/guidelines` (`MarketplaceGuidelines.tsx`) publishes prohibited items, meet-up safety rules and
an explicit money-handling disclaimer: Desi Herald does not process payments, shipping or refunds, and all
transactions are directly between buyer and seller. Linked from the listing detail safety panel.

## 6. Commercial posture unchanged

Paid Featured remains disabled: `featured_checkout_enabled` is off, commercial readiness is tracked on a
separate board from core readiness, and the launch state remains `development`. No pricing or checkout
surface is reachable by sellers.

## Verification summary

- Typecheck: clean.
- Unit/E2E suite: 16/16 passing.
- Browser smoke (anonymous, gate closed): guidelines page renders; listing detail correctly returns the
  unavailable state; marketplace index renders without gate leakage.

## Remaining before pilot (product decisions, not code)

1. Choose and set the pilot category slugs and cities.
2. Move state `development -> internal_testing` with a written reason and run staff-side walkthroughs.
3. Clear the core readiness board, then transition to `pilot`.
