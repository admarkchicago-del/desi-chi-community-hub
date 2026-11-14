# DesiHerald Events — E4.1 Organizer Provisioning Regression Fix (closeout)

## 1. Exact root cause

**Function:** `public.events_upsert_organizer(uuid,uuid,text,text,text,text,text,text,jsonb)`
(introduced in migration `20260810063129_...`).

- `biz` was declared `public.businesses%ROWTYPE` and populated with `SELECT * INTO biz FROM public.businesses WHERE id = _business_id;`
- The final `INSERT` referenced `coalesce(_avatar_url, biz.logo_url)`.
- `public.businesses` has **no `logo_url` column** — the canonical media column is `businesses.logo` (plus `cover_image`).
- plpgsql compiles statements lazily, so the bad field reference only raised at execution of the INSERT branch. That branch is shared by **both** personal and business organizer creation, so *every* first-time organizer creation failed with
  `record "biz" has no field "logo_url"` — including users with no business at all.

## 2. Canonical Directory media contract

Verified against live schema:

| Table | Media columns |
| --- | --- |
| `public.businesses` | `logo text`, `cover_image text` |

There is no `logo_url`, `logo_path` or `profile_image_url`. Directory still stores a public URL string in `logo`, so Events reuses `businesses.logo` directly. No new column was created; the obsolete `logo_url` assumption was removed.

## 3. Database changes

1. `CREATE UNIQUE INDEX event_organizers_business_uniq ON public.event_organizers (business_id) WHERE business_id IS NOT NULL` (existing indexes retained: unique personal `(user_id) WHERE business_id IS NULL`, unique `(user_id, business_id)`, unique `slug`). No duplicate business organizers existed, so the index applied cleanly.
2. `events_upsert_organizer` rewritten:
   - `biz` rowtype replaced with explicit scalars `biz_name / biz_desc / biz_site / biz_logo` selected from `businesses` — no coupling to the full row shape.
   - Uses `businesses.logo` for the organizer avatar; NULL logo simply yields a NULL `avatar_url`.
   - Business path still gated by `public.can_act_for_business(auth.uid(), _business_id)` — the client-supplied business id is never trusted.
   - Private Directory contact data (`businesses.email`, `businesses.phone`) is **no longer copied** into `event_organizers`; only the user's explicitly entered contact values are stored.
   - `INSERT ... ON CONFLICT DO NOTHING` followed by a canonical re-select, so concurrent/duplicate requests return the existing organizer id.

## 4. Personal organizer provisioning

`auth.users → personal event_organizer`. No business lookup, no business record, no logo required. If a personal organizer already exists it is returned/updated, never duplicated.

## 5. Business organizer provisioning

`auth.users → server-verified management of the business → business-backed event_organizer`.
Inherits only public Directory data: name, description (bio), website, `logo`. All optional; absence never blocks activation.

## 6. Idempotency

- Personal: unique partial index `(user_id) WHERE business_id IS NULL` + pre-select + `ON CONFLICT DO NOTHING`.
- Business: unique partial index `(business_id) WHERE business_id IS NOT NULL` + pre-select + `ON CONFLICT DO NOTHING`.
Frontend button state is no longer the only protection.

## 7. Error handling

`eventErrorMessage()` (`src/lib/events/workflow.ts`) now classifies PostgreSQL internal SQLSTATE classes (22/23/42/…) and internal message shapes (`has no field`, `column ... does not exist`, `violates`, `duplicate key`, …) as internal faults and renders
**"Something went wrong on our side. Please try again."**
Deliberate workflow validation errors (`RAISE EXCEPTION`, SQLSTATE `P0001`, e.g. "You do not manage this business", "Organizer name is required") remain user-facing. Full technical payload (code, message, details, hint) is still logged to the console for diagnosis. No fake success states were introduced.

## 8. Phone field review

`event_organizers.phone` is `text` (verified in `information_schema`); the RPC parameter `_phone` is `text`; the form uses `<Input type="tel">` and sends a trimmed string. No numeric coercion anywhere. No changes required.

## 9. Live test results (real database, authenticated session)

| # | Test | Result |
| --- | --- | --- |
| 10 | Personal organizer create (no business) | PASS — `11a6a8dd…`, avatar/email/phone NULL, no business lookup |
| 14a | Personal create repeated | PASS — same id returned, no duplicate |
| 11 | Business organizer with logo (`Usmania Restaurant`) | PASS — organizer persisted, `business_id` linked, `avatar_url` = `businesses.logo`, website inherited |
| 14b | Business create repeated | PASS — same id returned |
| 12 | Business organizer with `logo = NULL` | PASS — organizer created, `avatar_url` NULL, no exception (logo restored after the test) |
| 13 | Unauthorized business id | DENIED — `P0001 "You do not manage this business"`, no organizer row created |
| Privacy | Business email/phone not copied | PASS — organizer `email`/`phone` NULL after business activation |

