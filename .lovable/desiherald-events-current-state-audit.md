# DesiHerald Events Center — Current-State Audit & Activation Readiness Review

Date: 2026-08-10 · Mode: read-only audit (no functional changes made)
Auditor role: Senior SaaS Product Architect / Events Platform Operations

---

## 1. Audit Objective — Verdict

**Primary status: PROTOTYPE (UI-rich, backend-disconnected).**

Not "PARTIALLY_CONNECTED", because the connection is non-functional end to end:

1. **Every `event*` table has ZERO rows.** `events`, `event_organizers`, `event_venues`,
   `event_ticket_tiers`, `event_orders`, `event_tickets`, `event_attendee_responses`,
   `event_categories`, `event_email_log`, `event_moderation_logs`, `event_reports`,
   `event_imports`, `event_promo_codes`, `event_revenue_splits` — all `count = 0`.
2. **No Data API grants exist on any `event*` table.** `information_schema.role_table_grants`
   returns nothing for `anon` or `authenticated` on all 15 events tables. RLS is enabled and
   policies exist, but PostgREST cannot reach the tables at all — every read and write from the
   browser fails with a permission error before RLS is even evaluated.
3. **The frontend hides that failure.** `useEvents`/`useEvent` (`src/hooks/useEvents.ts:80-153`)
   catch the error and silently fall back to `MOCK_EVENTS`. `EventSubmit.tsx:80-83` shows
   `toast.success("Event submitted")` even when the insert throws. `EventTickets.tsx:116-118`
   fabricates a `mock-<timestamp>` order id and renders a confirmation screen when the order
   insert fails.

So everything a visitor sees on `/events` today is `src/data/eventsMockData.ts`. Nothing is real.

### Capability support today

| Capability | Supported today? |
|---|---|
| Real event organizers | NO — no organizer self-service profile; submission insert fails |
| Real public event listings | NO — 0 rows; page renders mock seed |
| Paid and free events | NO paid (no payment call at all); free RSVP code exists but cannot write |
| Event discovery | NO (mock only) |
| Event registration / ticketing | NO (writes blocked; no payment provider call) |
| Event promotion | NO — `/events/promote` is a hardcoded price sheet, no billing |
| Admin moderation | PARTIAL code, NO in practice (blocked by grants; richest UI unrouted) |
| Organizer management | NO |
| Event lifecycle management | NO automated lifecycle |
| Revenue generation | NO — zero Stripe/payment code paths in Events |

---

## 2. Architecture Inventory

### Routes (`src/App.tsx`)

| Route | Page | Status |
|---|---|---|
| `/events` | `Events.tsx` | MOCKED (DB fallback) |
| `/events/promote` | `EventsPromote.tsx` | MOCKED — hardcoded `PACKAGES`, no Supabase import |
| `/events/submit` | `EventSubmit.tsx` | BROKEN — insert fails, success toast shown |
| `/events/category/:category` | `EventCategoryPage.tsx` | MOCKED |
| `/events/:slug` | `EventDetail.tsx` | MOCKED (DB fallback) |
| `/events/:slug/tickets` | `EventTickets.tsx` | BROKEN/PLACEHOLDER checkout |
| `/events/:slug/confirmation/:orderId` | `EventConfirmation.tsx` | PARTIAL — reads `sessionStorage` only |
| `/events/location/:state` | `LocationRedirect` | LIVE (redirect) |
| `/venues/:slug` | `VenueDetail.tsx` | LIVE query, 0 rows |
| `/organizer/events/:id/attendees` | `OrganizerAttendees.tsx` | LIVE code, unreachable data |
| `/organizer/events/:id/checkin` | `OrganizerCheckin.tsx` | LIVE code, unreachable data |
| `/organizer/events/:id/reports` | `OrganizerReports.tsx` | LIVE code, unreachable data |
| `/dashboard/events` | `DashboardEvents.tsx` | MOCKED — `dashboardPhase2Mock`, dead buttons |
| `/admin/events` | `admin/AdminEvents.tsx` + `PendingApprovalQueue` | PARTIAL |
| `/admin/events/imports` | `AdminEventsImports.tsx` | BROKEN + **outside `AdminLayout`, no role guard** |
| (none) | `AdminEventsModeration.tsx` | MISSING ROUTE — richest moderation UI is dead code |

