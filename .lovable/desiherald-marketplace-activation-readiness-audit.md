# Desi Herald — Module 2 Marketplace Services
## Marketplace Activation Readiness Audit

Read-only audit. No schema, data, code, billing or UI changes were made.
Evidence sources: repository inspection (`src/`, `supabase/`, `scripts/`) + live backend inspection (schema, RLS policies, column privileges, indexes, triggers, function bodies, row counts).

---

## 0. Headline

Marketplace is **not a mock module** — the public browse → detail → save → post path is really wired to Supabase. But it was built **before** the Directory hardening programme (D1–D10) and never received any of it. It has:

- **no moderation** (listings insert as `active` and are instantly public),
- **no ownership guard trigger** (a seller can self-publish, self-feature and self-verify from the browser),
- **a broken buyer→seller contact path** (contact fields are not selected on the detail page, so the contact buttons never render),
- **no expiry automation, no SEO, no analytics pipeline, no monetization wiring**, and
- **a duplicated, mock-data seller workspace** that conflicts with the real one.

Overall readiness: **34 / 100**. Not safe to activate publicly as-is.

---

## 1. Marketplace Architecture Inventory

### 1.1 Routes / pages

| Route | File | Purpose | Classification |
|---|---|---|---|
| `/marketplace` | `src/pages/Classifieds.tsx` | Public hub: hero, featured, just-posted, browse | **PARTIAL** — listings live; category tiles + location tiles are hardcoded arrays with **fake counts** (`:133-143`, `:348-355`) |
| `/marketplace#browse` | `components/marketplace/BrowseNearYou.tsx` + `AdvancedFilters.tsx` | Search / filter / radius | **LIVE** (client-side query composition) |
| `/marketplace/listing/:id` | `src/pages/ClassifiedListing.tsx` | Listing detail | **PARTIAL** — renders live, but contact block is dead (see 2.1) |
| `/marketplace/seller/:userId` | `src/pages/SellerProfile.tsx` | Seller profile | **DISCONNECTED** — queries `seller_profiles`, which has **0 rows**; reviews tab is a stub |
| `/marketplace/saved` | `src/pages/SavedListings.tsx` | Saved items | **LIVE** |
| `/marketplace/new` | `src/pages/PostClassified.tsx` | Submit listing | **PARTIAL** — inserts live, but no moderation, no upload |
| `/marketplace/dashboard` | `src/pages/SellerDashboard.tsx` | Seller listings + stats | **PARTIAL** — read-only, no edit/renew/delete |
| `/dashboard/marketplace` | `src/pages/dashboard/DashboardMarketplace.tsx` | Account "My marketplace" | **MOCK DATA** — `dashboardPhase2Mock`; Edit / Mark sold / Renew / Boost / Reply have **no handlers** |
| `/classifieds*` | `App.tsx:296-297` | Legacy | Redirects to `/marketplace` (but sitemap still points at the legacy URL) |
| `/admin/marketplace` | `src/pages/admin/AdminMarketplaceNew.tsx` | Staff console | **PARTIAL** (see §9) |
| — (orphaned) | `src/pages/AdminMarketplace.tsx` | Older, richer console | **DISCONNECTED** — not imported by any route; contains the only seller-verification / category / city / payments admin code |

### 1.2 Database

| Table | Purpose | Used by UI | RLS | Rows | Status |
|---|---|---|---|---|---|
| `classifieds_listings` | Listings | Yes | Yes (4 policies) | 22 (all `active`, all seeded) | **LIVE, UNSAFE** (see §11) |
| `marketplace_categories` | Taxonomy | Only `/admin/taxonomy` | Yes | **0** | **ORPHAN** — UI categories are hardcoded |
| `classified_categories` | Second taxonomy | `/admin/taxonomy` | Yes | **0** | **ORPHAN / DUPLICATE** |
| `categories` (generic) | Third taxonomy | Orphaned admin page | Yes | — | **DUPLICATE** |
| `seller_profiles` | Seller identity | Seller profile page | Yes | **0** | **DISCONNECTED** — never created on signup or on post |
| `seller_verification_requests` | Verification | Orphaned admin page only | Yes | 0 | **DISCONNECTED** |
| `saved_listings` | Favourites | Yes | Yes | 2 | **LIVE** |
| `leads` | Reports are written here (!) | Yes | Yes | 2 | **MISUSED** — `leads.business_id` is a Directory FK; marketplace reports/inquiries have no listing FK |

Relationships: `classifieds_listings.seller_id` → user (no FK to `profiles`), `business_id` → `businesses` (nullable, unused). `category` is **free text**, not an FK to any taxonomy table. **No slug column.**

Indexes present: `status+created_at`, `city`, `category`, `seller_id`, `business_id`, `featured_tier`. **Missing:** full-text/trigram index (search is `ilike`/client-side), `expires_at`, `(state,city,category)` composite, geospatial index.

Triggers: only `set_updated_at`. **No protected-field guard**, unlike `businesses_guard_protected()`.

