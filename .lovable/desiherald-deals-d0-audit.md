# DesiHerald Deals — D0 Current-State Audit & Activation Readiness

Date: 2026-08-12 (UTC). Method: source inspection of every Deals route/component, live database schema/policy queries, anonymous REST probes against the production Data API. No schema changes, no seeded records, no billing activation.

---

## 1. What "Deals" currently means

**Suggested by UI/mock data (14 deal types in the `deal_type` enum, mirrored in `src/data/dealsMockData.ts`):**
percent, dollar, bogo, free, coupon, gift_card, package, event_ticket, flash, daily, weekly, monthly, seasonal, limited — plus featured/sponsored placement, coupon codes, claimable vouchers with QR, merchant redemption, "deal alerts", promotion tiers, a merchant calendar and merchant analytics.

**Actually supported end-to-end today:** none of them as a live product. The database can *store* all of the above (the `deals` table is rich), but every public and merchant-facing surface except three renders `MOCK_DEALS` from a TypeScript file. There are 0 real deal records.

Boundary types present in schema but unused: `event_id` and `reel_id` FKs on `deals` (Events/Reels linkage), `business_id` (Directory linkage), `revenue_share_pct` (monetization). No Marketplace or Jobs linkage exists — those boundaries are clean by absence.

---

## 2. Surface inventory

| Surface | Route/file | State |
|---|---|---|
| Deals hub | `/deals` (`Deals.tsx`, 643 lines) | **MOCK** — all sections from `MOCK_DEALS` |
| Deals search | `/deals/search` (`DealsSearch.tsx` + `useDeals.ts`) | **MOCK** — pure client-side `Array.filter` over 12 fixtures |
| Category pages | `/deals/category/:slug` | **MOCK/STATIC** |
| City pages | `/deals/location/:city` | **MOCK/STATIC** |
| State redirect | `/deals/state/:state` | LIVE (redirect only) |
| Deal detail | `/deals/:slug` | **MOCK** — `findDealBySlug()` on fixtures; voucher issue call is real but requires a UUID deal id that never exists (`isUuid` guard) |
| Submit a deal | `/deals/submit` (`SubmitDeal.tsx`) | **MOCK** — zod-validates, then `toast.success("Deal submitted!")` and navigates. **Nothing is persisted.** |
| Merchant deals | `/merchant/deals` (`MerchantDeals.tsx`) | **PARTIAL/LIVE** — the only owner surface with real reads/writes (`supabase.from("deals")` select + status/`ends_at` update) |
| Merchant redeem | `/merchant/redeem` (`MerchantRedeem.tsx`) | **PARTIAL/LIVE** — calls `redeem_voucher` RPC |
| Merchant analytics | `/merchant/analytics` | **MOCK** KPIs |
| Merchant calendar | `/merchant/calendar` | **MOCK** |
| Promote a deal | `/deals/promote` (`PromoteDeal.tsx`) | **MOCK** — hardcoded $19/$49/$129 tiers, no Stripe call, no checkout |
| Deal alerts | `/account/deal-alerts` | **MOCK** |
| Account vouchers | `/account/vouchers` | **PARTIAL/LIVE** — reads `deal_vouchers` |
| Dashboard → Deals | `/dashboard/deals` | **MOCK** (`dashboardPhase2Mock`) |
| Admin Deals (new) | `/admin/deals` (`AdminDealsNew.tsx`) | **PARTIAL/LIVE** — generic `ModuleManager` CRUD over the real `deals` table |
| Admin Deals (legacy) | `AdminDeals.tsx` | **DEAD/MOCK** — not routed; local `useState` status map + toasts |
| Homepage deals module | `components/home/Sections.tsx` | **MOCK** |
| Directory → deals strip | `BusinessDealsStrip.tsx` | **MOCK** — filters fixtures by `businessSlug` and prints "Active Deals / Now Saving" |
| Saved / claimed deals | `useDeals.ts` | **MOCK** — `localStorage` only (`dh.savedDeals`), despite a real `deal_saves` table existing |

**Fake/unbacked UI to note:** view counts, claim counts, "Most claimed", "Trending" ranking, merchant revenue and redemption KPIs, "Verified merchant" styling, urgency badges (HOT/LIMITED/SPONSORED), the promotion price book, and every button in the legacy admin page.

---

## 3. Backend & database

