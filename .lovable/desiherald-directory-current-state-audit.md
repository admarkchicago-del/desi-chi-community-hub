# DesiHerald — Business Directory Services
## Current-State Architecture & Readiness Audit
Audit only. No code, schema, or data was changed.

---

## 1. Executive Summary

The Directory is the **most mature module in DesiHerald after News**, but it is a *content directory*, not yet a *commercial directory*. The public browse/detail experience, the `businesses` table, admin operations, claims, reviews, and lead capture all exist and are wired to the backend. What is missing is everything that turns listings into revenue: no business-owner portal on real data (the owner dashboard is 100% mock), no billing/subscription integration, no per-listing analytics, no per-page SEO metadata or structured data, and no category/city landing pages.

Content volume is negligible: **15 businesses total, 10 approved**, 0 reviews, 0 claims, 0 leads, 0 hours rows, 0 media rows, and an **empty `categories` table** (categories are hard-coded in the frontend).

**Overall Directory Activation Readiness: 46/100.**

---

## 2. Current Architecture

```
Public            Owner                    Admin
/directory        /dashboard/businesses    /admin/directory
/directory/:slug  (MOCK DATA ONLY)         (real, bulk ops, plans)
/directory/new
/directory/near-me
        |                |                        |
        +----------------+------------------------+
                         v
        public.businesses  (34 cols, RLS on, slug unique)
        business_claims / business_hours / business_media
        reviews / review_responses / leads
        cities / states / neighborhoods / regions (geo, 225 cities)
        categories / subcategories  (EMPTY — unused)
```

- Data access: direct `supabase-js` from React components. No service layer, no react-query for directory, no edge functions for directory.
- Geo: Google Maps JS loaded on demand via connector key (`BusinessMap.tsx`); distance sorting is client-side Haversine.
- Images: URL text fields (`logo`, `cover_image`, `gallery` jsonb). No upload path from the public listing form; `media_assets` + storage buckets exist but are admin-media only.

---

## 3. Existing Features — Status Matrix

| Feature | Status | Notes |
|---|---|---|
| Public directory landing page | LIVE | `Directory.tsx`, hero + category tiles + listings |
| Directory listing/browse | LIVE | `BusinessListings.tsx`, server query + client keyword filter |
| Business profile page | LIVE | `BusinessDetail.tsx`, full data render |
| Category pages | NOT BUILT | Category is a query-param filter only, no `/directory/category/:x` route |
| Subcategory pages | NOT BUILT | Field exists, no route or filter UI |
| City / location pages | PARTIALLY BUILT | `/directory/location/:state` only redirects; `Locations.tsx`/`LocationDetail.tsx` are generic, not directory-scoped |
| Search | PARTIALLY BUILT | Keyword is client-side over a 200-row page; no full-text |
| Filters | PARTIALLY BUILT | state/city/neighborhood/category/featured only |
| Featured businesses | LIVE | `featured` bool + sort priority + admin bulk toggle |
| Sponsored listings | NOT BUILT | No sponsored concept in directory (exists for deals/events) |
| Business claim | LIVE (backend) / PARTIAL (workflow) | `ClaimBusinessDialog` → `business_claims`; approval trigger assigns `owner_id` + `owner` role. 0 claims ever submitted; no verification evidence step |
| Business submission form | LIVE | `PostListing.tsx` → insert `status:'pending'`, URL-only images |
| Business-owner dashboard | UI ONLY | `DashboardBusinesses.tsx` reads `dashboardPhase2Mock` — no Supabase calls, all buttons inert |
| Admin directory management | LIVE | `AdminDirectory.tsx`: table, bulk verify/feature/archive/approve, plan + expiry dialog, sales notes, completeness %, duplicate key, CRM link, audit logging |
| Reviews | LIVE (backend) | `ReviewsSection`: submit, 1-per-user unique, pending moderation, owner responses |
| Ratings | PARTIALLY BUILT | `rating`/`reviews_count` columns exist but **no trigger recomputes them** from `reviews` |
| Photos | PARTIALLY BUILT | `gallery` jsonb + `business_media` table (0 rows), no uploader UI |
| Videos | NOT BUILT for directory | `videos`/`reels` exist but not linked to `businesses` |
| Offers/deals on a business | LIVE | `BusinessDealsStrip` via `deals.business_id` |
| Events on a business | LIVE | `BusinessCommunityLayer` via `events.business_id` |
| Contact info | LIVE | phone/email/website rendered with click-to-call |
| Business hours | PARTIALLY BUILT | Two sources: `businesses.hours` jsonb (rendered) and `business_hours` table (empty, unused) |
| Maps/location | LIVE | `BusinessMap.tsx` + lat/lng; **15/15 rows have NULL coordinates** |
| Social links | LIVE | `social_links` jsonb rendered |
| CTAs | LIVE | Call / Website / Directions / Save / Share |
| Lead generation | LIVE (backend) | `LeadFormsDialog` → `leads` (contact/quote/consultation), 0 rows |
| Near me | LIVE | `/directory/near-me` + geolocation distance sort |
| Save/favorite | PARTIALLY BUILT | `CardActions` local-storage only for businesses |