### 1.3 Functions / infrastructure

- RPCs: `increment_listing_view`, `increment_listing_click` — SECURITY DEFINER, callable anonymously, **unthrottled and undeduplicated** (metric inflation).
- Edge functions: **none** for marketplace.
- Cron/queues/automations: **none** — no expiry job, no renewal job, no digest.
- Storage buckets: `reels`, `resumes`, `media`, `business-media`, `claim-evidence`. **No marketplace bucket** — images are pasted URLs (`PostClassified.tsx:200-203`).
- Analytics: marketplace does **not** write to `directory_events` / `search_events`; only the two counter RPCs.
- Payments/billing: **no marketplace code at all** in `create-checkout`, `payments-webhook`, `directory_billing_prices`.
- Messaging: none (deep links only).
- Moderation/reporting: report dialog writes into `leads`; `report_count` is only mutated by staff.

---

## 2. Current Marketplace User Journey

| Action | Status | Responsible route / file / object |
|---|---|---|
| Open Marketplace | Working | `/marketplace`, `Classifieds.tsx` |
| Browse listings | Working | `classifieds_listings` |
| Browse by category | Partially — tiles are hardcoded and only push query params; no `/marketplace/category/:slug` route | `Classifieds.tsx:133-143` |
| Search | Partially — `ilike` on title/description, no FTS, no ranking | `BrowseNearYou.tsx:66-141` |
| Filter | Working (price, condition, date, radius, verified) — radius computed **client-side** after fetch | `AdvancedFilters.tsx`, `haversineMiles` |
| View listing details | Working | `ClassifiedListing.tsx` |
| View seller info | Not working in practice — `seller_profiles` empty | `SellerProfile.tsx` |
| **Contact the seller** | **Not working** — `ClassifiedListing.tsx:46` omits `contact_phone/whatsapp/email` from the select, so `ContactSellerButtons` receives `undefined` and renders nothing. Anonymous visitors are additionally column-revoked on those fields. | `ClassifiedListing.tsx:46,165` |
| Save / favourite | Working | `useSavedListings.ts`, `saved_listings` |
| Share | Working (Web Share/clipboard) | `ClassifiedListing.tsx:79-89` |
| Report a listing | Partially — writes a row into `leads` (wrong table, no listing FK, no staff report queue) | `ClassifiedListing.tsx:277-298` |
| Create an account | Working | `/auth` |
| Submit a listing | Partially — inserts, but goes **straight to `active`** with no review | `PostClassified.tsx:82-106` |
| Edit a listing | **Not implemented** (only a dead button in the mock dashboard) | — |
| Upload photos/media | **Not implemented** — URL text field only | `PostClassified.tsx:200-203` |
| Publish a listing | Working, but **uncontrolled** (self-publish) | RLS `sellers update own` |
| Renew a listing | **Not implemented** | — |
| Delete / deactivate | Partially — RLS permits it; no UI outside admin | — |
| See own listings | Working (read-only) at `/marketplace/dashboard`; duplicated by a mock page at `/dashboard/marketplace` | `SellerDashboard.tsx` vs `DashboardMarketplace.tsx` |
| See views / leads | Partially — counters shown, inflatable, no time series | `SellerDashboard.tsx:42-61` |
| Purchase / promote | **Not implemented** (admin-only tier toggle) | `AdminMarketplaceNew.tsx` |

---

## 3. What the existing model actually is

The data model (`listing_type` enum: `sale, wanted, job, rental, service, free`; `condition` enum: `new … for_parts`; `price_cents`, `is_negotiable`, `is_urgent`) describes a **person-to-person classifieds board for used goods**, with services/rentals/jobs bolted on as enum values only.

| Type | Supported today |
|---|---|
| Used items / P2P classifieds | Yes — this is the real design |
| New products | Weakly (condition enum only, no inventory/variants/checkout) |
| Services / professional services / local providers | **Enum value only** — no service area, no rate type, no availability, no booking, no provider profile |
| B2C offers | Overlaps **Deals** module |
| B2B services | No |
| Jobs / gigs | Enum value duplicates the **Jobs** module (`jobs` table, 44 columns) |
| Rentals / real estate | Enum value only; no beds/baths/lease fields |
| Community listings | No |

**Module boundary problems (architectural duplication):**
- `listing_type = 'job'` vs the full Jobs module → remove or hard-disable.
- `listing_type = 'service'` vs Directory businesses → services should reference a Directory business, not invent a second business identity.
- Featured/promoted concept duplicated across `classifieds_listings.is_featured` + `featured_tier`, `AdminModerationQueue`'s `status='featured'`, and the Directory's `featured_campaigns`/`featured_markets` inventory system — **three competing "featured" mechanics**.
- Three taxonomy tables for one module.

---

## 4. Listing Data Model Audit