### Database objects

- **Tables (15):** `events`, `event_organizers`, `event_venues`, `event_series`,
  `event_categories`, `event_ticket_tiers`, `event_orders`, `event_tickets`,
  `event_attendee_responses`, `event_promo_codes`, `event_revenue_splits`, `event_email_log`,
  `event_moderation_logs`, `event_reports`, `event_imports`. RLS enabled on all 15.
- **Grants:** none for `anon`/`authenticated` on any of them → **P0**.
- **RPCs (events-related):** `increment_event_view`, `is_event_organizer`,
  `lookup_ticket_by_code`, `increment_tier_sold`. There is **no** events equivalent of the
  Marketplace/Directory server-authority RPC layer (no `events_search`, no
  `admin_events_*`, no gated public read).
- **Views / scheduled jobs / edge functions for events:** none.
- **Storage buckets:** none for events (`business-media`, `claim-evidence`, `marketplace-media`,
  `media`, `reels`, `resumes` only) → organizer image upload has nowhere to write.
- **Analytics:** no `events` analytics table/RPC; `log_directory_events` and
  `log_marketplace_events` cover other modules only.

### Architecture map

```text
Discovery (MOCKED) → Detail (MOCKED) → Organizer Submission (BROKEN)
   → Moderation (PARTIAL, dual/duplicated) → Publishing (PARTIAL)
   → Registration/Ticketing (PLACEHOLDER, no payments)
   → Attendee Mgmt (LIVE code / no data) → Completion (MISSING)
   → Analytics (MISSING) → Revenue (MISSING)
```

---

## 3-4. Public Experience & Event Detail

Landing (`Events.tsx`): hero search PARTIAL (reuses `SearchAutocomplete`, but submit only sets
local state and filters with a client-side `.includes()` in `useEvents.ts:61-69`); location filter
**MOCKED and duplicated** — a plain `<select>` over static `EVENT_LOCATIONS`, ignoring the shared
`useUserLocation` / `useLocationSuggest` infrastructure used by Directory and Marketplace; no
Near Me, no radius, no ZIP/neighborhood. Category chips LIVE (client filter). Date filters MISSING
(only a derived "this weekend" row). Featured/Free/Virtual/Trending rows each issue their own
`useEvents()` call with `.limit(200)` — 5+ duplicate full-table fetches per page load. Pagination
MISSING. Sorting fixed ascending. Empty rows silently disappear (`Events.tsx:137`).

Detail (`EventDetail.tsx`): LIVE fields — title, organizer name, gallery, dates, venue/address,
map embed, description, tags, price, CTA, virtual link, contact, website, related events, share,
report. PARTIAL — timezone stored but never displayed; sponsors reduced to a badge. MISSING —
capacity/remaining, age restriction (tag text only), social links, parking, accessibility, refund
policy, agenda/schedule.

---

## 5-7. Organizer Journey / Form / Dashboard

| Stage | Result |
|---|---|
| Account | PASS |
| Organizer profile | NOT BUILT (no self-service `event_organizers` UI) |
| Create event / draft | **FAIL — first blocking point** |
| Venue / images / date / tickets | PARTIAL UI, persistence broken |
| Submit for review | FAIL |
| Admin approval | PARTIAL |
| Publish | PARTIAL |
| Edit after publish | NOT BUILT |
| Attendees / Check-in / Reports | PASS (code) — unreachable data |
| Attendee messaging | NOT BUILT |
| Complete / cancel | NOT BUILT |

**First blocking point:** `src/pages/EventSubmit.tsx:76-83`. The insert into `events` fails
(missing grants; and even with grants, no RLS policy allows a plain user to insert with only
`submitter_id = auth.uid()` — `events owner manage` requires a linked `businesses.owner_id`).
The error is swallowed and reported as success.

