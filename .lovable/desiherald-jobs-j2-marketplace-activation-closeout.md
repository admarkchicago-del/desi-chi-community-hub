# DesiHerald Jobs — J2 Marketplace Activation Closeout

Date: 2026-08-11 (UTC)
Scope: Employer acquisition, supply activation, demand measurement, marketplace
operations, trust, SEO, notifications, pilot readiness.

---

## 1. Verdict

**Technical readiness: COMPLETE (J2).**
**Pilot readiness: NOT READY — zero real supply and zero real demand in the database.**

DesiHerald Jobs is now a fully wired, server-authoritative marketplace: every
acquisition, publishing, moderation, measurement and retention path exists,
is permission-gated and is measured from live data. What it does not have is a
single real employer, job, application or search. J2 delivers the machine; the
pilot cannot start until supply is loaded into it.

---

## 2. Live snapshot (queried against the production database)

| Signal | Value | Pilot target |
|---|---|---|
| Live (approved, unexpired) jobs | 0 | 25 |
| Employers | 0 | 10 |
| Employers with an active job | 0 | 8 |
| Pending moderation | 0 | ≤ 10 |
| Expired jobs | 0 | — |
| Cities with supply | 0 | 3 |
| Categories with supply | 0 | 5 |
| Employer prospects in pipeline | 0 | — |
| Invitations sent / accepted | 0 / 0 | — |
| Candidate profiles | 0 | — |
| Applications | 0 | 20 |
| Saved jobs / alerts | 0 / 0 | — |
| Discovery events (search, view, apply) | 0 | — |
| Notifications queued/sent | 0 | — |
| Open trust reports | 0 | — |

Featured capacity: 6. Default job duration: server-configured in
`jobs_launch_settings`. Email delivery: **disabled** (notifications are recorded
in `job_notifications` but not dispatched) — this is intentional until a pilot
sender is chosen.

---

## 3. What was completed in this pass

### Automatic expiration and lifecycle
- `jobs_notify_expiring()` — 3-day pre-expiry warnings to employers.
- `jobs_process_lifecycle()` — expires stale postings and emits notifications.
- Hourly `pg_cron` schedule `jobs-lifecycle-hourly`, so expiry no longer depends
  on someone opening a page.

### Notifications
- `jobs_admin_review` and `jobs_apply` now write through `jobs_notify` for
  approval, rejection, new-application (employer) and application-received
  (candidate) events, with delivery status tracked per row.

### SEO for closed and expired postings
- `JobDetail.tsx` marks expired roles `[Closed]`, switches robots to
  `noindex,follow`, drops `JobPosting` structured data for non-active jobs and
  keeps a stable canonical URL. Expired pages stay readable for humans without
  polluting the index with dead roles.

### Operations console
- New route `/admin/jobs/activation` (`AdminJobsActivation.tsx`) as the single
  staff surface for supply health, acquisition, reports and performance.
- Fixed a real defect found during verification: the activation panel was
  reading field names the RPC never returned (`live_jobs`, `active_employers`,
  `min_*` targets), so every metric rendered `0 / 0` and the board falsely
  announced **PILOT READY** on an empty marketplace. The panel now maps the
  canonical `admin_jobs_activation_overview` payload and correctly reports
  **SUPPLY NOT READY (0 / 25 jobs, 0 / 8 employers, 0 / 3 cities, 0 / 5
  categories)**.

### Featured inventory
- `jobs_admin_set_featured` enforces the configured capacity (6) for overlapping
  featured windows; staff-only, with temporal start/end windows.

---

## 4. Operational questions the console can now answer

1. How far is supply from the pilot threshold? — readiness checklist, live.
2. What is waiting on staff? — pending moderation and open trust reports.
3. Where is demand unmet? — zero-result searches, unmet queries/cities/categories.
4. Where do employers drop off? — prospect → invited → accepted → employer →
   draft → submitted → approved → published → first application funnel.
5. What is about to disappear? — expiring-in-7-days inventory.

All five read from live tables; none are mocked.

---

## 5. Remaining blockers to a controlled pilot

1. **Supply.** 0 employers, 0 jobs. Requires manual recruitment through the
   acquisition pipeline (prospects → invitations) or staff-assisted posting.
2. **Email delivery is off.** Notifications accumulate but are not sent. Enable
   `email_delivery_enabled` in launch settings once a sender is configured,
   otherwise invited employers hear nothing.
3. **No demand signal.** Zero discovery events means gap analysis and funnel
   panels have nothing to learn from until traffic exists.

Recommendation: begin employer recruitment in 3 cities × 5 categories, enable
email delivery, then re-read the activation board. J3 (growth and monetisation)
should not start before the readiness checklist turns green on live data.