Present: `id, seller_id, business_id, title, description, category(text), subcategory(text), condition, listing_type, price_cents, currency, is_negotiable, state, city, neighborhood, latitude, longitude, images(jsonb), tags[], is_featured, is_urgent, featured_tier, status, moderation_notes, expires_at, views_count, phone_clicks, whatsapp_clicks, email_clicks, inquiry_count, saves_count, report_count, contact_phone, contact_whatsapp, contact_email, created_at, updated_at`.

**Missing:** `slug`, `published_at`, `approved_at/approved_by`, `moderation_status` (separate from lifecycle `status`), `zip`, `service_area` / `radius_mi`, `is_remote`, `price_type` (fixed/hourly/starting-at/free), `videos`, `website`/`cta`, `impressions`, `renewal_count`, `sold_at`, `search_vector`, `deleted_at`.

**Duplicate / conflicting:** `is_featured` vs `featured_tier` vs `status='featured'`; `moderation_notes` on the row vs `admin_notes` table; `category` text vs three taxonomy tables.

**Weak relationships:** `seller_id` has no FK to `profiles`; `category` no FK; reports/inquiries have no `listing_id` FK anywhere.

**Unsafe nullability/defaults:** `status` defaults to `active` (auto-publish); `expires_at` nullable and never set → listings never expire; `city`/`state` nullable → unfilterable rows; `images` is untyped jsonb (no shape validation, no ordering, no alt text).

**Missing constraints:** no `price_cents >= 0` check, no title/description length caps, no per-seller rate limit, no uniqueness/dedupe.

**Scalability:** free-text city/category + `ilike` search + client-side radius maths will not survive multi-market volume.

---

## 5. Categories

- **Hardcoded** in `Classifieds.tsx:133-143`; the three DB taxonomies (`marketplace_categories`, `classified_categories`, `categories`) are **all empty / unused by the public app**.
- `marketplace_categories` does have the right shape (`slug, name, icon, parent_id, sort_order, is_active, seo_title, seo_description`) — it is the correct target, just unwired and unseeded.
- No `/marketplace/category/:slug` route, no category SEO pages, no category→listing FK, no admin management that affects the public site.
- **Not safely expandable** today: adding a market or a category requires a code deploy.

---

## 6. Geographic Architecture

- `city`, `state`, `neighborhood` are **arbitrary nullable text** on the listing — not FKs to `cities` / `states` / `neighborhoods` (which the Directory already normalises and uses via `directory_location_suggest` / `directory_nearest_city`).
- No `zip`, no service radius, no remote flag, no multi-city or national listing support.
- Radius filtering is done in the browser after fetching rows; there is no server-side geo query equivalent to Directory's `search_businesses(_lat,_lng,_radius_mi)`.
- The new shared Active-Location context (`useUserLocation`) and `WhereField` are **not used** by Marketplace — it has its own location tiles with fake counts.
- **Multi-market blocker:** unnormalised geography + client-side radius + hardcoded location tiles.

---

## 7. Seller / Provider Architecture

- Anyone authenticated can post (`usePostGate` → `/auth`); posting is tied to `auth.uid()` as `seller_id`.
- `seller_profiles` exists but **is never created** (0 rows) — no signup hook, no creation in `PostClassified`. Seller profile pages therefore render empty for every seller.
- One seller can hold many listings (fine). **No multi-user/business team model** in Marketplace.
- A Directory business *can* be referenced (`business_id`) but **nothing in the UI ever sets it** — a business posting a service today creates a second, unverified identity.
- Verification: `seller_verification_requests` + `email/phone/identity/business_verified` + `badge` exist, but the only admin UI is in the orphaned page, and **sellers can set their own verification flags** (see §11).
- Ratings/reviews: `seller_profiles.rating` column exists, no reviews table for sellers, UI says "coming soon".
- Sellers can see counters, not inquiries (there is no inquiry record tied to a listing).

**Recommendation (architecture):** do **not** build a parallel business identity. Business-posted marketplace listings should require `business_id` → `businesses`, reusing Directory claims/verification/RBAC. Keep `seller_profiles` strictly for **individual** sellers, auto-provisioned from `profiles`. **Duplication risk: HIGH** if this is not decided before M1.

---

## 8. Submission Workflow

Enum `classified_status`: `active, sold, expired, draft, removed`.

Actual flow today: **form → `active` → public.** No `submitted`, no `pending_review`, no `approved`, no `rejected`, no `suspended`, no `archived`, no `renewed`. (`AdminMarketplaceNew` and `AdminModerationQueue` write status values such as `pending`, `rejected`, `archived`, `spam`, `featured` that **are not members of the enum used by the column** — those writes are either failing or coercing; the admin and the schema disagree.)

Transitions are controlled by nothing but RLS, and RLS allows the owner to set any value. **A user can bypass moderation entirely from the client — moderation does not exist.**

---

## 9. Marketplace Admin Center

