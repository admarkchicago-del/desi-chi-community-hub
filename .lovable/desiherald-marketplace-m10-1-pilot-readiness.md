# Desi Herald Marketplace — M10.1 Final Go-Live Review & Controlled Pilot Plan

Review date: 2026-08-09. Read-only decision task. **No launch state was changed.**
Note: the M10 closeout exists as `.lovable/desiherald-marketplace-m10-launch-gate-closeout.md`
(the filename in the request, `...m10-launch-readiness-closeout.md`, does not exist).

---

## 1. Current State (source of truth: `marketplace_launch_settings`)

| Control | Value |
|---|---|
| State | `development` |
| Public availability (`public_enabled`) | **false** |
| Seller submissions | ON (irrelevant while non-public; staff-only path) |
| Buyer inquiries | ON in settings, effectively OFF (gate returns false while non-public) |
| Featured checkout | OFF |
| Live billing | OFF |
| `went_live_at` | null |
| `status_message` / `pause_reason` | null |

Anonymous probe of `marketplace_launch_status` confirms `public_enabled=false`,
`checkout_enabled=false`, `inquiries_enabled=false`.

---

## 2. Kill Switch Verification

All controls are implemented as SECURITY DEFINER functions with `search_path=public`,
gated by `marketplace_permission(uid,'manage_settings')` → **admin / super_admin only**.

| Control | Server enforced | RBAC | Audit event | Fail-safe | Result |
|---|---|---|---|---|---|
| Master availability | `marketplace_public_enabled()` used by `marketplace_search` | yes | `marketplace_launch_state` | yes (defaults closed) | PASS* |
| Submissions | `marketplace_action_allowed('submissions')` in `classifieds_guard_protected` | yes | `marketplace_launch_switch` | yes | PASS |
| Inquiries | gate inside `marketplace_create_inquiry`; anon has **no INSERT grant** on `marketplace_inquiries` (verified 42501) | yes | yes | yes | PASS |
| Featured checkout | gate inside `marketplace_reserve_promotion` | yes | yes | yes | PASS |
| Live billing | separate boolean, independent of checkout | yes | yes | yes | PASS |

Anonymous calls to `admin_marketplace_set_launch_state`, `admin_marketplace_set_launch_switch`
and `admin_marketplace_launch_readiness` all return `42501 Not authorized.` — no client mutation path.

\* **Gap (P1):** direct PostgREST read of `classifieds_listings` still returns active listings to
anonymous callers while the state is `development`. The canonical RPC (`marketplace_search`)
correctly returns `[]`. The RLS SELECT policy on the table does not consult
`marketplace_public_enabled()`. No private data is exposed (these are intended-public listing
fields), but the master gate is bypassable via the raw table endpoint.

---

## 3. Transition Authority

Lifecycle enum: `development → internal_testing → pilot → live`, plus `paused`.
Transitions are only possible through `admin_marketplace_set_launch_state`.
Every call writes `admin_audit_log` with actor, timestamp, prior state, new state and reason.

**Gap (P1):** `_reason` is optional (nullable). A state change or pause can be recorded with
`reason: null`. Requirement 35 (explicit reason) is not enforced server side, and the admin
console does not require the textarea either.

**Gap (P2):** transitions are unordered — an admin can jump `development → live` directly.
Acceptable given the narrow role, but there is no staged guard.

No automatic go-live path exists: nothing in build, webhook, cron or readiness code writes `state`.

---

## 4. Inventory, Seed / Test Data

22 active listings, 0 in any other status. **20 of 22 are seed rows**: all share
`seller_id = 00000000-0000-0000-0000-000000000001` and `contact_email = seller@example.com`,
all created 2026-06-02, all expiring 2026-09-08, 8 flagged `is_featured = true` with no
underlying promotion record.

| Class | Count | Items |
|---|---|---|
| REAL / PRODUCTION READY | 2 | "Iphone 11 pro" (Chicago, real seller), "Tandoor For sale" (Chicago, real seller) |
| SEED — REMOVE/HIDE BEFORE PILOT | 20 | all `seller@example.com` rows |
| DEMO / TEST | 0 additional | — |

**Cleanup list (not executed):**
1. Set `status = 'archived'` (or delete) for the 20 listings where `seller_id = '00000000-0000-0000-0000-000000000001'`.
2. Clear `is_featured` on those 8 seed rows — they are cosmetic, not entitlement-backed, and would misrepresent Featured supply.
3. Leave the 2 real listings untouched.

Other objects: sellers = 1 real `seller_profiles` row (display name "A", no city/state, no verification
flags); inquiries = 0; reports = 0; `marketplace_events` = 0; promotions = 0; checkouts = 0;
placement inventory = **0 rows**; audit log contains 1 marketplace event (`inquiry_created`).