**Form data-loss defects:** `address`, `organizer_name/email/phone/website`, the entire ticket-tier
array, and the sponsorship request are collected in the UI but **never included in the insert
payload** — silently discarded. `venue_name` is written to free-text `location`, never to
`venue_id`, so organizer events can never link to `event_venues`. Missing from the form though
present in schema: `latitude/longitude`, `gallery`, `external_url`, `capacity`, `custom_questions`,
`waiver_text`, `price_from_cents/to_cents`, recurrence.

**Schema defect:** `events` carries **two competing state columns** — `status`
(`content_status`: draft/published/archived; note it is *not* the richer `event_status` enum) and
`moderation_status` (text, default `'approved'`). Different screens key off different columns and
never sync them.

**Organizer dashboard** (`/dashboard/events`): 100% `dashboardPhase2Mock`; all four stat cards are
fabricated; Edit/Attendees/Check-in/Promote buttons have no handlers; no link to the real
`/organizer/events/:id/*` tools.

---

## 8-9. Admin & Moderation

Live `/admin/events` supports list/search/filter, pending queue with approve/reject, bulk archive
past events, feature toggle, generic edit, organizer/venue read-only tabs, `event_moderation_logs`
+ `admin_notes` + `logAudit` writes. Writes are RLS-gated by `has_role(auth.uid(),'admin')` — good
in principle, currently moot because grants are missing.

Defects:
- `AdminEventsModeration.tsx` (approve/reject/request-corrections/feature/sponsor/archive with
  notes and history) is **never routed** — dead code, duplicating the live queue with an
  incompatible state model and a second notes store.
- "Request corrections" writes a log row only — no event state change, nothing organizer-visible.
- `/admin/events/imports` is mounted **outside `AdminLayout`** with only an `if (!user)` check —
  any authenticated user can open it. `AdminLayout` itself performs no role redirect at all.
- **Self-publish bypass risk:** `events owner manage` grants `ALL` with no `WITH CHECK` on
  `status`. Any business owner who attaches `business_id` to an event can set
  `status = 'published'` / `is_featured = true` with no moderation.

---

## 10-11. Lifecycle & Ticketing

Lifecycle: MISSING. `useEvents` filters only `status='published'` with **no date filter**, so ended
events never leave results. No cancellation, postponement, sold-out, venue/date-change or
completion handling. No scheduled expiry job (`publish_at` column exists, nothing reads it).

Ticketing classification: **Hybrid C/D placeholder** — internal free RSVP + non-functional paid.
Order/ticket/response inserts and QR ticket codes are real code paths, but **no
`supabase.functions.invoke`, no Stripe/PayPal/Square SDK call exists anywhere in the Events
surface**. Paid orders are written as `payment_status: 'pending'` and the UI states payments are
not live. Refunds, fees, reconciliation, payouts, platform fees: NOT IMPLEMENTED. Duplicate-ticket
prevention and inventory enforcement rely on best-effort client loops (`increment_tier_sold`), not
an atomic server transaction.

---

## 12-13. Monetization & Featured

| Path | Status |
|---|---|
| Free listing | PARTIAL (submission broken) |
| Premium/featured listing | NOT IMPLEMENTED (UI price sheet only) |
| Homepage / category / city promotion | NOT IMPLEMENTED |
| Sponsored event | PARTIAL flag, no billing |
| Ticket service fee | NOT IMPLEMENTED (`fees_cents` hardcoded 0) |
| Organizer subscription | NOT IMPLEMENTED |

Prices on `/events/promote` are hardcoded strings with no Stripe product, price, or checkout
behind them. Featured selection is a manual boolean with **no inventory cap, no date window, no
market/category scoping, no priority ranking** — unlike Directory (`featured_markets`,
`featured_campaigns`) and Marketplace (`marketplace_placement_inventory`). Unlimited featured
inventory is an active commercial risk.

---

## 14-15. Attendee Experience & Location

