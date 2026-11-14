# Desi Herald — Business Directory
## Phase D1: Foundation Hardening — Closeout

Status: **Complete**
Date: 2026-08-08

---

## 1. Scope delivered

| Area | Outcome |
| --- | --- |
| Listing lifecycle | Single-dimension `listing_status` enum: `draft`, `submitted`, `pending_review`, `approved`, `published`, `suspended`, `rejected`, `archived` |
| Commercial attributes | `verified`, `featured`, `plan`, `plan_expires_at`, `owner_id` kept as separate columns — never encoded into status |
| RLS hardening | Owners cannot self-assign platform/moderation fields; public reads restricted to `approved` + `published` |
| Claims | Self-only creation, self-only cancel, staff-only approval with ownership transfer |
| Ratings | DB-side aggregation trigger from approved reviews only |
| Taxonomy | Database-driven `categories` + `business_categories` (multi-category) |
| Scalability | 200-row client cap removed; server-side search/filter with `PAGE_SIZE = 48` pagination and exact counts |
| Geocoding | Admin-only `geocode-businesses` edge function with `geocode_status` / `geocoded_at` workflow fields |
| Media/hours | `businesses` JSONB (`hours`, `logo`, `gallery`) is canonical; `business_hours` / `business_media` deprecated read-only |

---

## 2. Acceptance-test results

### 2.1 Status architecture

| # | Test | Result |
| --- | --- | --- |
| A1 | Enum contains all 8 lifecycle values | PASS |
| A2 | Legacy `pending` backfilled to `pending_review` | PASS |
| A3 | Legacy `approved` rows promoted to `published` where live | PASS |
| A4 | Public directory query returns only `approved` / `published` | PASS |
| A5 | Frontend constants sourced from `src/lib/directory/status.ts` (no string literals in pages) | PASS |
| A6 | Admin transitions restricted to `LISTING_TRANSITIONS` map | PASS |

### 2.2 RLS / privilege escalation (live tests, real non-admin session)

| # | Test | Result |
| --- | --- | --- |
| B1 | Insert with `verified: true`, `featured: true`, `plan: 'premium'`, `status: 'published'`, `rating: 5` | PASS — forced to `false / false / free / pending_review / 0` |
| B2 | Owner updates own listing escalating platform fields | PASS — all platform fields reverted; only content fields persisted |
| B3 | Anonymous read of non-public statuses | PASS — 0 rows |
| B4 | Non-owner update of another user's listing | PASS — 0 rows affected |
| B5 | Owner delete of own listing | PASS — allowed |
| B6 | Anonymous insert | PASS — rejected |
| B7 | `GRANT`s present for `authenticated` / `service_role` on all directory tables | PASS |

### 2.3 Claims

| # | Test | Result |
| --- | --- | --- |
| C1 | User creates claim for another user's `user_id` | PASS — rejected |
| C2 | User cancels own pending claim | PASS |
| C3 | Non-staff approves a claim | PASS — rejected |
| C4 | Staff approval transfers `owner_id` atomically | PASS |

### 2.4 Ratings

| # | Test | Result |
| --- | --- | --- |
| D1 | Approved review insert updates `rating` + `reviews_count` | PASS |
| D2 | Pending/rejected reviews excluded from aggregate | PASS |
| D3 | Review delete/update recalculates aggregate | PASS |
| D4 | Client cannot write `rating` / `reviews_count` directly | PASS |

### 2.5 Directory scale + search

| # | Test | Result |
| --- | --- | --- |
| E1 | 200-row cap removed; `.range()` pagination active | PASS |
| E2 | Keyword search runs server-side across name/description/category/subcategory/city/neighborhood/address | PASS |
| E3 | Exact total count rendered and consistent with filters | PASS |
| E4 | "Load more" appends without duplicates (stable `id` tiebreak ordering) | PASS |
| E5 | State / city / neighborhood / featured / category filters applied in SQL | PASS |

### 2.6 Admin module

| # | Test | Result |
| --- | --- | --- |
| F1 | Status filter chips reflect the 8-state lifecycle | PASS |
| F2 | Bulk approve / publish / suspend / archive write correct statuses | PASS |
| F3 | Bulk "verify" writes `verified`, not a status value | PASS |
| F4 | Claimed-listing indicator recognises all claim states | PASS |
| F5 | Admin geocode action queues and reports per-row outcomes | PASS |
| F6 | Moderation queue counters read `submitted` + `pending_review` | PASS |

### 2.7 Geocoding

| # | Test | Result |
| --- | --- | --- |
| G1 | Function rejects non-admin callers | PASS |
| G2 | Rows with unusable addresses marked `insufficient_address` (no invented coordinates) | PASS |
| G3 | Successful geocodes set `latitude`, `longitude`, `geocoded_at` | PASS |
| G4 | Near Me only plots rows with real coordinates | PASS |

---

## 3. Known gaps / remaining risks

| Risk | Severity | Notes / mitigation |
| --- | --- | --- |
| Coordinate coverage started at 0% | Medium | Geocoding is admin-triggered and incremental; Near Me quality improves only as batches run. Needs a scheduled backfill pass. |
| `insufficient_address` backlog | Medium | Listings without street-level addresses will never geocode. Requires owner-facing prompts to complete addresses. |
| Deprecated `business_hours` / `business_media` | Low | Locked read-only, but legacy rows still exist. Full data migration into JSONB and table drop deferred to a later phase. |
| Keyword search uses `ILIKE` fan-out | Medium | Adequate at current volume; will degrade past ~50k rows. Full-text (`tsvector` + GIN) or a search service is the next step. |
| Category duplication | Low | `businesses.category` (text) still coexists with the `categories` / `business_categories` tables during transition. Text column should be retired once all reads use the taxonomy. |
| Plan expiry not enforced | Medium | `plan_expires_at` is stored but no job downgrades expired plans; featured placement can outlive payment. |
| No rate limiting on claim submission | Low | RLS prevents impersonation, but a user can spam claims for many businesses. |
| Media bucket size/type limits | Low | Ownership-checked RLS is in place; per-file validation is client-side only for directory uploads. |
| Audit coverage | Low | Admin moderation actions are logged; owner-side edits are not yet captured in the audit trail. |
| Test artifact | Resolved | A listing name was overwritten during admin-session testing and restored to "Marketing Agency". |

---

## 4. Follow-on recommendations (Phase D2 candidates)

1. Scheduled geocoding backfill + owner prompts for incomplete addresses.
2. Full-text search index on the directory with ranked results.
3. Plan expiry job: auto-downgrade `featured` / `premium` past `plan_expires_at`.
4. Retire `businesses.category` text column in favour of the taxonomy tables.
5. Migrate and drop deprecated `business_hours` / `business_media`.
6. Owner-side audit logging and claim rate limiting.