| Capability | Status |
|---|---|
| Dashboard / KPIs | **MISSING** (only generic counts in `AdminReports`, `AdminHome`, `AdminQuality`) |
| Listings queue | LIVE (`AdminMarketplaceNew`, `ModuleManager`) |
| Pending approvals | PARTIAL — no `pending` state is ever produced by the app |
| Approved / rejected / suspended / expired views | PARTIAL — filters exist, statuses aren't real |
| Reported listings | **MISSING** — reports go to `leads`; `report_count` is never incremented by the report flow |
| Sellers / providers | **MISSING** in live admin (exists only in orphaned page) |
| Categories | **MISSING** in live admin; `/admin/taxonomy` edits tables nothing reads |
| Locations | **MISSING** in live admin (orphaned page only) |
| Featured / promotional | PARTIAL — tier toggle with **no expiry write-back**, no inventory, no audit for bulk actions |
| Pricing | **MISSING** |
| Complaints / fraud & risk | **UI ONLY** — spam/duplicate/prohibited-keyword scoring is computed in the browser, never persisted, never enforced server-side |
| Analytics | **MISSING** (no marketplace analytics console) |
| Settings / kill switch | **MISSING** (Directory has `directory_launch_settings`; Marketplace has nothing) |
| Suspend a seller | **UI ONLY** — `AdminModerationQueue:252-256` logs an audit note and does nothing else |
| Audit logging | PARTIAL — `ModuleManager` logs; the custom bulk actions (`mark spam`, `reset reports`) **do not** |
| Expiry enforcement | **MISSING** — no job; expiry is a red date in a table |

Routine operations that currently require direct DB access: seeding categories, suspending sellers, expiring listings, handling reports. **Not acceptable for launch.**

---

## 10. Moderation, Trust & Safety

| Control | Status |
|---|---|
| Manual approval | **MISSING** (auto-publish) |
| Automated moderation | UI-only heuristics, client-side |
| Prohibited-content rules | Keyword list in browser code only |
| Spam protection / rate limits | **MISSING** (no per-user posting limit, no captcha) |
| Duplicate detection | UI-only, in-memory |
| Scam/fraud controls | **MISSING** |
| Report listing | PARTIAL (writes to `leads`, invisible to moderators as a report) |
| Report seller | **MISSING** |
| Block seller / suspend account | **MISSING** (no-op stub) |
| Listing suspension | PARTIAL (status value not in enum) |
| Image moderation | **MISSING** (arbitrary external URLs — also an SSRF/abuse/hotlinking vector) |
| Phone/email protection | Contact columns are revoked for `anon` (good) but there is no masking, proxying or rate limiting for authenticated scraping |
| Audit logs / staff history | PARTIAL |

**Launch risk: severe.** Any authenticated account can publish unlimited, unreviewed, externally-hosted-image listings with contact details, and can mark them Featured and mark itself Verified.

---

## 11. Authentication, Authorization & RLS — findings

Live policy set on `classifieds_listings`:
- SELECT `public`: `status='active' OR auth.uid()=seller_id OR has_role(admin)`
- INSERT `authenticated`: `auth.uid()=seller_id`
- UPDATE `authenticated`: `auth.uid()=seller_id OR admin` (**no `with_check` column restriction**)
- DELETE `authenticated`: owner or admin

**Cross-tenant read/edit of another user's records: NOT possible** — ownership is correctly enforced (User A cannot read a non-active listing of User B, nor edit/delete it). That part is sound.

The problem is **vertical** privilege escalation on one's own rows (verified against live column privileges):

| # | Finding | Severity |
|---|---|---|
| 1 | `authenticated` holds UPDATE on `status`, `is_featured`, `featured_tier` → any seller can self-publish and grant themselves **Featured/premium placement** for free from the browser (`has_column_privilege` = true). No guard trigger exists. | **CRITICAL** |
| 2 | `authenticated` holds UPDATE on `seller_profiles.identity_verified / business_verified / email_verified / phone_verified / badge` and `rating`, `listings_count` → **self-issued Verified badges and self-set ratings**. | **CRITICAL** |
| 3 | No moderation gate: default `status='active'` means user content is public with zero review. | **CRITICAL** |
| 4 | Listing INSERT can set `business_id` to **any** business UUID — no check that the poster owns/claimed that Directory business → impersonation of a verified business. | **HIGH** |
| 5 | Admin route-level RBAC matrix (`src/lib/admin/permissions.ts`) is **never applied** — `AdminRoute` is used without `requires`, so every staff role (incl. `editor`, `sales_admin`) can delete/feature/spam-flag marketplace listings. | **HIGH** |
| 6 | Counter RPCs are SECURITY DEFINER, anonymous, unthrottled, no dedupe → seller-visible and (future) billing-relevant metrics are trivially inflated. | **MEDIUM** |
| 7 | Report flow writes into `leads` (Directory lead table) with no listing linkage → reports are unactionable and pollute Directory lead analytics. | **MEDIUM** |
| 8 | Images are arbitrary remote URLs, unvalidated, unmoderated. | **MEDIUM** |
| 9 | `seller_profiles` is world-readable (`qual: true`) including future PII-ish fields; acceptable today (0 rows) but must be column-scoped before the table is used. | **LOW/MEDIUM** |
| 10 | Custom admin bulk actions bypass `admin_audit_log`. | **LOW** |
| 11 | Contact columns revoked for `anon` while the UI still expects them → broken feature *and* an inconsistent access model (no proxy/reveal flow). | **MEDIUM** (functional P0) |

