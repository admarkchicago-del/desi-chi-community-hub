# Desi Herald — Business Directory
## Phase D6 Closeout: Analytics, Leads & Business Value Measurement

Status: **Complete and verified** (live database + browser verification)

---

## 1. What D6 set out to answer

Every artefact in this phase exists to answer three questions:

1. **Owner:** "Is Desi Herald actually working for my business?"
2. **Staff:** "Where is demand, where is supply missing, and which listings deliver value?"
3. **Platform:** "Which surfaces convert, and what can we defensibly monetize?"

---

## 2. Data model

### `directory_events`
Append-only event stream. Columns: `event_type` (enum), `environment` (enum:
production / preview / development), `business_id`, `user_id`, `session_id`,
`surface`, `category`, `city`, `state`, `search_query`, `normalized_query`,
`result_count`, `zero_result`, `position`, `referrer_kind`, UTM triple,
`metadata` jsonb, `occurred_at`.

Indexes: `(business_id, occurred_at desc)`, `(normalized_query, occurred_at desc)`,
`(session_id, created_at desc)`.

**Environment separation is first-class** — preview/localhost traffic never
contaminates production reporting, because every read RPC filters on
`environment`.

### Event taxonomy (18 types, frozen)
Discovery: `directory_view`, `search_performed`, `category_viewed`,
`city_viewed`, `filter_applied`.
Exposure: `business_impression`, `business_profile_view`.
Intent: `phone_clicked`, `website_clicked`, `directions_clicked`,
`email_clicked`, `social_clicked`, `share_clicked`, `save_clicked`.
Conversion: `lead_form_opened`, `lead_submitted`, `review_submitted`,
`claim_clicked`.

### Lead attribution
`leads` gained `source_surface`, `search_query`, `session_id`,
`referrer_kind`, `utm_source`, `utm_medium`, `utm_campaign` — so an inquiry
can be traced back to the search that produced it.

### Rollups
`business_metrics_daily` + `rollup_business_metrics()` keep owner dashboards
fast as the event table grows.

---

## 3. Write path

`public.log_directory_events` (security definer) is the **only** write path:

- batch insert (array of validated events)
- rejects unknown event types / oversized batches
- session-based rate limiting
- normalizes the search query server-side for reliable demand reporting
- never trusts a client-supplied `user_id` — it is derived from the JWT

Client: `src/lib/analytics/track.ts`
- one session id per browser session
- batches (20 events or 5s), `fetch` with `keepalive` so events survive unload
- impressions de-duplicated per business per session
- fully fail-safe: analytics errors never surface to or block the user

---

## 4. Instrumented surfaces

| Surface | Events |
|---|---|
| Directory hub (`Directory.tsx`) | `directory_view` |
| Category landing | `category_viewed`, `search_performed` |
| City landing | `city_viewed`, `search_performed` |
| `DirectoryExplorer` | `search_performed` (one per *settled* query, never per keystroke; carries `result_count` so zero-result demand is measurable) |
| `BusinessResultCard` | `business_impression` via IntersectionObserver at 50% visibility — a listing only counts as "seen" when it really was on screen |
| `BusinessDetail` | `business_profile_view`, `phone_clicked`, `website_clicked`, `directions_clicked`, `email_clicked`, `social_clicked`, `share_clicked`, `save_clicked`, `claim_clicked` |
| `LeadFormsDialog` | `lead_form_opened`, `lead_submitted` (+ attribution written onto the lead row) |

---

## 5. Read path (all security-definer, ownership/role enforced)

Owner-scoped — an owner can only ever read their own business:
- `owner_directory_metrics(_business_id, _days, _environment)`
- `owner_directory_daily(...)`
- `owner_directory_top_queries(...)`

Staff-only:
- `admin_directory_overview(...)`
- `admin_directory_top_businesses(...)` — impressions, views, CTR, actions, leads, conversion
- `admin_directory_top_queries(..., _zero_only)` — demand and dead-end searches
- `admin_directory_demand_gaps(_dimension: category|city, ...)` — demand vs supply

`directory_analytics_started_at()` powers the honest "no data yet ≠ zero
performance" messaging.

---

## 6. UI delivered

**Owner:** `src/components/dashboard/business/OwnerPerformance.tsx`, wired as a
**Performance** tab in `DashboardBusinesses`. Search appearances, profile views,
contact actions and inquiries — each with period-over-period trend — plus an
activity chart, a contact-method breakdown and the searches that surfaced the
listing. Explicit copy explains de-duplication and the analytics start date.

**Staff:** `src/pages/admin/AdminDirectoryAnalytics.tsx` at
`/admin/directory-analytics` (sidebar: Community → Directory Analytics, gated
on `directory:view`). Three tabs: Top listings, Search demand (incl. zero-result
searches), Supply gaps (category and city demand vs supply).

---

## 7. Verification (live, this environment)

- Browsed the directory hub and a city landing page headless; confirmed rows
  landed in `directory_events`:
  `directory_view/directory_hub ×1`, `city_viewed/city_page ×2`,
  `search_performed/city_page ×2`, `business_impression/city_page ×3`,
  all tagged `environment = development` — i.e. environment separation works.
- Loaded `/admin/directory-analytics` as staff: overview cards, trends and the
  top-listings table rendered with real values (2 searches, 3 listings with
  1 impression each).
- Opened the owner **Performance** tab: rendered the zero-state honestly
  ("Analytics has been collecting since …") rather than implying zero demand.
- TypeScript clean (`tsgo --noEmit`). No new console errors; the two observed
  400s are pre-existing admin notification queries unrelated to D6.

---

## 8. Known limitations / next steps

- `rollup_business_metrics()` exists but is not yet on a schedule; owner reads
  currently hit the raw event table. Schedule it (pg_cron or an edge function)
  before event volume grows.
- Bot filtering is heuristic (session + engagement based), not IP/UA based.
- No revenue attribution yet — `plan` and `featured` are exposed in the admin
  table so lift can be measured, but pricing/packaging is a D7 concern.
- Search-events legacy table (`search_events`) still exists in parallel; it can
  be retired once dashboards fully rely on `directory_events`.

Do not automatically begin D7.