**Analytics baseline is clean** — zero marketplace events means no test traffic is contaminating
the pre-pilot baseline. Nothing to exclude or tag.

---

## 5. Category Review

Only 6 of 48 active categories hold any inventory (all from seed except two Chicago listings).

| Category | Active | Classification | Note |
|---|---|---|---|
| Electronics | 4 | PILOT ENABLE | 3 seed + 1 real; highest natural demand |
| Furniture | 3 | PILOT ENABLE | low moderation risk |
| Services | 3 | NEEDS POLICY REVIEW | unlicensed-service and pricing claims risk |
| Vehicles | 3 | HOLD | title/odometer/curbstoning fraud risk, no policy |
| Rentals & Housing | 3 | HOLD | fair-housing exposure, no policy |
| Jobs & Gigs | 3 | HOLD | overlaps the Jobs module; duplicate-supply confusion |
| Tuition & Classes | 2 | NEEDS POLICY REVIEW | minors/background-check expectations |
| Other | 1 | HOLD | catch-all, unmoderatable |
| 40 remaining | 0 | HOLD | zero supply |

Real, non-seed supply after cleanup: **2 listings (Electronics, Food/equipment)** — not enough
to open a category to public buyers.

---

## 6. Geography Review

All inventory is Chicago metro: Naperville 6, Chicago 5, Schaumburg 4, Wheeling 2, Lombard 2,
Bolingbrook 2, Edison Park 1. After seed removal: **Chicago city only (2 listings)**.

Recommended pilot market when supply exists: **Chicago metro (Chicago + Naperville + Schaumburg)**
— a single moderation zone, matching the Directory's strongest market. No second market.

---

## 7. Seller Identity

One real seller profile: account exists, `/dashboard/marketplace` accessible, but
`email_verified = false`, `identity_verified = false`, `badge = none`, no city/state, and no
Directory business association. There is no documented seller onboarding brief covering inquiry
handling, expiry/renewal or Featured. Seller cohort readiness: **FAIL** — a pilot needs a
recruited cohort (target 15–25 sellers), which does not exist.

---

## 8. Notification Readiness

- **In-app inquiry notifications: PASS.** `marketplace_inquiry_notifications` exists, is written by
  `marketplace_create_inquiry`, and surfaces in the seller inquiry centre.
- **Seller email inquiry alerts: NOT CONFIGURED.** No email domain is configured for the project;
  no outbound sender exists. Unchanged since M4.
- **Moderation/state notifications:** in-product state is clear (status, moderation reason, expiry
  and renewal fields are all surfaced in the seller workspace and admin console). No email.

**Recommendation:** a *closed* pilot with a hand-recruited cohort can run on in-app notifications
only, provided sellers are told at recruitment that they must check the dashboard. For any open or
paid Marketplace launch, seller email inquiry alerts are **required** — an unanswered inquiry is the
single most damaging pilot failure mode. Do not configure a placeholder sender domain.

---

## 9. Commercial Readiness

### Pricing inventory

| Product | Code | Price | Duration | Placement | Environment | Approved? |
|---|---|---|---|---|---|---|
| Featured — 7 days | `mkt_featured_7` | $9.00 | 7 d | featured_placement | TEST (provider_price_id = `mkt_featured_7`, a placeholder, not a Stripe price ID) | **PRODUCTION PRICING NOT APPROVED** |
| Featured — 30 days | `mkt_featured_30` | $29.00 | 30 d | featured_placement | TEST (placeholder price ID) | **PRODUCTION PRICING NOT APPROVED** |
| Spotlight — 7 days | `mkt_spotlight_7` | $19.00 | 7 d | spotlight | TEST (placeholder price ID) | **PRODUCTION PRICING NOT APPROVED** |

No promotional or complimentary products exist. No business approval is documented anywhere in
the repo or database.

### Featured capacity

`marketplace_placement_inventory` contains **0 rows**. No scope, category, geography, slot count,
paid density cap or rotation rule has been configured. `marketplace_search` will inject up to 3
promoted slots on page 1, but with 2 real organic listings any single purchase would make paid
content dominant — a trust failure.

### Commercial terms

No seller-facing terms exist for Featured: no description of what is purchased, placement type,
duration, sponsored disclosure text, "no guaranteed inquiries/sales" statement, suspension or
expiry behaviour, or refund/cancellation rules. Classification: **MISSING**. Paid Featured must
therefore remain disabled.

### Featured pilot decision

**OPTION A — Featured disabled during pilot.** Pricing unapproved, price IDs are placeholders,
capacity unconfigured, terms missing, cohort too small to fill organic inventory.

### Production payment mode

Test and live environments are separated (`billing_environment` enum, live-billing kill switch OFF).
Webhook handling exists for promotion checkout. Production products/prices are **not** configured
(placeholder provider price IDs). Stripe production configuration: **FAIL**. No secrets inspected.

