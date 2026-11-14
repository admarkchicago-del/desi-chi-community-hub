# Desi Herald — Business Directory
## Phase D9 Closeout: Commercial Launch, Sales Operations & Featured Inventory

Status: **Implemented and verified** (live database + browser verification)

---

## 1. Launch product structure

| Product | Price | Term |
|---|---|---|
| Free | $0 | ongoing |
| Premium | $29 / month | subscription |
| Featured | $49 | fixed 30-day campaign |
| Founding Premium | $19 / month for 6 months | then standard Premium |
| Founding Featured | $29 | first 30-day campaign |

Prices live in `directory_offers` (composite key `(code, environment)`), so
test and live pricing never mix and pricing is configurable without a code
deploy. `directory_billing_prices` remains the Stripe mapping layer.

## 2. Founding Business Program

`founding_program` (singleton config row) + `founding_members`. 150 slots,
tracked and enforced server-side. Enrolment is a permission-checked RPC, and
membership drives a Founding recognition badge.

## 3. Featured inventory

- Sold per **city × category** market (`featured_markets`), fixed 30-day
  campaign (`featured_campaigns`) — never a permanent position.
- **Maximum 3 positions per market.**
- `reserve_featured_campaign` takes a `pg_advisory_xact_lock` on the market,
  so simultaneous purchases cannot oversell. Verified with a concurrency
  edge function: of parallel attempts against a 1-slot market, exactly one
  succeeded.
- Sold-out markets report the next availability date instead of taking money.
- Featured is **labelled paid promotion** and does not touch organic ranking,
  verification or review scores.

## 4. Sales operations

- `directory_opportunities` + `directory_opportunity_activities`.
- **Upgrade score 0–100** (`directory_upgrade_score`): audience demand 30,
  customer intent 30, business engagement 25, commercial fit 15 — computed
  from real directory activity, not estimates.
- Staff RPCs for complimentary access, service recovery and Founding enrolment,
  all audited; anonymous EXECUTE revoked on every mutating commercial function.

## 5. UI delivered

**Staff** — `/admin/commercial` (`AdminCommercial.tsx`), gated on `revenue` or
`crm`: KPI header (published, paying, MRR, ARPA, live campaigns, hot
opportunities, payments needing attention, founding members) plus tabs
`OpportunityQueue`, `FeaturedInventoryPanel`, `FoundingProgramPanel`,
`RetentionQueue`, `OfferCatalogue`.

**Owner** — new **Featured** tab in `DashboardBusinesses`
(`OwnerFeaturedPanel.tsx`): market availability or sold-out with next opening,
live campaign window, and a before/during comparison of impressions, profile
views, contact actions and inquiries so results are measured against a real
baseline.

## 6. Verification (live, this environment)

- `/admin/commercial` loaded as staff: 14 published listings, 5 paying, $78
  MRR, real opportunity cards with score breakdowns (e.g. Usmania Chinese
  WARM 41), and 10 markets rendered with 0/3 sold and correct "Not open for
  sale" state.
- Owner **Featured** tab rendered the honest unavailable state for
  Restaurants in Chicago rather than offering an unsellable position.
- Concurrency test: capacity respected under simultaneous reservation.
- Authorization: anonymous and non-revenue authenticated users denied on all
  commercial RPCs.
- TypeScript clean (`tsgo --noEmit`); no new console errors.

## 7. Known limitations / next steps

- Featured markets ship closed; staff must open each market for sale.
- Featured rotation is position-based; no impression-weighted rotation yet.
- Founding pricing is seeded in test environment offers — live offers must be
  created before production launch.
- Renewal outreach is a queue, not an automated email sequence.
