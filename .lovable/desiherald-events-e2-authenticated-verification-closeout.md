# DesiHerald Events — E2.1 Authenticated Workflow Verification Closeout

**Mode:** live database, real authenticated accounts, real UI. No mocks, no simulated responses.
**Date:** 2026-08-10

---

## 1. Verification method

Three real accounts were created through the Auth API and used for every scenario:

| Account | Role | Purpose |
|---|---|---|
| `e2a@desiheraldtest.com` | authenticated user | Organizer A — canonical happy path |
| `e2b@desiheraldtest.com` | authenticated user | Organizer B — cross-account isolation |
| `e2admin@desiheraldtest.com` | `admin` | Moderation and staff-only surfaces |

Two verification layers were run:

1. **Data layer** — direct PostgREST/RPC calls with each account's real JWT (31 scenarios).
2. **UI layer** — Playwright with the real Supabase session restored into `localStorage`, driving `/dashboard/events`, `/events/submit`, `/admin/events/moderation`, and the anonymous `/events` page.

Every event created during verification is flagged `is_test = true`.

---

## 2. Canonical workflow — verified end to end

| Step | Result |
|---|---|
| Organizer identity created (`events_upsert_organizer`) | PASS |
| Personal organizer reused, never duplicated | PASS |
| Event created as draft | PASS |
| Draft saved with incomplete data | PASS |
| Draft reloads with exact persisted values (UI reload test) | PASS |
| Submission blocked while required fields missing | PASS |
| Submission accepted once complete (`event_submit_for_review`) | PASS — `moderation_status → pending` |
| Event appears in admin queue (`admin_events_queue`) | PASS |
| Admin requests changes → organizer edits → resubmits | PASS |
| Admin approves (`event_admin_review`) | PASS — `moderation_status → published` |
| Approved event readable anonymously | PASS |
| Organizer edits published event → forced back to review | PASS |
| Organizer cancels event (`event_cancel`) | PASS — removed from public reads |

UI evidence: organizer workspace renders live counts (Published / In review / Drafts / Cancelled), the submit form shows a live completeness meter and server-validated blockers, and the moderation console renders the pending item with Approve / Request changes / Reject / History actions.

---

## 3. Security boundaries — verified

| Boundary | Result |
|---|---|
| Anonymous cannot create events or organizers | PASS |
| Anonymous cannot read draft / pending / rejected / cancelled events | PASS |
| Anonymous cannot read internal columns (`submitter_id`, `reviewed_by`, `reviewed_at`, `submitted_at`, `correction_notes`, `rejection_reason`) | PASS — column-level grants |
| Organizer B cannot read or edit Organizer A's event | PASS |
| Organizer cannot self-approve (`moderation_status`, `status`) | PASS — `events_guard_privileged()` |
| Organizer cannot set `is_featured`, `is_sponsored`, `priority` | PASS |
| Organizer cannot spoof `submitter_id` or `organizer_id` | PASS |
| Non-staff denied on `admin_events_queue` / `event_admin_review` | PASS |
| Slug is server-generated and un-spoofable | PASS — `events_set_slug_trg` |
| Ticketing dormant for organizers (`event_ticket_tiers`, `event_promo_codes`) | PASS — hard error |
| `is_test` events invisible to the public, including by direct ID | PASS |

---

## 4. Defects found and remediated during the gate

1. **Organizer duplication** — `events_upsert_organizer` created a new personal organizer on every call. Orphans cleaned; unique partial index `event_organizers_user_personal_uniq (user_id) WHERE business_id IS NULL` added, and the RPC now reuses the existing personal identity.
2. **Event creation failure (slug)** — `slug` was required with no default and the client generator collided. Slug generation moved server-side via `events_set_slug_trg`.
3. **PII exposure** — anonymous clients could read internal moderation fields. Blanket `SELECT` for `anon` revoked and replaced with public-column grants; `src/hooks/useEvents.ts` now selects an explicit `PUBLIC_EVENT_COLUMNS` whitelist.
4. **Ticketing dormancy gap** — organizers could still insert paid tiers and promo codes. `events_ticketing_dormant_guard` extended to both tables.
5. **Test-data leak path** — the public read policy could surface `is_test` rows by direct ID. Policy hardened.
6. **Unreachable moderation console** — `AdminEventsModeration` existed but was not routed. Route added at `/admin/events/moderation`.
7. **Untagged UI test record** — the event created through the browser was not flagged; all `[E2 TEST]` rows are now `is_test = true`.

---

## 5. Public inventory truthfulness

```
events: 9 total → 9 test, 0 real
publicly published, non-test events: 0
```

The public `/events` page renders an honest empty state ("No upcoming events yet") with a call to submit. No mock or seeded events remain anywhere in the public surface.

---

## 6. Residual limitations (not blockers for E3)

- **Ticketing, orders, check-in, payouts remain dormant by design.** Not in E2 scope; must not be advertised.
- **Zero real supply.** The platform is technically ready but commercially empty; organizer recruitment is an E3/E4 activity.
- **Email notifications** for submission / approval / correction are not yet wired — organizers currently only see state in the dashboard.
- **Recurring series, venues and imports** exist as schema and admin surface but are not part of the verified organizer path.

---

## 7. Verdict

All E2 gate conditions are met: authenticated organizer identity works, drafts persist, submission is server-validated, moderation is staff-only and server-authoritative, approval publishes to the real public surface, privilege escalation is blocked across every tested vector, and no fake data reaches users.

**E2 VERIFIED — READY FOR E3 DISCOVERY ACTIVATION**