**Tables (9):** `deals`, `deal_categories` (10 rows), `deal_merchants`, `deal_claims`, `deal_saves`, `deal_vouchers`, `deal_redemption_logs`, `deal_reports`, `deal_moderation_logs`.
**Enums:** `deal_status` (draft, pending, approved, active, featured, sponsored, scheduled, paused, expired, rejected, archived), `deal_type` (14), `voucher_status`.
**Functions (5):** `issue_deal_voucher`, `redeem_voucher`, `is_deal_owner`, `increment_deal_view`, `increment_deal_click`.
**Triggers:** `updated_at` touch triggers only (`deals`, `deal_merchants`, `deal_vouchers`). **No moderation trigger, no lifecycle trigger, no expiry job.**
**Absent:** search RPC, admin KPI RPC, owner-portal RPC, cron jobs, edge functions, storage bucket, analytics events, audit-log integration (`admin_audit_log` is never written by any Deals path; `deal_moderation_logs` exists but nothing writes to it).

**Canonical `deals` record — field coverage:**

| Present | Missing |
|---|---|
| id, business_id, submitter_id, merchant_id, title, slug, description, short_description, deal_type, category_slug, subcategory, city, state, neighborhood, address, latitude, longitude, original_price_cents, price_cents, discount_pct, discount_label, coupon_code, starts_at, ends_at, status, is_featured, is_sponsored, terms, fine_print, image, images, video_url, tags, quantity_total, quantity_claimed, view/click/claim/save counts, rejection_reason, revenue_share_pct, reel_id, event_id, created_at, updated_at | **owner/user_id** (only `submitter_id`), **featured_start / featured_end**, **redemption_method**, **redemption_url**, **moderation fields** (reviewed_by, reviewed_at, moderation_status, submitted_at, published_at), **verification fields**, **category id FK** (only free-text `category_slug`, unconstrained), **zip/postal code** |

---

## 4. Lifecycle — NOT SERVER-ENFORCED

There is **no lifecycle**. `status` is a plain enum column writable directly by the row's owner through PostgREST. Evidence (`pg_policies`, `public.deals`):

- `deals owner insert` — `WITH CHECK (submitter_id = auth.uid())`. **No status constraint** → any signed-in user can insert a deal directly as `status='active'` or `'featured'`, bypassing moderation entirely.
- `deals owner update` — same predicate, **no status or featured constraint** → owners can self-approve, self-feature, self-unexpire, and edit dates after approval.
- `deals public read approved` — `status IN (active, approved, featured, sponsored, scheduled)`. **`scheduled` is publicly readable** (unpublished future deals leak) and **`ends_at` is not checked**, so an expired deal stays public until something manually flips its status — and nothing does.

Test matrix against current rules:

| Check | Result |
|---|---|
| Unauthorized user can publish | **FAIL** — any authenticated user can insert `status='active'` |
| Business can modify another business's deal | **FAIL (by design gap)** — ownership is `submitter_id`, not the Directory business; `business_id` is unvalidated, so a user can attach a self-published deal to *any* real Directory business |
| Expired deals remain public | **FAIL** — no `ends_at` filter, no expiry cron |
| Rejected deals appear publicly | PASS (excluded from the read policy) |
| Drafts appear in search | PASS for `draft`/`pending`; **FAIL for `scheduled`** |
| Featured manipulable from client | **FAIL** — `is_featured` is a client-writable boolean |
| Start/end dates enforced server-side | **FAIL** — no CHECK/trigger; `ends_at < starts_at` and already-past dates are accepted |
| Unpublished deals de-indexed | N/A — Deals are not in the sitemap at all |
| Invalid transitions rejected | **FAIL** — any enum value → any enum value |

Anonymous probes (production Data API, `role=anon`): `GET /deals` → `200 []`; `POST /deals` → `42501 RLS violation` (correct); `GET /deal_merchants` → `42501 permission denied — GRANT SELECT ... TO anon` even though a `public read` policy exists (**grant/policy mismatch, public merchant read is broken**); `GET /deal_vouchers` → `200 []` (anon grant present but no anon policy — closed in effect, grant should be revoked).

---

## 5. Business / owner identity — **FAIL**

Deals introduce a **second, parallel business identity**: `deal_merchants` (own id, slug, logo, website, email, phone, `verified`, `plan`) with a nullable `business_id` pointer to Directory. Ownership for RLS is `submitter_id` OR `deal_merchants.owner_id` — **the Directory `businesses.owner_id` / claim system is not consulted anywhere**.