---

## 4. Route Inventory (actual)

| Route | Purpose | Audience | Status | Backend | Issues |
|---|---|---|---|---|---|
| `/directory` | Landing + browse | Public | LIVE | Yes | No pagination, 200-row cap |
| `/directory/near-me` | Geo browse | Public | LIVE | Yes | Requires geolocation permission |
| `/directory/new` | Submit listing | Auth user | LIVE | Yes | No image upload, no dup check, no geocoding |
| `/directory/:slug` | Business profile | Public | LIVE | Yes | No metadata/JSON-LD, no view tracking |
| `/directory/location/:state` | Legacy redirect | Public | LIVE | No | Redirect shim only |
| `/dashboard/businesses` | Owner portal | Owner | UI ONLY | **No** | Entirely mock data |
| `/dashboard/businesses?action=claim` | Claim entry | Owner | BROKEN | No | Query param is never read |
| `/admin/directory` | Admin management | Admin | LIVE | Yes | See §8 defects |
| `/admin/moderation`, `/admin/quality` | Cross-module queues | Admin | LIVE | Yes | Directory partially covered |

No `/business/:slug`, `/claim-business`, or `/add-business` routes exist. No duplicate or abandoned directory routes found; the only conflict is the inert `?action=claim` deep link.

---

## 5. Database Inventory

**`public.businesses`** — PK `id uuid`; unique `slug`; 34 columns.
Identity/classification: `name, slug, category(text), subcategory(text), description, tags[], price_range`.
Location: `address, city, neighborhood, state, zip, latitude, longitude` (flat text, **no FK to `cities`/`states`/`neighborhoods`**).
Contact: `phone, email, website, social_links jsonb`.
Media: `logo, cover_image, gallery jsonb`.
Ops/commercial: `owner_id`, `plan (plan_tier)`, `plan_expires_at`, `featured`, `verified`, `status (listing_status: pending|approved|rejected)`, `rating`, `reviews_count`, `sales_notes`, `hours jsonb`, `created_at`, `updated_at` (+ trigger).
Indexes: status, category, city, neighborhood, featured, (lat,lng) btree. **No GIN/trgm index, no PostGIS.**

