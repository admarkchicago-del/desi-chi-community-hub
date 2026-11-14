# DesiHerald Deals — D1 Closeout: Canonical Ownership & Server-Enforced Lifecycle

Date: 2026-08-12 · Predecessor: `.lovable/desiherald-deals-d0-audit.md` (PROTOTYPE, 11/100, NO-GO)

## D1 Status

**PASS** — all D1 completion-gate criteria verified against the live database with isolated canaries.
D1 is a trust-boundary phase, not a public Deals launch. Public discovery is still fixture-driven (deliberately out of scope, see Remaining Gaps).

## Canonical Ownership

- **Directory integration:** `deals.business_id` is now `NOT NULL`, FK → `public.businesses (ON DELETE CASCADE)`, indexed. `merchant_id` was dropped from `deals`.
- **Owner authorization:** `public.deals_owns_business(business_id, user_id)` (SECURITY DEFINER, `search_path=public`) returns true only when the user is `businesses.owner_id` **or** holds an `approved` row in `business_claims`. Every owner-side RPC, the RLS policies, and the insert/update guard trigger call it. A client-supplied `business_id` is never trusted.
- **Parallel merchant identity resolution:** `deal_merchants` (name/slug/email/phone/logo/plan/verified — a duplicate identity carrying merchant PII, 0 rows) was **dropped**. Replaced by `public.deal_business_settings`, keyed by `business_id`, holding only Deals-specific configuration: `onboarding_state`, `notify_on_moderation`, `redemption_instructions`, `internal_activation_status`. No PII, no second identity, RLS-scoped to the authorized business owner and staff. `is_deal_owner()` was rewritten onto the canonical path.

## Lifecycle

- **Supported states:** `draft`, `pending`, `active`, `rejected`, `expired`, `archived`. (Legacy `deal_status` labels `approved`/`featured`/`sponsored`/`scheduled`/`paused` remain in the enum but are no longer produced or treated as public; `active` + `is_featured` is the canonical representation.)
- **Supported transitions:** `draft→pending` (owner), `rejected→pending` (owner resubmit), `pending→draft` (owner withdraw), `pending→active` (staff), `pending→rejected` (staff), `active→expired` (staff or automatic), `active/draft/rejected/expired→archived`. Everything else raises.
- **Server enforcement:** three layers — (1) `deals_guard_privileged` BEFORE INSERT/UPDATE trigger forces `status='draft'`, `submitter_id=auth.uid()`, zeroed counters/flags on insert and freezes every privileged column on update, and refuses edits once status leaves `draft`/`rejected`; (2) RLS restricts what rows are writable at all; (3) the RPCs are the only path that raises status, each running under `app.deals_privileged`. Timestamps recorded: `submitted_at`, `reviewed_at`, `reviewed_by`, `published_at`, `expired_at`, `archived_at`.

## Security

- **Owner direct active insert:** BLOCKED — silently downgraded to `draft` by the guard (verified: row stored as `draft`).
- **Owner self-feature:** BLOCKED — `is_featured` is frozen on insert and update; `admin_deals_set_featured` is staff-gated (`Staff access required`).
- **Business impersonation:** BLOCKED — `deals_save_draft` with another owner's `business_id` raises "You are not authorized to manage this business"; direct insert fails the RLS `WITH CHECK` and the guard; cross-owner UPDATE matches 0 rows.
- **Anonymous draft/pending/rejected visibility:** BLOCKED — public policy requires `status='active'`.
- **Expired public visibility:** BLOCKED at query time (`ends_at > now()` in the policy) and reconciled in the database by the hourly expiry job.
- **Additional:** anonymous writes denied (`42501`); `deal_business_settings` never publicly readable; all new SECURITY DEFINER functions pin `search_path` and are revoked from `anon`.

### Public read contract
```sql
status = 'active'
AND (starts_at IS NULL OR starts_at <= now())
AND (ends_at   IS NULL OR ends_at   >  now())
AND business is 'approved' | 'published'
```
Enforced in RLS, not the frontend.

## Owner Workflow

- **Save draft:** REAL — `/deals/submit` now selects one of the user's authorized Directory businesses, saves through `deals_save_draft`, and returns a real deal id. The toast-only fake path is gone; location comes from the business listing (no new hardcoded city data added).
- **Submit:** REAL — `deals_submit` validates and transitions to `pending`. Copy reads "Deal submitted for review." No invented SLA.
- **View statuses:** `/merchant/deals` groups real records into All / Drafts / In review / Live / Rejected / Expired / Archived, with state-appropriate actions only (Draft: submit, archive · Pending: withdraw · Rejected: reason + resubmit, archive · Live: view, metrics · Expired: read-only, no silent reactivation).

## Admin

- **Moderation queue:** `/admin/deals` replaced generic CRUD with a real queue (Awaiting review / Live / Rejected / Expired / Drafts / Archived), showing deal, business (linked to Directory), category, submitted time, offer, validity window, state and inline validation problems.
- **Approve / Reject / Expire / Archive / Feature:** all call `admin_deals_approve`, `admin_deals_reject` (reason required), `admin_deals_expire`, `admin_deals_archive`, `admin_deals_set_featured`. The admin UI cannot bypass the contracts.
- **Audit trail:** every action writes to the existing `admin_audit_log` (`module='deals'`) via `deals_audit()` with action, deal id, business id, actor, actor role, from/to status, reason and metadata. Events: `deals.draft.created`, `deals.draft.updated`, `deals.submitted`, `deals.withdrawn`, `deals.approved`, `deals.rejected`, `deals.expired`, `deals.archived`, `deals.featured.changed`.