- Directory business → Deals ownership: **FAIL**. A verified, claimed Directory business owner has no path to create a deal under that business; they would create a duplicate `deal_merchants` record.
- Any independent signed-in user can create deals. Marketplace sellers, employers: not connected. Admin: full access.
- No requirement that a deal belongs to a canonical DesiHerald business (`business_id` nullable and unvalidated).

---

## 6. Submission workflow — **NOT IMPLEMENTED**

The public flow stops at step 1. `SubmitDeal.tsx` validates with zod (title ≥6, description ≥20, category, city, discount label, end date) and then only fires a toast — no insert, no media upload, no business selection, no moderation entry. There is no image upload anywhere (no storage bucket for deals; `image`/`images` are free-text). There is no "choose your business" step.

Validation gaps at the only real write path (direct table writes from `MerchantDeals`/admin): no server validation of pricing coherence (`price_cents > original_price_cents` accepted), no discount sanity check, no date ordering, no category existence check, no URL validation, no duplicate detection, no required terms. Errors surfaced from that path are **raw PostgREST/database messages** — there is no `dealsErrorMessage` equivalent to the Jobs module's helper.

---

## 7. Public discovery & search — **MOCK**

`useDeals.ts` is an in-memory `filter`+`sort` over 12 fixtures. Supported filters: keyword, city (string equality on the fixture's city/neighborhood), category, deal type, min discount, featured, sponsored, ending-soon; sorts: trending, newest, most claimed, most viewed, discount, ending. **Not supported:** state, ZIP, neighborhood as a distinct facet, distance/Near Me, business filter, price range in UI, pagination (none — full list rendered), zero-result telemetry.

No search RPC, no ranking function, no relevance scoring, no featured-vs-organic separation (featured just gets a sort weight), no expired-deal exclusion beyond fixture data. Deals do **not** feed `search_index` and are absent from the aggregate search library (`src/lib/search/*`).

---

## 8. Location architecture — **DUPLICATE**

Deals define their own `DEAL_CITIES` string list in mock data and match by exact string. They do not use `useUserLocation`, `useGeo`, `useLocationSuggest`, `useDirectorySearch`'s location model, or the geo/coords pipeline that Directory and Marketplace share. The `deals` table does carry `city/state/neighborhood/lat/lng`, so consolidation is feasible without schema work — only the client layer is divergent. `LocationRedirect` for `/deals/state/:state` is the one shared piece.

---

## 9. Deal detail page

Renders from fixtures: business name, title, description, discount label, original/deal price, computed savings, coupon code with copy, validity/expiry countdown, terms, city/address, phone/website links, gallery, related deals, report dialog, save, claim CTA, voucher QR modal.

**Unsupported trust statements currently shown:** urgency badges (HOT / ENDS SOON / LIMITED / SPONSORED / FEATURED) driven by a fixture field, "Now Saving / Active Deals" on the Directory strip, merchant `verified` styling with no verification pipeline, and view/claim counters. Savings math is honest (computed from the two price fields) but the prices themselves are unvalidated free input.

---

## 10. Redemption / claiming — **PARTIAL (real, unreachable)**

This is the most mature backend area: `deal_vouchers` (code, status, issued/expires/redeemed, redeemed_by, redemption_location), `deal_claims`, `deal_saves`, `deal_redemption_logs`, plus `issue_deal_voucher` and `redeem_voucher` RPCs, a QR modal, `/account/vouchers` and a merchant redemption console.

But: Save = `localStorage` only (`deal_saves` never written). Claim = `localStorage` only. Voucher issuance is gated on `isUuid(deal.id)` and every rendered deal has a fixture id like `d1`, so **the voucher path can never fire from the UI**. 0 vouchers, 0 claims, 0 saves, 0 redemption logs in the database. No attribution model.

---

## 11. Analytics — **ABSENT**

`increment_deal_view` / `increment_deal_click` exist and are called from nowhere. No impressions, no CTA/phone/directions/promo-copy events, no search or zero-result logging, no `deal_discovery_events` table (Directory, Jobs, Events and Marketplace each have one; Deals does not). Merchant analytics and admin Deals KPIs are entirely mock numbers.

---

## 12. Moderation & trust — **PARTIAL**

`/admin/deals` is a generic `ModuleManager` table over `deals`: staff can edit any field, including `status` and `is_featured`, via full-table admin RLS. There is **no queue**, no pending view, no approve/reject/request-changes action, no rejection-reason workflow (the column exists), no restore/expire action, no ownership inspection, no duplicate/suspicious-discount inspection, and **no audit trail** — `deal_moderation_logs` is empty and never written, and Deals actions are not recorded in `admin_audit_log`. `deal_reports` accepts user reports but no admin surface consumes them.

---

## 13. Duplicate / abuse controls — **NONE**

No uniqueness constraint on (business, title) or offer, no repost throttle, no discount plausibility check, no perpetual "limited-time" detection, no multi-account-per-business detection (there is no canonical business link to detect against), no auto-expiry, no link/spam scanning, no price sanity check, no representation verification. Slug uniqueness is the only structural guard.

---

## 14. Featured / monetization — **UI ONLY**

`is_featured` / `is_sponsored` booleans and `revenue_share_pct` exist on the row; **there are no `featured_start`/`featured_end` windows**, no capacity/inventory table, no entitlement check, no Stripe product/price, no checkout call, no subscription link, no complimentary-grant path, no billing status. `PromoteDeal.tsx` prices ($19 Boost / $49 Featured / $129 Sponsored) are **hardcoded in the component** and connect to nothing. Featured is therefore: database-backed flag, client-writable, not entitlement-controlled, not payment-controlled, not temporally enforced.

---

## 15. Cross-module boundaries

- **Directory → Deals: unclear/broken.** `deals.business_id` FK exists but is unvalidated and unused; the parallel `deal_merchants` identity is the real ownership root. The Directory business page shows a mock deals strip.
- **Marketplace: clean.** No shared tables or cross-reads; listings are never treated as deals.
- **Events: partially blurred.** `deals.event_id` FK plus an `event_ticket` deal type and event imagery in the fixtures mean an event promotion could be entered as a Deal with no rule preventing duplicate canonical records.
- **Jobs: clean.** No linkage.
- **News/Reels: `reel_id` FK exists**, unused; no editorial surfacing path, so no duplication risk today.
- **Location/identity: not shared** (see §5, §8).

---

## 16. SEO — **ABSENT**

No `useDocumentMeta`, no OG tags, no JSON-LD (`Offer`/`Product`/`LocalBusiness`) on any Deals page. `public/sitemap.xml` and `scripts/generate-sitemap.ts` contain only the static `/deals` hub — no deal, category, or city URLs. No index/noindex rules in `src/lib/seo/indexRules.ts` for Deals, no thin-content rule for empty category/city pages, no canonical strategy for category+city combinations, and **no expired-offer handling** (nothing to de-index only because nothing is indexed — this becomes a blocker the moment real deals publish).

---

## 17. Security findings

| # | Severity | Finding |
|---|---|---|
| S1 | **Critical** | `deals owner insert/update` has no status guard → any authenticated user can self-publish (`status='active'`) and self-feature (`is_featured=true`) with no moderation. |
| S2 | **Critical** | `business_id` is unvalidated → a user can attach a self-published deal to any real Directory business, impersonating a verified merchant. |
| S3 | **High** | Public read policy includes `scheduled` (leaks unpublished deals) and ignores `ends_at` (expired deals stay public indefinitely). |
| S4 | **High** | No lifecycle/date/price CHECKs or triggers: inverted or already-past date ranges, negative/inverted prices and arbitrary status jumps are all accepted. |
| S5 | **Medium** | `deal_merchants` has a `public read` policy but **no `anon` GRANT** → public merchant reads fail with `42501`; conversely the policy intends to expose merchant `email`/`phone` publicly, which would be a PII exposure if the grant were added. Fix the policy, not the grant. |
| S6 | **Medium** | `deal_vouchers` carries an `anon` GRANT with no anon policy (currently closed, but the grant should be revoked). |
| S7 | **Medium** | No moderation/audit logging for any Deals admin action. |

Anonymous writes are correctly denied. The blockers are all in the authenticated-owner tier.

---

## 18. Mobile / UX

Cards, detail and search are responsive (Tailwind grids, `sm/lg` breakpoints) and MobileNav-aware. Observed issues, no redesign performed: two divergent `DealCard` components (`components/cards/DealCard.tsx` and `components/deals/DealCard.tsx`) with different props and layouts; fixed `aspect-[4/3]` images with no fallback for missing media; discount ribbon and the "Ending soon" badge overlap on narrow cards (badge is absolutely positioned at `left-24`); long titles rely on `line-clamp-2`; no skeleton loading states anywhere (nothing loads); empty state exists only in `/deals/search`; no error states at all because there are no queries to fail.

---

## 19. Current supply (live query, 2026-08-12)

| Metric | Count |
|---|---|
| Total deal records | **0** |
| Draft / Pending / Approved / Active / Expired / Rejected / Featured | 0 / 0 / 0 / 0 / 0 / 0 / 0 |
| Businesses with ≥1 deal | 0 |
| Cities represented | 0 |
| Categories represented | 0 (10 taxonomy rows exist, unused) |
| Deals expiring within 7 days | 0 |
| Deals with no business / missing category / missing location / invalid dates | 0 (of 0) |
| Merchants (`deal_merchants`) | 0 |
| Claims / Vouchers / Saves / Redemption logs / Moderation logs | 0 / 0 / 0 / 0 / 0 |

Everything a user sees today is the 12 fixtures in `src/data/dealsMockData.ts`.

---

## 20. Activation funnel — **NONE**

No prospect table, no outreach states, no invitations or tokens, no merchant onboarding flow, no activation status, no follow-ups, no outreach audit log, no admin activation dashboard, no notifications. Compare Jobs (`job_employer_prospects`, `job_employer_invitations`, `jobs_launch_settings`, `jobs_activation_snapshot`) and Events (`event_organizer_invitations`, `admin_events_activation_overview`) — Deals has zero equivalent infrastructure.

---

## 21. Recommended activation thresholds (proposed, not implemented)

| Stage | Entry criteria |
|---|---|
| **Internal testing** | Lifecycle + RLS blockers S1–S4 closed; canonical Directory-business ownership enforced; ≥5 staff-created deals surviving submit→approve→publish→expire; 0 self-publish escapes in re-test |
| **Supply building** | Real submission form persisting; moderation queue live with audit logging; ≥15 approved deals, ≥10 distinct verified Directory businesses, ≥3 priority categories with ≥3 deals each, ≥80% with an image, 100% with a valid future `ends_at` |
| **Limited pilot** | 1–2 launch cities with ≥20 active deals each; ≥25 participating businesses; 100% linked to a verified/claimed Directory business; ≥70% of active deals refreshed or created within 30 days; zero-result search rate <25%; redemption path exercised at least 10 times end-to-end |
| **Public launch** | ≥60 active deals across ≥3 cities; ≥5 categories with ≥5 deals; zero-result rate <15%; median deal age <21 days; expiry automation verified; SEO (metadata, JSON-LD, sitemap, expired-deal de-indexation) live; featured placement payment- and time-enforced |

---

## 22. Canary tests

**Not run — intentionally.** Executing the owner canary would require inserting deals with `status='active'` into a table whose public read policy exposes them immediately on `/deals` surfaces, and the only owner identity available is the duplicate `deal_merchants` model that D1 will replace. The lifecycle and authorization questions the canary would answer are already answered decisively by the policy definitions (§4) and the anonymous REST probes that *were* run (§4, last paragraph). Canary suites should be authored in D1, after the lifecycle RPCs exist and there is a safe `draft` entry state.

---

# DesiHerald Deals — D0 Audit

**Overall Product State:** PROTOTYPE
**Launch Verdict:** NO-GO

### Product
- **Public discovery:** MOCK — client-side filter over 12 fixtures, no backend search, no pagination.
- **Deal detail:** MOCK — fixture-driven; displays unbacked urgency/verification/counter claims.
- **Submission:** NOT IMPLEMENTED — validates then discards; no persistence, no media upload, no business selection.
- **Owner management:** PARTIAL — `/merchant/deals` reads and writes real rows, but with unrestricted client-side status control.
- **Admin moderation:** PARTIAL — generic table CRUD only; no queue, no approve/reject actions, no audit trail.
- **Redemption:** PARTIAL — real voucher tables and RPCs that the UI can never reach; save/claim are localStorage.
- **Featured:** UI-only flag; no windows, entitlements, payment or capacity.
- **Analytics:** ABSENT — two counter RPCs exist and are never called.

### Backend
- **Tables:** 9 Deals tables, rich `deals` schema; missing owner_id, featured windows, redemption method/URL, moderation and verification fields.
- **RPCs/functions:** 5 (voucher issue/redeem, ownership check, two counters). No search, lifecycle, admin or activation functions.
- **RLS:** enabled everywhere; anonymous writes denied; **authenticated self-publish and self-feature are open** (S1/S2) — launch blockers.
- **Lifecycle:** none — enum column with no server enforcement.
- **Audit logging:** none for Deals.
- **Search:** none.
- **Expiration:** none — no cron, no read-time `ends_at` filter.

### Integration
- **Directory → Deals:** FAIL — parallel `deal_merchants` identity; Directory ownership/claims not consulted.
- **Marketplace boundary:** clear.
- **Events boundary:** blurred — unused `event_id` FK + `event_ticket` type, no anti-duplication rule.
- **Jobs boundary:** clear.
- **Shared location:** FAIL — separate hardcoded city list, no geo/Near Me reuse.
- **Shared identity/business model:** FAIL.

### Supply
Active deals **0** · Participating businesses **0** · Cities **0** · Categories **0 of 10** · Featured inventory **0**.

### Activation
Prospect/outreach **none** · Invitations **none** · Onboarding **none** · Performance tracking **none** · Notifications **none**.

### Critical Blockers
1. Owners can self-publish and self-feature (no status guard in insert/update RLS).
2. No canonical business ownership — deals can be attached to any Directory business.
3. Public submission persists nothing; there is no real supply intake path.
4. No server-enforced lifecycle, dates or price validation.
5. Expired and `scheduled` deals are publicly readable; no expiry automation.
6. No moderation queue and no audit logging for Deals decisions.
7. Every consumer-facing surface renders mock data as if it were real inventory.

### Important but Non-Blocking Gaps
Analytics pipeline; deal-level SEO (metadata, JSON-LD, sitemap, expired-deal de-indexation); duplicate/abuse controls; monetization plumbing; location consolidation; two divergent `DealCard` components; `deal_merchants` grant/policy mismatch; unreachable voucher path; activation/CRM infrastructure.

### Security Findings
S1–S2 critical, S3–S4 high, S5–S7 medium — see §17. All are authenticated-tier authorization gaps; the anonymous tier is sound.

### Recommended Next Phase — **Deals D1: Canonical Ownership & Server-Enforced Lifecycle**
The smallest phase that makes Deals a real service, no monetization and no redesign:

1. **Retire the duplicate merchant identity.** Make `deals.business_id` NOT NULL and enforce that the writer owns/has claimed that Directory business (reuse the Directory ownership/claims helpers). Keep `deal_merchants` only as a deprecated shim.
2. **Add the missing lifecycle columns**: `owner_id`, `submitted_at`, `published_at`, `reviewed_by`, `reviewed_at`, `featured_start`, `featured_end`, `redemption_method`, `redemption_url`.
3. **Lock down RLS**: owners may only insert as `draft`; only lifecycle RPCs may change `status`, `is_featured`, `is_sponsored`; public read = `status='active' AND starts_at <= now() AND ends_at > now()`.
4. **Ship lifecycle RPCs** (`deals_save_draft`, `deals_submit`, `deals_admin_approve/reject/expire/feature`) with full write-contract validation on the initial INSERT (dates, prices, category existence, required fields) and `admin_audit_log` + `deal_moderation_logs` writes — apply the required-field write-contract lessons from Jobs.
5. **Wire the real intake**: `/deals/submit` and `/dashboard/deals` post to the RPCs against a chosen verified Directory business, with human-readable error mapping (`dealsErrorMessage`).
6. **Admin moderation queue** at `/admin/deals` with pending/approved/rejected/expired tabs and audited actions.
7. **Auto-expiry** (scheduled job or read-time filter + nightly sweep) and removal of mock data from all public surfaces once the first real deals exist.

Defer to D2+: backend search RPC + location consolidation, analytics events, SEO, monetization, activation/outreach CRM.

---

## 23. Final scoring

| Dimension | Score |
|---|---|
| Backend maturity | 38 |
| Owner workflow | 12 |
| Public discovery | 15 |
| Search / location | 10 |
| Moderation | 15 |
| Security | 20 |
| Analytics | 3 |
| Monetization | 5 |
| Supply | 0 |
| Activation infrastructure | 0 |
| SEO | 3 |
| Launch readiness | 5 |

**Overall Deals Readiness Score: 11/100**

**Status: PROTOTYPE**