| Table | Rows | Purpose | RLS |
|---|---|---|---|
| `businesses` | 15 | Core listing | Public reads approved; owner reads/updates own; admin ALL |
| `business_claims` | 0 | Ownership requests | Self-insert/read; admin ALL; approval trigger grants ownership |
| `business_hours` | 0 | Structured hours | Public read, owner/admin manage — **unused by UI** |
| `business_media` | 0 | Gallery records | Public read, owner/admin manage — **unused by UI** |
| `reviews` | 0 | Ratings + text | Approved public; owner sees own business'; validation trigger |
| `review_responses` | 0 | Owner replies | Public read, owner manage |
| `leads` | 0 | Inquiries | Anyone insert; owner/admin read |
| `cities` / `states` / `neighborhoods` / `regions` | 225 / — / — / — | Geo reference | Public read |
| `categories` / `subcategories` | **0 / 0** | Taxonomy | Public read — **unused; categories hard-coded in TSX** |
| `packages`, `subscriptions`, `payments` | 0 | Commercial scaffolding | Not wired to directory |
| `crm_contacts`, `admin_audit_log`, `admin_notes`, `media_assets` | — | Ops tooling | Wired for admin |

**Schema weaknesses at scale**
1. Category/city stored as free text → typos fragment browsing; no referential integrity.
2. Single-category model — no `business_categories` join, so multi-category is impossible.
3. Single-location model — no `business_locations`, so chains cannot be represented.
4. `gallery`/`hours`/`social_links` as jsonb blobs make querying and validation impossible.
5. No soft delete (`deleted_at`) and no `published_at`; `status` enum lacks draft/suspended/archived.
6. `rating`/`reviews_count` are denormalized with no maintaining trigger → will drift.
7. No full-text or trigram index → keyword search degrades badly past ~1k rows.
8. No view/click event tables for directory analytics.

---

## 6. Listing Data Model Coverage

| Field | Support |
|---|---|
| Name, slug, description, logo, cover image | Supported |
| Short description | Missing |
| Primary category | Supported (free text) |
| Secondary categories | Missing |
| Tags | Supported |
| Cuisine / service type | Partial (subcategory/tags only; `cuisine_types` table exists, unlinked) |
| Address, city, state, ZIP, neighborhood | Supported (unnormalized) |
| Latitude / longitude | Supported (schema) — **0% populated, no geocoder** |
| Multiple locations | Missing |
| Phone, email, website | Supported |
| WhatsApp | Missing |
| Social links | Supported (jsonb, unvalidated) |
| Business hours | Partial (jsonb rendered; structured table unused) |
| Holiday hours / temporary closure / permanently closed | Missing |
| Gallery | Partial (jsonb, no uploader) |
| Videos / reels on profile | Missing |
| Deals, events | Supported (FK from `deals`/`events`) |
| Menu / booking / ordering / ticket URLs | Missing |
| Reviews, ratings, review moderation | Supported (rating aggregation missing) |

---

## 7. Search & Discovery

- **Mechanism:** one Supabase query with `eq` filters + `.limit(200)`, then **client-side substring keyword match** and client-side Haversine sort.
- Supported: keyword (client), category, state, city, neighborhood, featured, distance sort (when geolocation granted).
- Missing: subcategory, ZIP, radius input, cuisine, halal/vegetarian/attribute filters, open-now, sponsored slots, sort controls (rating/newest/popularity), pagination/infinite scroll, "recently added".
- `search_index` table and `src/lib/search/*` exist for global search but hold **0 rows** — directory is not indexed there.

**Scaling outlook**
- 1,000 listings: results become silently wrong (200-row cap hides matches).
- 10,000: unusable — keyword search misses most data; category browse truncated.
- 100,000: requires Postgres FTS/trigram + PostGIS + server-side pagination + faceted counts; current design cannot be patched incrementally.

---

## 8. Claiming System

Workflow that exists: signed-in user opens **Claim this business** on the profile → zod-validated form → row in `business_claims` (unique per business+user) → admin sees claim state in `/admin/directory` and approves → `handle_claim_approval()` sets `businesses.owner_id` and grants the `owner` role.