Save events PARTIAL (`SavedItems` is mock), follow organizers FAIL, register PARTIAL (blocked),
purchase FAIL, my registrations FAIL (confirmation is `sessionStorage`-only), access tickets
PARTIAL, reminders FAIL (scheduled rows never dispatched), cancel registration FAIL, share PASS,
report event PASS (code).

Location: `events` has `city`, `state`, `latitude`, `longitude`, `venue_id`, `is_virtual`,
`is_hybrid` — the schema is adequate. The **frontend ignores it**, using a static city dropdown and
substring matching. No ZIP, no neighborhood, no distance, no Near Me. This duplicates rather than
reuses the shared DesiHerald location system and should be replaced by it, not extended.

---

## 16-17. SEO & Analytics

SEO: JSON-LD `Event` schema exists on the detail page only. **No `<title>`, meta description,
canonical, or OG tags** on `/events` or `/events/:slug`. Sitemap contains only the static `/events`
hub — individual events and category pages are never enumerated (unlike Directory and Marketplace).
No expired-event or duplicate handling. Currently a net-negative SEO posture: thin, mock-backed
pages with no per-page metadata.

Analytics: **zero events-specific instrumentation**. No impressions, detail views, search
appearances/clicks, registration clicks, purchases, external-link clicks, shares, saves, organizer
views, phone/website/directions clicks. Nothing measurable can be shown to an organizer today.

---

## 18. Notifications

Templates exist in `src/lib/eventEmails.ts` (submission-received, approved, rejected,
ticket-confirmation, 7d/24h/2h reminders, update, cancellation, thank-you, sponsored-promo) and
`scheduleEventEmail()` writes rows to `event_email_log` — but **no sender exists**: no edge
function, no cron, no queue worker. The file labels itself placeholder mode. The (unrouted)
approval notifier calls `supabase.auth.admin.getUserById` from the browser and falls back to a
literal `organizer@example.com`. Organizer, attendee and admin notifications are therefore all
**MISSING in delivery**, PARTIAL in authoring.

---

## 19. Security Findings

| # | Severity | Finding |
|---|---|---|
| S1 | P0 | No Data API grants on any of the 15 `event*` tables — module is non-functional; any grant work must add `anon`/`authenticated`/`service_role` grants matched to policies. |
| S2 | P0 | `events owner manage` policy is `ALL` with no `WITH CHECK` on `status`/`is_featured` — business-owner self-publish and self-feature bypass of moderation. |
| S3 | P0 | `/admin/events/imports` is routed outside `AdminLayout` with only an `if (!user)` check — bulk event insert surface exposed to any authenticated user. |
| S4 | P1 | `AdminLayout` performs no role-based redirect; admin gating relies solely on RLS. Inconsistent with the rest of the platform. |
| S5 | P1 | Silent failure masking (`EventSubmit`, `useEvents`, `EventTickets` mock-order fallback) hides authorization and data-integrity errors from users and operators — including fabricating a purchase confirmation for an order that was never stored. |
| S6 | P1 | No organizer INSERT policy on `events` for non-business users; organizer self-service is impossible without one. |
| S7 | P2 | Guest order/ticket policies allow `anon` inserts of `event_orders`/`event_tickets` with `buyer_user_id IS NULL` and no rate limiting or server-side price validation — client supplies `total_cents`. Price tampering risk the moment payments are wired. |
| S8 | P2 | No events storage bucket; any future image upload must not reuse an unrelated public bucket. |

---

## 20-21. Data Integrity & Activation Supply

| Metric | Count |
|---|---|
| Total events | **0** |
| Published / draft / pending / rejected / archived | 0 / 0 / 0 / 0 / 0 |
| Upcoming, next 7 / 30 / 90 days | 0 / 0 / 0 / 0 |
| Events with organizer, venue, city, coordinates | 0 / 0 / 0 / 0 |
| Featured, free, external-registration | 0 / 0 / 0 |
| Organizers / venues / ticket tiers | 0 / 0 / 0 |
| Orders / tickets / RSVPs / promo codes | 0 / 0 / 0 / 0 |
| Moderation logs / reports / imports / email log | 0 / 0 / 0 / 0 |
| Event categories seeded | 0 |