## 10. Full workflow canary

Organizer → create event draft (`is_test = true`) → review decision → published → row verified (`status=published`, `moderation_status=approved`, `is_test=true`, organizer attribution intact) → canary event, moderation logs and canary organizer deleted afterwards.

Caveat: the only injected session available in this environment belongs to an **events staff** account (`is_events_staff = true`), so the draft entered the staff insert path (auto-approved moderation state, submitter stamping skipped for staff). The non-staff organizer submit → staff approve path remains as verified in the E2.1 authenticated verification closeout; it was not re-executed here because no non-staff session could be minted.

## 11. Security / privacy

- No changes to `event_organizers` column-level grants; email/phone stay revoked from `anon`/`authenticated`.
- Private Directory contact data is now explicitly excluded from organizer provisioning (an improvement over the previous behaviour, which copied `businesses.email`/`phone`).
- `events_upsert_organizer` remains `SECURITY DEFINER`, `SET search_path = public`, revoked from `PUBLIC`/`anon`, granted to `authenticated`.
- Linter delta after the migrations: none (932 pre-existing project-wide findings, unchanged).

## 12. Regression checks

Events RLS, ticketing dormancy guard, test-inventory exclusion, moderation permissions, search, event lifecycle, featured handling and analytics were untouched; no schema outside `event_organizers` indexing and the one RPC was modified. Unit/integration suite covering directory search, jobs write contracts and readiness all pass.

## 13. Technical validation

- Typecheck (`tsgo --noEmit`): **PASS** (0 errors)
- Tests (`vitest run`): **PASS** — 6 files / 33 tests
- Production build (`bun run build`): **PASS** (23.7s)

## 14. Remaining blockers

None for organizer activation. Open item carried forward: non-staff end-to-end submit→approve re-verification requires a non-staff test session.

E4.1 VERIFIED — ORGANIZER ACTIVATION READY FOR REAL OUTREACH

---

## 15. Browser canary (authenticated, 2026-08-20)

Session: `admarkchicago@gmail.com` (events staff). Fresh records, all removed afterwards.

| Step | Result |
| --- | --- |
| Create personal organizer via `/dashboard/events/organizer` ("E41 Canary Organizer") | PASS — created, card rendered, no console error |
| Create event draft via `/events/submit` | PASS (after fix below) — `status=draft`, `moderation_status=draft`, `submitter_id` = signed-in user |
| Duplicate guard | PASS — a near-identical title blocked submission until acknowledged |
| Submit for review | PASS — `moderation_status=pending`, `submitted_at` stamped, redirect to `/dashboard/events` |
| Staff approve at `/admin/events/moderation` | PASS — `status=published`, `moderation_status=approved`, `reviewed_by` stamped |
| Public detail `/events/e41-canary-event-two` | PASS — event and organizer attribution render |
| Public listing `/events?city=Chicago&state=IL` | PASS — event appears |
| Anonymous read | PASS — event visible, organizer email and phone NOT exposed |
| Cleanup | PASS — 0 canary events, 0 canary organizers remain |

### Defect found and fixed during the canary

`events_guard_privileged()` returned early for **any** events-staff user, including on the organizer-facing
`INSERT` from `/events/submit`. Consequently a staff member's draft was written with `submitter_id = NULL`
and the column defaults `status=published` / `moderation_status=approved` — the event went live instantly,
bypassed review, and the submit page then raised the client-side ownership assertion
("The saved event is not owned by your account"), so the UI reported failure on a row that had in fact
been published.

Fix: the staff early-return now applies only to `UPDATE` (and to server-side workflow calls, which set
`app.events_workflow`). On `INSERT`, staff skip only the organizer/business ownership checks — draft
defaulting and `submitter_id := auth.uid()` are applied to everyone. `admin_events_create_event` is
unaffected because it sets `app.events_workflow = 'on'` before inserting.

Secondary fix: the admin shell notification counter queried `events.status = 'pending'`, which is not a
value of `content_status`, producing a permanent `400` and a silently zeroed pending count. It now reads
`moderation_status = 'pending'`.

### Technical validation (post-fix)
- Typecheck: PASS · Tests: PASS (33) · Build: PASS
- Database linter: 932 findings, unchanged from before the migration (no new issues).
