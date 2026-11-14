# DesiHerald Events — E2 Organizer Activation & Publishing Workflow (closeout)

## 1. Identity model audit (as found)

| Entity | Reality before E2 |
| --- | --- |
| `auth.users` / `profiles` | Account identity only. No events capability. |
| `event_organizers` | Public-facing organizer record with `user_id`, but no business link, no active flag, **all columns readable by anyone** (email + phone leaked). |
| `businesses` | Directory entity with `owner_id` + approved claims (`can_act_for_business`). No path to publish events. |
| `events` | `submitter_id`, `organizer_id`, `business_id` all optional; nothing forced an organizer identity. `can_manage_event` already accepted any of the three. |

**Canonical model adopted:** account = `auth.users`. Capability = `event_organizers`, one row per identity.
A user may hold a *personal* organizer profile and one *business* organizer profile per business they
own (`event_organizers.business_id`, uniquely indexed per user+business). Events are attributed to an
organizer profile; `submitter_id` remains the audit trail of who created the row.

## 2. Lifecycle (server-authoritative)

`draft → pending → (approved | correction_required | rejected) → published`, plus `cancelled` at any point.

State is **never** written from the client. The trigger `events_guard_privileged()` freezes
`status`, `moderation_status`, review, correction, cancellation, featured/sponsored, `is_test`,
`view_count` and `submitter_id` on all organizer writes, and blocks re-attribution to an
organizer/business the user does not manage. Transitions run only through:

| Function | Who | Effect |
| --- | --- | --- |
| `event_submit_for_review` | organizer / staff | Validates completeness server-side, sets `pending`, stamps `submitted_at`, logs `submitted`. |
| `event_admin_review(approve\|request_correction\|reject)` | events staff | Publishes, or returns to organizer with a required note; stamps `reviewed_by/at`; logs the decision. |
| `event_cancel` | organizer / staff | Requires a public reason, freezes further edits, logs `cancelled`. |

Material edits (title, time, venue, address, city, virtual/registration link) to a published event
automatically return it to `pending` — organizers cannot silently change an approved event.

## 3. Read model

- `events_my_organizers()`, `events_eligible_businesses()`, `events_upsert_organizer()` — organizer identity.
- `events_my_events()` — every event the user can manage, in any state, with correction/rejection context.
- `admin_events_queue(status)` — staff queue with organizer attribution and contact.
- `events_public_organizer(slug)` — public organizer card (no email/phone).

## 4. Security posture

- `event_organizers`: table-wide `SELECT` revoked from `anon`/`authenticated`; column-level grants expose
  only name, slug, bio, website, avatar, socials, verified, business link. Email/phone reachable only
  via owner/staff functions.
- `events`, `event_venues`, `event_moderation_logs`: blanket `ALL` grants to `anon` removed and replaced
  with least-privilege grants (`anon` = read-only; moderation logs = authenticated read under RLS).
- Organizers can now read the moderation history of their own events (rejection/correction context).
- All workflow functions revoked from `PUBLIC`/`anon`; `events_log` is internal-only.

### Verified anonymous boundaries (live REST checks)
| Check | Result |
| --- | --- |
| `event_organizers.email` as anon | `42501 permission denied` |
| `event_organizers` public columns as anon | allowed |
| `event_submit_for_review` as anon | `42501 permission denied` |
| `admin_events_queue` as anon | `42501 permission denied` |
| `events_my_organizers` as anon | `42501 permission denied` |
| `INSERT` into `events` as anon | `42501 permission denied` |
| Published event read + organizer join as anon | allowed |

## 5. Frontend

- `/events/submit` — real create/edit surface: organizer selection, draft save, live completeness meter,
  correction/rejection banners, sticky Save draft / Submit for review actions. Success is claimed only
  after the database returns the row.
- `/dashboard/events` — organizer workspace backed by `events_my_events()`: Published / In review /
  Drafts / Cancelled, per-event submit, edit, view live and cancel.
- `/dashboard/events/organizer` — organizer identity manager, including "publish as one of your businesses".
- `/admin/events/moderation` — real queue with approve & publish, request changes (note required),
  reject (reason required) and full moderation history.
- Public event detail shows organizer attribution, verification, and a cancellation notice; cancelled
  events are excluded from listings.

## 6. Not in scope / still dormant

- Ticketing, orders and attendee check-in remain blocked by `events_ticketing_dormant_guard()`.
  Registration is handled by the organizer's external link.
- Email notifications on approval/correction are not wired to a live sender.
- **UNVERIFIED:** the authenticated end-to-end path (create → submit → approve) could not be executed
  in this environment — no signed-in session was available. Anonymous boundaries and static typing were
  verified; the signed-in flow should be exercised once a test organizer account is signed in.