---

## 12. Search & Discovery

| Capability | Status |
|---|---|
| Keyword search | PARTIAL — `ilike` on title/description, no FTS, no ranking, no typo tolerance |
| Category / subcategory | PARTIAL — free-text equality against hardcoded labels |
| City | PARTIAL — text equality |
| ZIP | **MISSING** (no column) |
| Radius | PARTIAL — **client-side** after fetching a page of rows |
| Price / newest | Working |
| Relevance | **MISSING** |
| Featured | PARTIAL (flag only, no placement inventory) |
| Popular | **MISSING** |
| Verified provider | PARTIAL (flag exists, self-settable, no data) |
| Service type / remote-vs-local | **MISSING** |

Search runs against **live backend data** but with an unscalable query shape (no `search_vector`, no server-side geo, client-side post-filtering, fixed limits). Directory already solved this with `search_businesses` + GIN/trigram — Marketplace should mirror it, not reinvent it.

---

## 13. SEO

- Listing pages: `/marketplace/listing/:id` — **UUID URLs, no slug**.
- `useDocumentMeta` is **not called** in `Classifieds.tsx`, `ClassifiedListing.tsx` or `SellerProfile.tsx` → no titles, no meta descriptions, no canonical, no Open Graph.
- No JSON-LD (`Product` / `Offer` / `Service`) anywhere in Marketplace.
- No category or city/category landing routes.
- Sitemap (`scripts/generate-sitemap.ts:39`, `public/sitemap.xml:29`) still lists the **legacy `/classifieds`** URL that now 301s; no listing or category URLs.
- No `noindex` rules for expired/sold/removed listings (D5's `indexRules` are Directory-only).

**Verdict:** Marketplace is currently **invisible to organic search**. It can become an acquisition channel, but essentially all SEO work is still to do.

---

## 14. Leads & Communication

| Channel | Status |
|---|---|
| Call / WhatsApp / Email | Implemented as deep links — **currently dead** (fields not selected; revoked for `anon`) |
| Contact form / request quote / book / ask a question | **MISSING** |
| Internal messaging | **MISSING** (mock "Reply" button only) |
| Website link / CTA | **MISSING** (no column) |

Inquiries are **not recorded** as records: there is no marketplace inquiry table, no `listing_id` on `leads`, nothing visible to the seller, nothing visible to staff, nothing attributable for analytics. Only aggregate click counters exist. Reports mis-file into `leads`.

**Flagged:** the design exposes the seller's raw phone/email/WhatsApp with **no masking, no rate limiting and no abuse logging** — plus, right now, it is simultaneously broken. Both the leak model and the breakage must be resolved together.

---

## 15. Analytics

- **Currently captured:** `views_count`, `phone_clicks`, `whatsapp_clicks`, `email_clicks`, `saves_count` (all inflatable), plus row counts consumed by `AdminReports`/`AdminHome`/`AdminQuality`.
- **Displayed but not captured:** `inquiry_count` (nothing creates inquiries), `report_count` (report flow never increments it), seller "response rate" and `rating` on `seller_profiles`, category/location counts on the hub (**hardcoded**), "trending"/"popular" recommendations.
- **Not implemented:** impressions, search appearances, search-term capture, saves/shares as events, quote requests, seller lead records, category demand, city demand, conversion rates, any time series.
- Marketplace writes **nothing** to `directory_events` / `search_events`, so none of the D6 analytics infrastructure benefits it.

---

## 16. Monetization Readiness

Marketplace-side: only `is_featured` + `featured_tier` columns and an admin toggle. **No** free/paid tiers, no per-listing fee, no renewal fee, no promo duration, no boosts, no seller subscription, no coupons, no Stripe touchpoint, no complimentary-issue flow.

However, the Directory commercial platform (D7–D10) is generic enough to extend:

| Directory asset | Reusable for Marketplace? |
|---|---|
| `billing_customers` (Stripe customer identity) | **Yes — reuse as-is** (customer is a user, not a business) |
| `directory_subscriptions`, `billing_webhook_events`, idempotency ledger, `billing_apply_subscription_state` | **Yes — extend with a product/module dimension** |
| `directory_plans` / `directory_features` / entitlement resolver | **Yes — add marketplace feature keys** |
| `featured_markets` / `featured_campaigns` (atomic slot reservation) | **Yes — the right model for paid marketplace placement** |
| `directory_offers`, founding/complimentary grants, service recovery | **Yes** |
| `admin_billing_*`, reconciliation, `AdminDirectoryBilling`, `AdminLaunchControl` kill switches | **Yes — add a marketplace scope** |
| `billing_authorize_checkout` server-authority + live-mode gate | **Yes — must be reused, not re-implemented** |
| Per-listing (one-off) purchases | Gap — the current layer is subscription-shaped; needs a one-time-payment path |

**Recommendation: do not build a second billing stack.** Generalise the existing one with a `module`/`product` dimension.

---

## 17. Marketplace vs Directory boundary

The intended split (Directory = permanent business identity, reviews, discovery; Marketplace = time-boxed offers/services/items + inquiries) is **not** followed today:

- Marketplace invents its own seller identity (`seller_profiles`) instead of reusing Directory claims/ownership for business posters.
- `business_id` exists but is never populated or authorised.
- Verification is duplicated (self-settable flags vs the hardened `business_claims` + `has_claim_permission` flow).
- Featured is triplicated.
- Taxonomy and geography are duplicated instead of reusing `categories`/`cities`/`states`/`neighborhoods` and the Active Location context.
- Leads/reviews infrastructure is Directory-shaped and partially misused by Marketplace.

**Objects that should reference a Directory business rather than duplicate it:** business-posted listings, verification status, business contact details, business ratings/reviews, commercial entitlements, featured placement.

---

## 18. Frontend / UX Audit

- **Dead buttons:** Edit, Mark sold, Renew, Boost, Reply (`DashboardMarketplace.tsx:110,142-145`).
- **Fake counts:** location tiles (`Classifieds.tsx:348-355`), category tiles, seller response rate/rating.
- **Mock cards:** the whole `/dashboard/marketplace` tab.
- **Broken feature:** contact seller block renders nothing (`ClassifiedListing.tsx:46/165`).
- **Disconnected filters:** category tiles push params that the browse query matches by free-text equality — mismatches silently return zero results.
- **Duplicate navigation:** two seller workspaces (`/marketplace/dashboard` real vs `/dashboard/marketplace` mock); two admin consoles (one orphaned).
- **Stale routes:** sitemap and any external links still target `/classifieds`.
- **Missing seller controls:** no edit, renew, mark-sold, delete, or inquiry inbox.
- **Missing feedback:** no moderation status shown to the seller (because there is none), no "why was I rejected" surface.
- **Misleading UI:** Verified badges and Featured labels that a user can grant themselves; empty seller profiles presented as profiles.

---

## 19. Launch Blockers & Technical Debt

### Launch blockers

**P0 — cannot launch safely**
1. Self-escalation of `status` / `is_featured` / `featured_tier` (no guard trigger, no column-scoped grants).
2. Self-issued seller verification badges and self-set ratings.
3. No moderation gate — user content auto-publishes.
4. Buyer→seller contact is broken end-to-end (no working contact path at all).
5. No abuse controls: no rate limiting, no working report queue, no seller suspension, unvalidated remote images.

**P1 — required before public activation**
6. `business_id` impersonation check (must verify Directory ownership).
7. Lifecycle/status enum vs admin writes mismatch; introduce `draft→submitted→pending_review→approved/rejected→published→expired→renewed→suspended/archived` with server-controlled transitions.
8. Expiry + renewal automation (job + notifications).
9. Marketplace admin console gaps: reports queue, sellers, categories, locations, suspension, settings/kill switch, audit coverage.
10. Route-level RBAC enforcement (`requires` on admin routes) and per-action gating.
11. Real inquiry records (listing-scoped), removing report/inquiry misuse of `leads`.
12. Remove the mock `/dashboard/marketplace` or make it the real workspace (edit/renew/mark-sold/delete).
13. Image upload to a managed bucket with policies, size/mime limits.

**P2 — shortly after launch**
14. DB-backed categories + category/city routes; normalise geography to `cities`/`states`/ZIP.
15. Server-side search (`search_vector` + trigram + geo RPC) replacing `ilike`/client radius.
16. SEO: slugs, meta, canonical, JSON-LD, sitemap, noindex for expired/sold.
17. Analytics events into the existing pipeline; de-inflate counters (session dedupe).

**P3 — optimisation**
18. Saved-search/alerts, recommendations quality, seller reviews, messaging, promoted-placement inventory tuning.

### Technical debt (tolerable, must be scheduled)
- Orphaned `src/pages/AdminMarketplace.tsx` (delete after porting seller-verification/city/payments features).
- Three taxonomy tables → one.
- `is_featured` vs `featured_tier` vs `status='featured'` → one model.
- `listing_type` values that duplicate Jobs/Deals.
- Client-side spam/duplicate scoring → server-side, persisted.
- Legacy `/classifieds` URLs in sitemap.
- No tests for any marketplace path.

---

## 20. Route Verification

| Route | Purpose | Loads | Live data | Auth correct | Status |
|---|---|---|---|---|---|
| `/marketplace` | Hub | Yes | Partial (tiles fake) | n/a public | PARTIAL |
| `/marketplace#browse` | Browse/filter | Yes | Yes | public | LIVE |
| `/marketplace/listing/:id` | Detail | Yes | Yes | public | PARTIAL (contact dead) |
| `/marketplace/seller/:userId` | Seller | Yes | Table empty | public | DISCONNECTED |
| `/marketplace/saved` | Saved | Yes | Yes | requires auth | LIVE |
| `/marketplace/new` | Post | Yes | Yes | gated by `usePostGate` | PARTIAL (no moderation/upload) |
| `/marketplace/dashboard` | Seller stats | Yes | Yes | owner-scoped | PARTIAL (read-only) |
| `/dashboard/marketplace` | Account tab | Yes | **Mock** | auth guard ok | MOCK |
| `/classifieds`, `/classifieds/:id` | Legacy | Redirect | n/a | n/a | OK (stale in sitemap) |
| `/admin/marketplace` | Staff console | Yes | Yes | **any staff role** | PARTIAL / RBAC gap |
| `/admin/moderation` | Queue | Yes | Yes | any staff role | PARTIAL (writes non-enum statuses) |
| `/admin/taxonomy` | Categories | Yes | Yes (empty tables) | any staff role | DISCONNECTED from public site |
| — | Category page | — | — | — | **MISSING (404 by design)** |
| — | Edit listing | — | — | — | **MISSING** |

No hard 404s or runtime crashes were found on the implemented routes; the failures are functional (empty/dead/mock), not exceptions.

---

## 21. Database / Backend Verification

Covered in §1.2 (verified live: policies, grants, indexes, triggers, function bodies, row counts). Key live facts:
- 22 listings, **all `active`**, all seeded by `scripts/seed-classifieds.ts` — there is **no organic production usage yet**, which makes a corrective migration low-risk.
- `marketplace_categories`, `classified_categories`, `seller_profiles`, `seller_verification_requests` are **empty** → orphaned tables.
- No marketplace storage bucket, no marketplace edge function, no marketplace cron.
- No secrets, credentials or personal data are reproduced in this report.

---

## 22. Readiness Scorecard

| Area | Score | Status |
|---|---|---|
| Public Marketplace | 6/10 | Works, but fake counts and no category pages |
| Search & Discovery | 4/10 | Live but unscalable, no FTS/geo/relevance |
| Listing Detail | 5/10 | Renders; contact path broken; no SEO |
| Listing Submission | 3/10 | Inserts; no moderation, no upload, no edit |
| Seller Management | 2/10 | Read-only stats + a mock duplicate workspace |
| Admin Operations | 4/10 | Queue works; reports/sellers/categories/settings missing |
| Moderation | 1/10 | Effectively none |
| Security / RLS | 2/10 | Tenant isolation OK; 3 critical self-escalation paths |
| Geographic Architecture | 2/10 | Free text, client-side radius, no ZIP |
| Leads / Messaging | 1/10 | No inquiry records; contact currently dead |
| Analytics | 2/10 | Inflatable counters only |
| SEO | 1/10 | No meta, slugs, schema or sitemap |
| Monetization Readiness | 2/10 | Flags only; reusable Directory platform not wired |
| Scalability | 3/10 | Query shape and taxonomy/geo model won't scale |

**Overall Marketplace Readiness: 34 / 100.**

---

## 23. Recommended Activation Phases (proposed, not implemented)

**M1 — Model, Boundary & Security Hardening (P0)**
Objective: make the existing data model safe and decide the Directory boundary.
Reuse: `businesses_guard_protected()` pattern, `has_role`, `has_claim_permission`, `admin_audit_log`.
Missing: guard trigger on `classifieds_listings` + `seller_profiles`, column-scoped grants, `business_id` ownership check, moderation-gated default status, posting rate limits.
Backend: guard triggers, revoked column privileges, status/moderation split, RPCs for controlled transitions.
Frontend: none beyond honouring new statuses.
Security: close criticals 1–4 in §11.
Tests: cross-owner and self-escalation assertions (mirror the Directory authority suite).
Gate: a seller cannot publish, feature or verify themselves; cannot attach a business they don't own.

**M2 — Listing Lifecycle & Seller Workspace**
Objective: full draft→submitted→review→published→expired→renewed lifecycle plus real seller controls.
Reuse: `ModuleManager`, `AdminModerationQueue`, `StatusBadge`, dashboard shell.
Missing: edit/renew/mark-sold/delete UI, expiry job, notifications, image upload bucket + policies.
Gate: `/dashboard/marketplace` mock deleted; every seller action works end-to-end and is audited.

**M3 — Trust, Safety & Marketplace Admin Center**
Objective: operable moderation without DB access.
Missing: listing/seller report tables + queue, suspension, persisted spam/duplicate scoring, image validation, marketplace settings/kill switch, RBAC `requires` enforcement, audit coverage for bulk actions; port the orphaned page's seller-verification/city features, then delete it.
Gate: staff can run a day of moderation entirely from `/admin/marketplace`.

**M4 — Categories, Geography & Search**
Objective: DB-driven taxonomy, normalised geography, server-side search.
Reuse: `cities/states/neighborhoods`, `useUserLocation`, `WhereField`, `search_businesses` and `directory_location_suggest` patterns.
Missing: seeded `marketplace_categories`, category FK, `zip`/`service_area`/`is_remote`, `search_vector` + trigram + geo RPC, category/city routes.
Gate: search and filters are server-side and correct across two markets.

**M5 — Leads & Communication**
Objective: attributable, controlled buyer→seller contact.
Missing: `marketplace_inquiries` (listing- and seller-scoped), contact form/quote request, reveal-with-rate-limit for phone/email, seller inbox, staff visibility.
Gate: every contact produces an attributable record; no raw PII exposure without controls.

**M6 — Analytics**
Objective: real measurement.
Reuse: `directory_events` pipeline + `log_directory_events`.
Missing: impressions, search terms, saves/shares/contact events with session dedupe; seller performance view; category/city demand.
Gate: counters reconcile with events; inflation impossible.

**M7 — SEO & Organic Discovery**
Missing: slugs, `useDocumentMeta` wiring, JSON-LD, canonical, category/city landing pages, sitemap integration, noindex for expired/sold.
Gate: valid structured data and indexable, canonical listing/category URLs.

**M8 — Commercial Marketplace (extend, don't duplicate)**
Reuse: `billing_customers`, subscriptions, webhook idempotency, entitlements, `featured_campaigns`/`featured_markets`, offers, complimentary grants, `billing_authorize_checkout` authority, `AdminDirectoryBilling`, launch kill switches.
Missing: module dimension on plans/entitlements, one-time per-listing purchase path, marketplace featured inventory, seller-facing promote flow.
Gate: server-authorised checkout, test-mode E2E parity with D8.

**M9 — Launch Gate & Production Activation**
Reuse: `directory_launch_settings` / `directory_launch_checklist` pattern.
Gate: marketplace checklist green, kill switch verified, monitoring live.

Dependencies: M1 → M2 → M3; M4 parallel to M2/M3; M5 after M2; M6 after M5; M7 after M4; M8 after M3+M6; M9 last.

---

## 24. Executive Summary

**What percentage is genuinely implemented?** ~35%. The consumer browse/detail/save surface and a basic staff listings queue are real; lifecycle, seller workspace, trust & safety, leads, analytics, SEO and monetization are not.

**What works end-to-end today?** Browse and filter listings; open a listing and count a view; save/unsave and view saved items; share; post a listing (unmoderated); a seller can view read-only counters; staff can change status, feature and delete listings with audit entries.

**What looks finished but is not connected?** The account "Marketplace" dashboard (pure mock, five dead buttons); seller profiles and verification (empty tables); the contact-seller block (renders nothing); category and location tiles (hardcoded, fake counts); `/admin/taxonomy` categories (edit tables the site never reads); the client-side spam/duplicate "risk" scoring; the orphaned richer admin console.

**Five largest launch blockers.** (1) Self-granted Featured/published status. (2) Self-granted Verified seller badges. (3) No moderation at all — instant public user content. (4) No working buyer→seller contact and no inquiry records. (5) No abuse controls: no rate limits, no functioning report queue, no seller suspension, unvalidated remote images.

**Serious security/RLS issues?** Yes. Tenant isolation is correct (User A cannot read/edit/delete User B's records), but there are three **CRITICAL** vertical-escalation paths on one's own rows, plus **HIGH** business impersonation via `business_id` and unenforced admin RBAC.

**Can Marketplace reuse Directory account and commercial infrastructure?** Yes, and it should. Stripe customer identity, subscription state machine, webhook idempotency, entitlements, featured inventory, offers/complimentary grants, launch kill switches and the commercial admin can all be extended with a module dimension. Building a second billing stack would be a mistake.

**Share vs keep separate.** *Share:* user accounts/roles, business identity and claims/verification, geography tables and Active Location, categories infrastructure, media/storage patterns, analytics pipeline, audit log, moderation tooling, billing/entitlements/featured inventory, launch controls. *Separate:* the listing object and its lifecycle, marketplace taxonomy values, listing-scoped inquiries, per-listing pricing/boosts, marketplace search index, marketplace-specific SEO surfaces.

**Minimum viable safe activation.** M1 + M2 + M3, scoped to **individual P2P items in one market**: moderated submissions with server-controlled status, real photo upload, seller edit/renew/mark-sold, a working and rate-limited contact path with recorded inquiries, a functioning report queue and seller suspension, and DB-driven categories for that market.

**Explicitly do NOT build yet.** Monetization/boost purchase, internal messaging, seller reviews/ratings, service booking/appointments, jobs/rentals/real-estate listing types, multi-market national listings, recommendation ML, and any second billing or business-identity system.

**First implementation phase.** **M1 — Model, Boundary & Security Hardening**: guard triggers and column-scoped grants on `classifieds_listings` and `seller_profiles`, moderation-gated default status, `business_id` ownership enforcement, posting rate limits, and an authority test suite mirroring the Directory one. With only 22 seeded rows and no organic usage, this corrective work is cheap now and expensive later.