---

## 10. Policy & Trust Language

- No Marketplace user policy surface exists: posting rules, prohibited listings, seller/buyer
  responsibility, Desi Herald's role, transaction responsibility, abuse reporting, removal and
  suspension, privacy. **All MISSING.** (Reporting is implemented as a feature but has no stated policy.)
- Trust copy: `SellerBadge` renders "Verified Seller", "Verified Business" and "Trusted Member".
  No seller currently holds any badge and no written criteria exist for granting them. The claim is
  not yet false in production, but the badge policy must be documented before any badge is granted.
- No "Guaranteed", "Best" or "Desi Herald recommends" claims found in Marketplace copy.
- Featured items render a "Promoted" badge — commercial disclosure is present.
- Buyer transaction boundary: the product does not imply escrow, purchase protection, verified
  payment or refund protection. However, there is no explicit statement that Desi Herald only
  facilitates discovery and inquiries. This must be stated before buyers are invited.

---

## 11. Operations

### Moderation capacity (current)
Pending listings: 0. Reports: 0. Suspended: 0. Backlog: none. Oldest pending record: none.
Recommended internal targets (non-contractual): listing review within one business day; reports
triaged within one business day; inquiries expected to be answered by sellers within 48h (already
measured by the readiness board).

### Abuse readiness
Staff can act entirely from `/admin/marketplace` without a database console: approve/reject/suspend
listings, resolve reports, adjust seller trust, edit taxonomy, and pause submissions/inquiries
globally. Duplicate-listing detection is manual (no automated dedupe). Abusive-inquiry handling has
no dedicated tool beyond rate limiting and report review — **P2 limitation**.

### Support runbook (pilot)
1. **Seller cannot find listing** → check `status`, `moderated_at`/`moderation_reason`, `expires_at`,
   suspension, `category_id`/`subcategory_id` set, then `marketplace_search` eligibility.
2. **Seller didn't receive inquiry** → check `marketplace_inquiries` row exists, `seller_id`
   attribution matches listing, `marketplace_inquiry_notifications` row created, seller signed in
   with the owning account. Email is expected to be absent during pilot.
3. **Buyer reports seller** → Admin → Marketplace → Reports; suspend listing and/or downgrade seller
   trust; all actions land in the audit trail.
4. **Featured not showing** → check promotion record and dates, listing eligibility (active, not
   suspended/expired), placement inventory capacity, query relevance. During pilot Featured is off.
5. **Payment issue** → checkout session row, Stripe payment state, webhook event, entitlement
   provisioning. Not applicable while checkout is off.
No routine case requires ad-hoc SQL.

### Payment failure runbook
Not applicable for this pilot (Featured checkout OFF). If paid Featured is later enabled, document
card failure, abandoned checkout, webhook delay, duplicate-charge concern, paid-but-suspended,
refund request and sold-out placement before activation. No automatic refund behaviour exists today
and none should be implied.

### Rollback controls (verified by design and RBAC probe)
Pausing submissions leaves published inventory intact; pausing inquiries leaves listings visible and
existing inquiries untouched; pausing checkout leaves organic Marketplace live; pausing Marketplace
hides the storefront while preserving all data. Recovery is the inverse switch call, audited.
Recovery steps: Admin → Marketplace → Launch → set the affected switch back ON, or set state back to
`pilot`/`development` with a reason.

---

## 12. Analytics Baseline (pre-pilot, real)

| Metric | Value |
|---|---|
| Listings (all) | 22 (2 real after seed cleanup) |
| Active listings | 22 (2 real) |
| Sellers | 1 |
| Searches | 0 |
| Zero-result searches | 0 |
| Impressions / views / saves | 0 |
| Inquiries | 0 |
| Replies | 0 |
| Renewals | 0 |
| Featured activity | 0 |

No test analytics to exclude — `marketplace_events` is empty.

### Pilot KPI board
Supply: active listings, new submissions, approvals, active sellers.
Demand: searches, listing views, zero-result search rate.
Conversion: inquiries, view→inquiry rate, inquiry→reply rate.
Trust: reports, suspensions, spam inquiries.
Operations: moderation backlog, inquiry notification failures, search errors.
Commercial (if enabled): Featured occupancy, purchases, revenue, Featured-attributed inquiries.
No numeric success targets are set — there is no historical evidence to set them from.

### Pilot health gates (pause triggers)
Marketplace search error spike; inquiry creation failures; expiry job leaving expired listings active
(already a blocking readiness check); payment webhook failure; pending-listing backlog older than 48h;
report volume spike; any privacy/security regression. These map to existing readiness-board signals,
so no new alerting surface is required.

---

## 13. Readiness Board Accuracy

All ten indicators derive from `admin_marketplace_launch_readiness`, a SECURITY DEFINER RPC that
aggregates live table counts; none are UI-derived and the RPC rejects non-staff callers.