Classification: **REAL DATA 0 · TEST DATA 0 · SEED DATA 0 (in DB)**. All visible inventory is
frontend mock data in `src/data/eventsMockData.ts`, which must never be counted as supply.

Supply by market (Chicago, suburbs, Illinois, Midwest) and by category: **0 across the board.**
Inventory is insufficient to promote the Events service publicly by several orders of magnitude.

---

## 22. Technical Quality

- Typecheck: PASS (`tsgo --noEmit`, exit 0).
- Test suite: PASS (16/16, 3 files) — no events coverage.
- Build: previously green; no events-specific build errors.
- Console: pre-existing `forwardRef` warnings in `ArticleCard`/`ReelsSection` (not events).
- Query hygiene: duplicate `.limit(200)` full fetches per landing row (5+ per page); per-ticket
  serial `increment_tier_sold` loop; no pagination anywhere in Events.
- Route integrity: one built-but-unrouted page (`AdminEventsModeration`), one unguarded admin route.
- Loading/empty/error states: loading PARTIAL, empty PARTIAL (rows vanish), error MISSING (masked).

---

## 23. Activation Blockers (ranked)

### P0 — Cannot Activate
1. **No Data API grants on `event*` tables** — every events read/write fails. Affects all
   workflows. Next step: add grants matched to existing policies in one migration.
2. **Zero production inventory and zero organizers** — nothing to launch. Next step: define a
   seeding/importing plan for real Chicago-area events with real organizers.
3. **Organizer submission is broken and masks the failure** (`EventSubmit.tsx:76-83`) plus missing
   organizer INSERT policy. Next step: add a submission RPC/policy and surface real errors.
4. **Moderation bypass via `events owner manage`** (`ALL`, no `WITH CHECK`). Next step: split
   policies and forbid non-admin writes to `status`/`is_featured`.
5. **`/admin/events/imports` reachable by any authenticated user.** Next step: move under
   `AdminLayout` and add a server-enforced admin check.
6. **Ticket data loss / fake confirmations** — tiers never persisted; `mock-` order ids rendered as
   real confirmations. Next step: remove mock fallbacks from transactional paths.

### P1 — Required Before Public Pilot
7. Single canonical event state machine (`status` vs `moderation_status` duplication).
8. Route or delete `AdminEventsModeration.tsx`; unify moderation notes into one store.
9. Real notification delivery (edge function + dispatcher for `event_email_log`).
10. Replace the bespoke city dropdown with the shared location system; add date filters, pagination.
11. Organizer dashboard wired to real queries and linked to the real organizer tools.
12. Lifecycle: exclude ended events from active results; handle cancel/postpone/sold-out.
13. SEO: page metadata, canonical, OG, per-event sitemap entries, expired-event policy.

### P2 — Important After Pilot
14. Events analytics event schema and organizer-facing metrics.
15. Featured inventory caps, windows, and market/category scoping.
16. Server-side price validation and rate limits on guest order inserts.
17. Events storage bucket + image upload pipeline; capacity/refund/accessibility fields.

### P3 — Optimization / Growth
18. Recurring/multi-day events, series UI, sponsors module, saved events/follow organizer,
    attendee messaging, city/category landing pages.

---

## 24. Activation Readiness Scorecard