Gaps: no document/phone/email verification evidence; no verification code flow; no claim notifications (email or in-app) to either party; no rejection reason surfaced to the claimant; no claim queue screen (it's a column, not a workflow); no ownership transfer or revocation path; **and after approval the owner lands on a mock dashboard**, so the claim delivers no actual capability.

---

## 9. Business Owner Portal

`/dashboard/businesses` renders tabs for Listings, Leads, Reviews, and a Profile Checklist — **all from `dashboardPhase2Mock.ts`**. No Supabase query, no mutation, no permission check against `owner_id`.

- Existing today: nothing operational. An owner can only edit via RLS-permitted direct table access, which no UI exposes.
- Backend-ready but unexposed: profile edit (RLS allows), hours (`business_hours`), photos (`business_media`), lead inbox (`leads`), review responses (`review_responses`).
- Missing entirely: analytics, billing, plan upgrade, deals/events creation from the business context, multi-location, team/staff access.

---

## 10. Admin Operations

`/admin/directory` (via `ModuleManager` + `AdminDataTable`) supports: list/search/sort/persisted filters, create + edit records, bulk approve, bulk verify/unverify, bulk feature/unfeature, bulk archive, plan assignment with expiry, sales notes, completeness scoring, duplicate-key detection, related deals/events/jobs counts, CRM contact linking, audit logging via `logAudit`.

Defects and gaps found:
- **Bug:** "Mark verified" writes `status:'active'` and "Archive" writes `status:'archived'`, but `listing_status` only allows `pending|approved|rejected` → these bulk actions will error at the database.
- No duplicate **merge** (detection only), no hard delete, no suspend.
- Category and city management screens exist (`AdminTaxonomy`, `AdminLocations`) but write to tables the directory does not read.
- Review moderation has no dedicated directory queue (0 reviews so far).
- Claim approval is an inline field change, not a reviewable queue with evidence.
- No sponsored-placement management, no subscription management, no per-listing performance view.

---

## 11. Listing Status Model

Actual: `listing_status = pending | approved | rejected`, plus orthogonal booleans `verified` and `featured`, plus `plan` + `plan_expires_at`.

Insufficient for commercial operation — missing Draft, Suspended, Archived, Expired, and Unclaimed/Claimed as first-class states; no `published_at`; no state-transition log; admin code already assumes states the enum does not contain (see §10).

---

## 12. Monetization Readiness

| Capability | State |
|---|---|
| Free listings | Supported (`plan='free'` default) |
| Verified listings | Flag exists; owner-controlled editing does not |
| Premium listings | Plan value exists; **no feature differences enforced anywhere** |
| Featured businesses | Supported (sort priority + badge, admin-assigned) |
| Sponsored placements | Not built for directory |
| Advertising / banners | Not built |
| Deals & promotions | Deals module exists and links to businesses; no paid exposure tier |
| Lead generation | Capture works; no tracking, notification, or quota |
| Subscription billing | Not built |

Payment infrastructure present: `packages`, `subscriptions`, `payments`, `job_packages`, `job_payments` tables (all empty) and a Stripe/PayPal/Square **provider picker UI for event tickets that is mock-only**. There is no Stripe secret, no checkout edge function, no webhook, no invoice model, and no billing portal. `plan_expires_at` is set manually by admins with no enforcement job — expired premium listings keep their benefits.

---

## 13. SEO Architecture

| Item | State |
|---|---|
| Unique business URLs + clean slugs | Supported (`/directory/:slug`, unique slug) |
| Per-page title / meta description | **Missing** — no Helmet/head management anywhere in directory; every route inherits the single `index.html` head |
| Canonical URLs | Missing |
| Category / city / city+category landing pages | Missing |
| LocalBusiness / Restaurant schema | Missing (JSON-LD exists only in `EventDetail` and `NewsArticle`) |
| Breadcrumb schema | Missing (visual breadcrumbs only) |
| Review / aggregateRating schema | Missing |
| Open Graph / Twitter per listing | Missing |
| XML sitemap | **No `public/sitemap.xml` at all** |
| robots.txt | Present and permissive |
| Internal linking | Weak — no category/city hubs to link between listings |
| SPA rendering | Client-rendered; no SSR/prerender |

Directory pages are currently **not suitable for competitive local SEO**. Every listing shares one title and description, and none are discoverable via sitemap.

---

## 14. Local & Regional Architecture

Geo reference data is strong: `regions → states → cities (225 rows) → neighborhoods`, plus `useGeo`, `LocationPicker`, `GeoSearchBar`, `useUserLocation`, and market helpers in `src/lib/markets.ts`. The public copy already claims nationwide coverage.

The weakness is the link: `businesses` stores city/state/neighborhood as **free text with no foreign keys**, and there is no `metro` level. Expansion beyond Chicago is possible without duplicating the app, but city pages, market-scoped SEO, and clean rollups all require normalizing business → city_id/state_id/metro_id first.

Against the target `Country → State → Metro → City → Neighborhood → Business`: Country and Metro are absent; State/City/Neighborhood exist as reference data but are not enforced on listings.

---

## 15. Directory Categories

- `categories` and `subcategories` tables exist with hierarchy support (parent FK, slug, order, active) but contain **zero rows**.
- Live categories are **hard-coded in TSX**: `PostListing.tsx` (10 values) and category tiles in `Directory.tsx` — the two lists are maintained separately and can drift.
- `cuisine_types`, `community_types`, `languages`, `tags` tables exist and are unused by the directory.
- **Multi-category is impossible** (single `category` text column + one `subcategory`).
- Against the 20 target categories: current hard-coded set covers roughly half (Restaurants, Grocery, Beauty, Services, Event Venues, Health, Education, Religious, Retail-ish, Other). Missing professional verticals (Doctors, Dentists, Attorneys, Accountants, Real Estate, Insurance, Wedding Services, Banquet Halls, Nonprofits, Travel, Automotive, Home Services, Entertainment) — each of which is a high-value monetization vertical.

---

## 16. Data Quality (live counts)

| Metric | Value |
|---|---|
| Total businesses | 15 |
| Approved / published | 10 |
| Pending | 4 |
| Rejected / other | 1 |
| Claimed (owner_id set) | 5 |
| Verified | **0** |
| Featured | 5 |
| Missing cover image | 1 |
| Missing coordinates | **15 (100%)** |
| Missing phone | 1 |
| Missing website | 4 |
| Missing address / category | 0 |
| Exact duplicates (name+city) | 0 |
| Reviews / claims / leads / hours / media rows | 0 each |
| Categories rows | 0 |

Headline problems: the dataset is a seed set, **no listing is geocoded** (map and radius search are effectively decorative), nothing is verified, and hard-coded fallback images in `Directory.tsx`/`BusinessDetail.tsx` mask missing media.

---

## 17. Security & Permissions

Solid:
- RLS enabled with sensible ownership rules on all directory tables; public reads restricted to `status='approved'` and `reviews.status='approved'`.
- `has_role()` is SECURITY DEFINER against a separate `user_roles` table (no privilege-escalation vector via profiles).
- Claim approval runs server-side in a trigger, not client code.
- A prior fix revoked `anon` SELECT on sensitive contact/verification columns across directory-adjacent tables.
- Review validation trigger enforces rating range and body length.

Risks to resolve before giving owners access:
1. **INSERT policies have no WITH CHECK visible** on `businesses`, `reviews`, `review_responses`, `business_claims`, `leads` — a client can potentially insert rows with a `user_id`/`owner_id` that is not their own, and `review_responses` inserts are not verified against business ownership.
2. Public submission lets any signed-in user self-assign `owner_id` and `plan` at insert time (`PostListing.tsx` sends both); only `status` is forced to pending.
3. Owner UPDATE on `businesses` is unrestricted by column — an owner could set `featured`, `verified`, `plan`, or `status` themselves once an edit UI exists.
4. No rate limiting on `leads` (anonymous insert) or reviews → spam exposure.
5. `sales_notes` is an internal field on a table owners can read via `owners view own`.
6. Media upload permissions are untested for owners (buckets are private, no owner-facing upload path yet).
7. No ownership-transfer or claim-revocation audit path.

---

## 18. Reviews & Ratings

Submission, one-review-per-user uniqueness, pending-by-default moderation, owner responses, and self-visible pending reviews are all implemented. Missing: **automatic rating/reviews_count recomputation**, reporting/flagging of reviews, spam and bot prevention, verified-customer signal, edit history, helpful votes, and an admin review-moderation queue for directory.

Verdict: **functional but not production-ready** — mainly because the displayed rating will never update from real reviews.

---

## 19. Analytics & Business Value

No directory event tracking exists. There are `increment_*_view/click` functions for deals, events, jobs, reels, and classifieds — **but none for businesses**. Consequently: profile views, website clicks, phone clicks, direction requests, WhatsApp clicks, deal views, lead counts, favorites, and search impressions are all unmeasured. The owner dashboard's "views/leads" figures are mock constants. `search_events` exists for global search but is not populated from directory interactions.

This is the single biggest obstacle to *selling* listings — there is no value proof to show a paying business.

---

## 20. Mobile Responsiveness

Layouts are responsive (Tailwind breakpoints, `MobileNav`, recent mobile passes on home/news/video). Directory-specific issues observed:
- Filter bar collapses into a tall stack on mobile; no bottom-sheet filter pattern and no result count feedback.
- Map/list toggle exists on desktop; map on mobile is short and, with zero coordinates, currently renders nothing useful.
- `BusinessCard` "Call" button routes to the detail page instead of a `tel:` link — a lost primary mobile conversion.
- Long category tile rows and the 200-result grid create very long scrolls with no pagination.
- No gallery/lightbox, so photos have no mobile viewing experience.
- Claim and lead dialogs are standard modals rather than sheets; usable but cramped on small screens.

---

## 21. Technical Debt

- `DashboardBusinesses.tsx` fully mock (`dashboardPhase2Mock`).
- Hard-coded `imageMap` asset fallbacks duplicated in `Directory.tsx` and `BusinessDetail.tsx`.
- Category lists duplicated between `Directory.tsx` and `PostListing.tsx`.
- Two competing hours models (`businesses.hours` vs `business_hours`) and two media models (`gallery` vs `business_media` vs `media_assets`).
- Unused tables: `categories`, `subcategories`, `business_hours`, `business_media`, `cuisine_types`, `community_types`, `languages`.
- Admin bulk actions writing invalid enum values (`active`, `archived`).
- `as any` casts throughout `AdminDirectory.tsx` (typed as `Record<string, any>`).
- No pagination anywhere in directory; hard `.limit(200)`.
- `RelatedCounts` issues 3 queries per expanded row (N+1 pattern in admin).
- Missing indexes for future search: no trigram/GIN on name/description/tags; lat/lng btree is not a spatial index.
- Inert deep link `?action=claim`.
- No react-query caching for directory; every filter change refetches from scratch.

---

## 22. Readiness Scores

| Area | Score |
|---|---|
| Public Directory | 70/100 |
| Business Profiles | 65/100 |
| Search & Discovery | 45/100 |
| Database Architecture | 55/100 |
| Admin Operations | 70/100 |
| Business Owner Portal | 10/100 |
| Claiming & Verification | 40/100 |
| Reviews | 50/100 |
| SEO | 20/100 |
| Monetization | 15/100 |
| Analytics | 5/100 |
| Security | 60/100 |
| Scalability | 35/100 |

**Overall Directory Activation Readiness: 46/100**

---

## 23. Gap Analysis

**P0 — Activation Blockers**
1. Owner portal is mock — claiming grants no capability.
2. Missing/weak `WITH CHECK` on directory INSERT policies; owner UPDATE not column-restricted (`plan`, `featured`, `verified`, `status` self-assignable).
3. Admin bulk verify/archive write invalid `listing_status` values (runtime failures).
4. Status enum lacks draft/suspended/archived/expired needed to operate listings.
5. 100% of listings lack coordinates; no geocoding on submit.
6. No rating aggregation trigger — displayed ratings will never reflect reviews.
7. No image upload path for submitters or owners (URL-only).

**P1 — Required for Commercial Launch**
8. Per-page SEO: titles, descriptions, canonicals, OG, LocalBusiness + breadcrumb JSON-LD, sitemap.xml.
9. Category and city/city+category landing pages.
10. Categories moved to the database, admin-managed, with multi-category support.
11. Directory analytics events (view/call/website/directions/lead) + owner-facing metrics.
12. Server-side search with pagination and Postgres FTS/trigram.
13. Claim verification evidence + reviewable claim queue + notifications.
14. Billing: plan catalog, Stripe checkout, subscription lifecycle, plan-expiry enforcement.
15. Plan-tier feature gating (what premium actually buys).
16. Lead notifications and an owner lead inbox.

**P2 — Growth Features**
17. Sponsored placements in category/city/search results.
18. Structured hours + open-now filtering; holiday/temporary closure.
19. Attribute filters (halal, vegetarian, parking, delivery, women-owned).
20. Photo galleries with lightbox; video/reel attachment to profiles.
21. Review reporting, spam prevention, verified-customer badge.
22. Duplicate merge tooling; bulk CSV import with geocoding.
23. Mobile filter sheet, `tel:` CTA on cards, result counts, pagination.

**P3 — Future Marketplace Features**
24. Multi-location / franchise model with `business_locations`.
25. Metro tier + multi-market rollups and market-scoped SEO.
26. Booking/ordering/reservation integrations, menus.
27. Team/staff access with per-business roles.
28. Advertising inventory and self-serve ad manager.
29. Competitive benchmarking and lead-quality scoring for merchants.

---

## 24. Recommended Activation Sequence

| Phase | Objective | Scope |
|---|---|---|
| **D1 — Foundation Hardening** | Make the data model safe and correct | Status enum expansion, `WITH CHECK` + column-restricted owner updates, fix invalid admin enum writes, rating aggregation trigger, `published_at`/soft delete, geocode existing + new listings |
| **D2 — Taxonomy & Geo Normalization** | Kill free-text drift | Seed `categories`/`subcategories`, add `business_categories` join, add `city_id`/`state_id` FKs + metro tier, admin taxonomy wired to directory |
| **D3 — Business Owner Portal (real)** | Deliver value to claimants | Replace mock with live queries: profile edit, hours, media upload, lead inbox, review responses, plan status |
| **D4 — Claiming & Verification** | Trustworthy ownership | Evidence upload, verification codes, claim queue, notifications, transfer/revoke |
| **D5 — Search + Local SEO** | Organic acquisition | Server-side FTS + pagination + facets, category/city/city+category pages, per-page meta + JSON-LD + sitemap |
| **D6 — Analytics & Lead Tracking** | Prove ROI before selling | Event functions + tables for views/calls/clicks/directions/leads, owner analytics tab, admin performance view |
| **D7 — Premium / Featured / Sponsored** | Packaged inventory | Plan feature gating, featured + sponsored placement engine, expiry enforcement |
| **D8 — Billing & Subscriptions** | Collect revenue | Stripe checkout + webhooks, subscription lifecycle, invoices, billing portal |
| **D9 — Reviews & Reputation** | Defensible content moat | Reporting, spam prevention, verified customers, moderation queue |
| **D10 — Multi-Market Expansion** | Scale beyond Chicago | Metro rollups, market landing pages, bulk import + dedupe pipeline |

Rationale for the ordering change vs. the draft: **analytics (D6) must precede monetization (D7/D8)** — you cannot sell premium placement without showing a merchant their views and calls. And D3 must precede D4, because approving a claim today hands the owner an empty room.