| Board item | Truth source | Real | Updates |
|---|---|---|---|
| Live inventory | count of publicly live listings | yes | yes |
| Taxonomy active | active `marketplace_categories` | yes | yes |
| Moderation queue drained | pending + >48h stale pending | yes | yes |
| Expiry job healthy | expired rows still `active` | yes | yes |
| Reports triaged | open `classified_reports` | yes | yes |
| Inquiries answered | open + unanswered >48h | yes | yes |
| Listing media | live listings without media | yes | yes |
| Commercial inventory | sellable markets + active promotions | yes | yes |
| No stuck reservations | unpaid reservations >2h | yes | yes |
| Analytics flowing | `marketplace_events` last 24h | yes | yes |

Failure test: with `marketplace_events` at 0 rows the "Analytics flowing" check is currently
reporting FAIL, and with `marketplace_placement_inventory` empty "Commercial inventory" reports
FAIL — the board is demonstrably not permanently green and detects real missing dependencies.
No destructive simulation was needed or performed.

---

## 14. Security Recheck

| Probe | Result |
|---|---|
| Public sees only public data via canonical RPC | PASS (`marketplace_search` → `[]` while non-public) |
| Master gate on raw table endpoint | **FAIL** — `GET /classifieds_listings` returns active rows to anon |
| Anonymous inquiry insert | PASS (42501, no grant) |
| Launch state mutation by anon | PASS (42501) |
| Launch switch mutation by anon | PASS (42501) |
| Readiness RPC by anon | PASS (42501) |
| Staff RBAC narrowness | PASS (`manage_settings` = admin/super_admin only) |
| All launch functions `SECURITY DEFINER` + fixed `search_path` | PASS |
| Reports privacy | PASS (no anon read path) |
| Seller profile exposure | WARN — `seller_profiles.user_id` is anon-readable (auth user ID enumeration) |

Typecheck: PASS. Production build: PASS (13.4s; single 3.1 MB bundle warning, pre-existing).

---

## 15. Blockers

**P0 — no pilot possible**
1. Real supply is 2 listings from 2 sellers. There is no Marketplace to pilot.
2. 20 of 22 listings are seed rows with `seller@example.com`; publishing them would present fake supply as real inventory.
3. No Marketplace user policy coverage at all (posting rules, prohibited listings, responsibility, Desi Herald's role, removal, privacy).

**P1 — must fix before pilot**
4. Master launch gate is bypassable through the raw `classifieds_listings` PostgREST endpoint.
5. Administrative reason is optional on every launch-state and kill-switch change.
6. No seller cohort recruited; the one real seller profile is unverified and incomplete.
7. No explicit buyer-facing statement that Desi Herald facilitates discovery/inquiry only and does not process the transaction.
8. Seller badge criteria undocumented while "Verified Seller"/"Trusted Member" labels are shippable.

**P2 — acceptable pilot limitations**
9. Seller inquiry email alerts unavailable (in-app only) — acceptable for a closed cohort, not for open launch.
10. Launch-state transitions are unordered (`development → live` is possible for an admin).
11. No automated duplicate-listing detection; no dedicated abusive-inquiry tooling.
12. Featured, pricing, placement capacity and commercial terms all unready — Featured stays off.

**P3 — post-pilot**
13. Bundle size / code splitting. 14. Formal SLA definition. 15. Featured rotation and density rules.

---

## 16. Readiness Decisions

| Track | Decision |
|---|---|
| Free Marketplace | **NOT READY** (supply, seed data, policy) |
| Marketplace Inquiries | **NOT READY** (technically sound; blocked by supply and policy) |
| Featured Complimentary | **NOT READY** (no capacity config, no terms) |
| Paid Featured | **NOT READY** (pricing unapproved, placeholder price IDs, terms missing) |

---

## 17. Recommendation

**OPTION A — REMAIN IN DEVELOPMENT.**

Top reasons: the launch-control machinery is sound and correctly closed, but the *product* has
essentially no real inventory (2 listings, 1 real seller), 91% of visible supply is seed data, and
Marketplace has zero user-facing policy coverage. A pilot launched on this base would test the
gate, not the marketplace.

### Recommended configuration once P0/P1 clear — **NOT APPLIED**

```
Marketplace State:   internal_testing   (then pilot after cohort onboarding)
Submissions:         ON
Inquiries:           ON
Featured Checkout:   OFF
Live Billing:        OFF
Pilot geography:     Chicago metro (Chicago, Naperville, Schaumburg)
Pilot categories:    Electronics, Furniture  (Services + Tuition after policy review)
Seller cohort:       15-25 hand-recruited sellers; individual sellers included;
                     Directory businesses included as a second wave
Guest inquiries:     OFF (signed-in buyers only during pilot)
Featured:            disabled
```
