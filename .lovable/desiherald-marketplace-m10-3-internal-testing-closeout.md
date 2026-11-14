# Marketplace M10.3 — Internal Testing, Real Seller Cohort & Pilot Preparation

Closeout report. State at end of phase: **internal_testing**, public disabled, paid featured off.

## 1. What M10.3 set out to prove

Before real neighbours are invited in, the marketplace has to be proven with real
accounts doing real things: post a listing, get it reviewed, see it live, contact a
seller. M10.3 built the instrumentation for that, ran the journey end to end, and
measured how much genuine supply actually exists.

## 2. Cohort model

`seller_profiles.cohort` now labels every account as `real`, `internal`, `seed` or
`demo`. Only `real` counts as supply. Seed inventory is flagged `is_test` and is
excluded from readiness, analytics and the pilot verdict.

Because a person can publish before completing a seller profile, the readiness
report also counts sellers who have genuine (non-seed) listings but no profile
row. Without this the board under-reported real supply as zero.

Staff can reclassify any account through `admin_marketplace_set_seller_cohort`,
which writes to the audit log.

## 3. Readiness authority

`admin_marketplace_pilot_readiness()` is the single source of truth behind the new
**Pilot cohort** tab in Marketplace Operations. It reports:

- real sellers recruited vs. threshold, sellers actually publishing, real active listings
- seller drop-off funnel: recruited → started → submitted → active
- supply by category and by city, with a per-category "browsable" verdict
- moderation turnaround (submitted, pending, rejected, oldest wait, average review time)
- inquiry response health (received, read, replied, reply rate)
- seed inventory count, always shown separately so nobody mistakes it for demand

Thresholds (`pilot_min_sellers`, `pilot_min_active_per_category`,
`pilot_min_active_total`) live in launch settings and are editable.

## 4. Internal testing run (executed)

| Step | Result |
| --- | --- |
| Move state development → internal_testing | Pass, with reason recorded |
| Seller workspace loads | **Failed first, fixed** (see defects) |
| Post listing via public form | Pass — lands in Pending review |
| Staff moderation approve | Pass — status active, 45-day expiry applied |
| Public listing page renders | Pass for staff; public still gated |
| Contact seller while switch off | Correctly blocked: "temporarily unavailable" |
| Contact seller with switch on | Reaches business rules ("this is your own listing") |
| Anonymous raw table reads | Blocked (42501 / empty) on listings, sellers, media, inquiries, promotions, events |
| Anonymous staff RPCs | Blocked (401 / 404) |
| Anonymous discovery while not public | Returns empty, as designed |

The test listing was flagged `is_test` afterwards so it never counts as real supply.

## 5. Defects found and fixed

1. **Signed-in users had no database access to the marketplace (critical).** The
   M10.2 lockdown revoked privileges from every role, not just anonymous visitors.
   The seller workspace failed with "permission denied for table
   classifieds_listings", and saved items, media and inquiries were equally dead.
   Grants restored for signed-in users and background services; anonymous access
   stays closed, category lists remain public.
2. **Buyer contact could not be tested before pilot.** The gate allowed inquiries
   only in pilot or live, so the most important flow was unverifiable. Staff can
   now exercise inquiries and checkout during internal testing when the operator
   switches them on. Public behaviour is unchanged.
3. **Readiness ignored sellers without a profile**, reporting zero real supply
   while two genuine listings existed. Fixed as described in section 2.
4. **Admin listings showed "Unknown" for every seller.** Now shows a clear
   "no profile" state with a short account reference and the listing's contact
   email so staff can still act.

## 6. Where supply stands

- Real sellers recruited: **3** (threshold 15)
- Sellers publishing: **2**
- Real active listings: **2** (threshold 25)
- Category depth: Electronics 1, Other 1 — no category is browsable yet
- Geography: Chicago, IL only
- Seed listings excluded: 21

Verdict: **seller cohort short, inventory short.** The machinery is proven; the
supply is not there yet.

## 7. Recommended next steps before pilot

1. Recruit and onboard real sellers until at least one or two categories reach
   roughly ten active listings each — depth in a few categories beats one listing
   spread across many.
2. Keep every recruited account labelled `real` and every internal experiment
   labelled `internal` or flagged `is_test`.
3. Watch moderation turnaround during recruitment; the target is same-day review
   while volume is small.
4. Once inventory clears the thresholds, set pilot categories and cities, then
   move to `pilot` with inquiries switched on. Checkout and live billing stay off
   until the pilot produces real inquiry volume.