## Expiration

- **Automation:** `public.deals_expire_due()` scheduled via pg_cron as `deals-expire-due` (`23 * * * *`), matching the Jobs pattern. It also retires elapsed featured windows.
- **Public removal:** immediate — the RLS predicate stops serving the deal the moment `ends_at` passes, independent of the job.
- **Database lifecycle:** the job reconciles `active → expired` with `expired_at` set and `is_featured` cleared. Idempotent (second run expired 0 rows).

## Canary Results

Isolated canary users (2 owners + 1 staff), 2 canary Directory businesses, 9 canary deals. 39/39 assertions PASS.

| Area | Result |
|---|---|
| Ownership (own business PASS / other business DENIED) | PASS |
| Draft persisted (`status=draft`, correct business + submitter) | PASS |
| Direct publish attack (`status='active'` insert) | PASS — stored as `draft` |
| Featured attack (owner update + staff RPC) | PASS — DENIED |
| Cross-owner update | PASS — 0 rows |
| Submit `draft → pending` | PASS |
| Owner self-approval (RPC + direct update) | PASS — DENIED |
| Admin approval `pending → active`, public visible | PASS |
| Rejection: reason required, owner sees it, public cannot | PASS |
| Resubmit after rejection | PASS |
| Invalid dates / invalid category / contradictory pricing / expired submission / missing fields | PASS — human-readable errors |
| Expiry: public cut-off, `deals_expire_due`, idempotency, expired invisible | PASS |
| Audit trail (all lifecycle events, with business/actor/from→to) | PASS |
| Anonymous security (live read PASS; draft/pending/rejected/expired hidden; write denied) | PASS |

Error experience samples (surfaced verbatim to users): "You are not authorized to manage this business", "Select a valid deal category", "The end date must be after the start date", "The deal price must be lower than the original price", "This deal has already ended — update the end date before submitting", "A rejection reason is required", "Staff access required". `dealsErrorMessage()` in `src/lib/deals/api.ts` maps any residual Postgres codes (42501, constraint names, enum failures) to plain language and logs the technical detail.

**Cleanup:** all canary deals, businesses, audit rows, the temporary admin role, canary profiles and the three canary auth accounts were deleted. Post-run state verified: `deals=0`, `deal_business_settings=0`, `admin_audit_log(module='deals')=0`, `businesses=22` (pre-D1 count), `canary auth users=0`, cron job present.

## Tests

- **Typecheck:** PASS (`tsgo --noEmit`, 0 errors).
- **Build:** PASS (`bun run build`, 12.3s).
- **RLS/security suite:** PASS (live canary suite above, run with real anon/authenticated/staff JWTs).
- **Regression:** PASS — 33/33 vitest tests green, including Directory search e2e and the Jobs write-contract suite. Directory claims/ownership untouched and exercised indirectly by the ownership canaries (`businesses` guard, `business_claims` approval path). Marketplace, Events, Jobs, News and Reels have no dependency on the dropped `deal_merchants`; the three stale references (`AdminCommandPalette`, `AdminQuality`, `useVouchers`) were repointed to the canonical business.
- Linter note: the project-wide Supabase linter warnings (extension-in-public, pre-existing SECURITY DEFINER exposure) are unchanged by D1; new Deals functions are `anon`-revoked.

## Remaining Gaps (genuine, deferred by design)

1. Public discovery (`/deals`, `/deals/:slug`, category/city pages) still renders `dealsMockData.ts` fixtures — no live deal is publicly discoverable yet.
2. No Deals search/query RPC; no geo/Near Me; Deals location still duplicates hardcoded city data in the fixture module (**D2 dependency:** adopt the shared Directory/Marketplace location model; no new hardcoded location data was introduced in D1).
3. Voucher/claim/redemption UI still unreachable from the public surface; save/claim remain localStorage.
4. Featured is staff-manual only — no entitlement model, checkout, Stripe or paid promotion.
5. No Deals analytics, merchant performance dashboard, notifications/emails on approve/reject, or SEO surfaces.
6. `deal_status` enum retains legacy labels (`approved`, `featured`, `sponsored`, `scheduled`, `paused`) that the lifecycle no longer emits — safe, but worth pruning once no historical data depends on them.
7. `deal_business_settings` exists but is not yet written by any UI.
8. Repost/republish of an expired deal is intentionally not implemented.

## Recommended D2 (smallest next phase)

**D2 — Real Public Deals Surface on the Canonical Record.** Replace `dealsMockData` in `/deals`, `/deals/:slug`, category and city routes with live reads of the RLS-eligible active set; add a single canonical `deals_search` RPC (text + category + city + sort) reusing the shared Directory/Marketplace location model rather than the hardcoded city list; connect view/click counters; wire the existing voucher issue/redeem RPCs to real UUID-backed deals. Explicitly still deferred: featured checkout/Stripe, analytics dashboards, saved deals, notifications, SEO expansion.