| Area | Status | Score | Main blocker |
|---|---|---|---|
| Public Event Discovery | MOCKED | 2/10 | Zero real inventory; mock fallback |
| Search & Location | PARTIAL | 2/10 | Bespoke city dropdown, no geo/near-me |
| Event Detail | PARTIAL | 5/10 | Missing capacity/policy/accessibility fields |
| Organizer Onboarding | MISSING | 0/10 | No organizer profile surface |
| Event Creation | BROKEN | 1/10 | Insert fails; fields silently dropped |
| Publishing Workflow | PARTIAL | 3/10 | Dual state columns; bypass risk |
| Admin Moderation | PARTIAL | 4/10 | Best UI unrouted; unguarded import route |
| Event Lifecycle | MISSING | 1/10 | Ended events never expire |
| Registration / Ticketing | PARTIAL | 2/10 | Writes blocked; tiers not persisted |
| Payments | MISSING | 0/10 | No payment call anywhere |
| Organizer Dashboard | MOCKED | 1/10 | 100% mock, dead buttons |
| User / Attendee Experience | PARTIAL | 2/10 | No real registrations or tickets |
| Monetization | MISSING | 0/10 | Hardcoded price sheet only |
| Analytics | MISSING | 0/10 | No instrumentation |
| Notifications | PARTIAL | 1/10 | No delivery infrastructure |
| SEO | PARTIAL | 2/10 | No metadata, no per-event sitemap |
| Security / RLS | AT RISK | 2/10 | Missing grants + moderation bypass |
| Mobile UX | PARTIAL | 6/10 | Layout fine; no data |
| Production Inventory | EMPTY | 0/10 | 0 events, 0 organizers |

**Overall Events Activation Readiness: 34 / 190 → 18 / 100.**

---

## 25. Executive Assessment

**Current state.** DesiHerald Events is a comprehensive, attractive front end sitting on an
unreachable backend. The schema is genuinely thoughtful — organizers, venues, series, tiers,
orders, tickets, attendee responses, promo codes, revenue splits, moderation logs and an email log
all exist with sensible RLS. But no Data API grants were ever issued, no row was ever written, no
payment integration exists, no notification is ever sent, and the UI is engineered to fall back to
`eventsMockData.ts` whenever the backend fails — which is always. What looks like a working events
marketplace is a demo.

**What is already strong.** The data model (especially ticketing and attendee responses); the
organizer check-in / attendee / reports pages, which are real, correctly RLS-scoped queries; the
`is_event_organizer()` security-definer helper; the moderation-log and audit-log patterns; and the
JSON-LD Event schema.

**What is missing.** Grants, real inventory, organizer self-service, payments, notification
delivery, analytics, lifecycle automation, SEO metadata, featured inventory governance, and honest
error handling.

**First critical bottleneck.** The missing Data API grants on `event*` tables combined with the
frontend's silent mock fallback. Until those two are fixed together, no other work can be verified
— every fix will appear to succeed whether or not it does.

**Recommended activation model: INTERNAL TESTING.** Not a closed pilot: there are zero organizers,
zero events, and a live moderation-bypass policy. Events is at roughly the maturity Marketplace was
at M1.

**Recommended initial product scope: Discovery/listing platform + external registration.** The
architecture supports listings and `external_url` today with modest work; internal paid ticketing
requires a payment provider, fee model, refunds, payouts and reconciliation that do not exist in
any form. Keep the ticketing tables dormant and ship discovery first.

### Top 10 actions before activation (execution order)

1. Add Data API grants to all 15 `event*` tables, matched to existing policies.
2. Remove mock fallbacks from `useEvents`, `useEvent`, `useEventTiers`, `EventTickets`, and surface
   real errors instead.
3. Fix the `events owner manage` policy: no non-admin writes to `status` / `is_featured`.
4. Move `/admin/events/imports` under `AdminLayout` with a server-enforced admin check.
5. Collapse `status` + `moderation_status` into one canonical state machine; route or delete
   `AdminEventsModeration.tsx`.
6. Add an organizer submission path (profile + RPC/policy) and persist every field the form
   already collects, including ticket tiers and organizer contact.
7. Seed real Chicago-area organizers and events; establish a supply board with cohort tagging as
   Marketplace does.
8. Replace the bespoke location dropdown with the shared DesiHerald location system; add date
   filters, pagination, and date-based expiry of ended events.
9. Wire real notification delivery for `event_email_log` (submission received / approved /
   rejected at minimum).
10. Add Events SEO metadata + per-event sitemap entries, and a minimal events analytics event
    schema before any public promotion.

---

*Audit only. No Events code, schema, pricing, or routing was modified.*
