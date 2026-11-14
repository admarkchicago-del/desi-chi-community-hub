# DesiHerald Jobs — Activation Readiness Audit

**Date:** 2026-08-11 · **Mode:** Audit only (no code or DB changes made)
**Current maturity:** **J0 → low J1** (schema exists; public product is mock-driven)
**Launch verdict:** **NO-GO**

---

## 1. Live Now (verified)

- Jobs database schema exists and is real: `jobs` (44 cols), `employers`, `job_applications`, `job_categories` (14 rows), `job_packages` (9 rows), `job_payments`, `job_analytics`, `job_alerts`, `saved_jobs`, `job_reports`, `job_moderation_logs`, `screener_questions`, `employer_messages`, `candidate_profiles`, `resumes`.
- **Admin Jobs console** `/admin/jobs` (`src/pages/admin/AdminJobsNew.tsx`) is genuinely backend-connected: reads `jobs` + `employers` via Supabase, status/feature controls through `ModuleManager`, plus `JobApplicantsPanel` reading `job_applications`, `candidate_profiles`, `resumes` and updating application status.
- **Candidate profile & resumes** (`/jobs/profile`, `src/pages/CandidateProfile.tsx`, `src/lib/resumes.ts`) read/write `candidate_profiles` and `resumes` for real.
- Admin cross-module surfaces query real Jobs data: `AdminQuality.tsx` (job quality/warning scan), `AdminHome.tsx` (pending jobs, `job_payments` revenue), `AdminRevenue.tsx`, `AdminCommandPalette.tsx`.
- RLS is enabled with sensible ownership shape on applications/messages/alerts (`is_job_employer()` security-definer helper exists).

## 2. Partially Implemented

- **Admin moderation**: statuses can be flipped from the generic table manager, but there is no dedicated review queue with reason capture writing to `job_moderation_logs` (table is empty and no code writes to it). Legacy `src/pages/AdminJobs.tsx` is a mock-only screen not routed.
- **Employer entity**: `employers` table exists with `owner_id`, `verified`, `plan`, `active_package` — but **no employer-facing UI writes to it**. `/employer` (`EmployerDashboard.tsx`) renders `MOCK_JOBS` and random view/applicant numbers.
- **Monetization**: `job_packages` (9 rows) and `job_payments` exist and appear in admin revenue, but no checkout path exists for Jobs. `/jobs/packages` and `PostJob.tsx` show **hardcoded prices ($49 / $99)** in component code — not the DB packages, not Stripe.
- **Search**: `/jobs/search` works but filters run entirely client-side over `MOCK_JOBS` via `src/hooks/useJobs.ts`. Global search (`src/lib/search/aggregate.ts`, `suggest.ts`) also indexes `MOCK_JOBS`.

## 3. Not Implemented

- No public Jobs page reads the database. `Jobs.tsx`, `JobsSearch.tsx`, `JobDetail.tsx`, `SavedJobs.tsx`, `Applications.tsx`, `EmployerApplicants.tsx` all import `MOCK_JOBS` from `src/data/jobsMockData.ts`.
- **Post a Job is non-functional**: `PostJob.tsx` `submit()` fires a toast and navigates — no Supabase insert, no draft, no preview, no employer linkage.
- **Apply is non-functional**: `JobDetail.tsx` shows `"Application submitted! (Demo mode)"`; applications persist to `localStorage` (`dh:job_applications`) via `useLocalApplications`. Status progression is a fake `simulateProgress()` button.
- No Jobs RPCs beyond `increment_job_view` and `is_job_employer`. No Jobs Edge Functions, no scheduled expiry job, no webhooks.
- No company/employer public pages, no city/category Jobs landing routes, no `JobPosting` JSON-LD, no per-job canonical/meta (`useDocumentMeta` absent from `JobDetail.tsx`), sitemap contains only `/jobs`.
- No Jobs analytics events emitted (`src/lib/analytics/*` contains no job events); `job_analytics` is empty.
- No Jobs notifications or emails of any kind (no templates, no outbox, no send path).
- Saved jobs, job alerts, recent jobs are `localStorage` only (`dh:saved_jobs`, `dh:job_alerts`, `dh:recent_jobs`) despite `saved_jobs` / `job_alerts` tables existing → **orphaned tables**.
- No spam/rate limiting, no employer verification workflow, no reporting write path (`job_reports` empty; report button is a toast).

## 4. Launch Blockers (P0)

1. **Self-publish / self-feature vulnerability.** `jobs submitter insert` WITH CHECK is only `submitter_id = auth.uid()`; `jobs submitter update own pending` likewise. No column guard and **no guard trigger** exists on `jobs` (only `set_updated_at`). Any authenticated user can insert a row with `status='approved'`, `is_featured=true`, `is_sponsored=true`, and an arbitrary `employer_id`/`business_id` — bypassing moderation and impersonating an employer.
2. **No posting path** — employers cannot create a job at all.
3. **No application path** — candidates' applications never reach the database or the employer.
4. **Employers unreadable anonymously.** `employers` has a `public read` policy but `anon` lacks table-level SELECT (`has_table_privilege('anon','public.employers','SELECT') = false`), so any public company data would fail with a permission error.
5. **Trust language unsupported by code**: "Approval typically within 24 hours", verified badges, "2x/5x visibility" claims, halal/visa-friendly flags — none are enforced or verified anywhere.
6. **Zero supply** — 0 jobs, 0 employers, 0 applications.

## 5. Architecture

| Layer | Actual |
|---|---|
| Public routes | `/jobs`, `/jobs/search`, `/jobs/post`, `/jobs/packages`, `/jobs/profile`, `/jobs/saved`, `/jobs/applications`, `/jobs/alerts`, `/jobs/:slug`, `/jobs/location/:state` (redirect) |
| Employer routes | `/employer`, `/employer/jobs/:id/applicants` (both mock) |
| Dashboard | `/dashboard/jobs` (`dashboardPhase2Mock`) |
| Admin | `/admin/jobs` (real), `src/pages/AdminJobs.tsx` (dead/unrouted mock) |
| Tables | jobs, employers, job_applications, job_categories, job_packages, job_payments, job_analytics, job_alerts, saved_jobs, job_reports, job_moderation_logs, screener_questions, employer_messages, candidate_profiles, resumes |
| Enums | job_status(draft,pending,approved,rejected,archived,expired), job_type, job_work_mode, job_experience, job_application_method, job_application_status, job_payment_status, job_package_kind, job_alert_frequency |
| Functions | `increment_job_view`, `is_job_employer` (both SECURITY DEFINER) |
| Triggers | `jobs_set_updated_at`, `employers_set_updated_at`, `job_applications_set_updated_at` — **no workflow guard** |
| Edge Functions | none for Jobs |

### Surface inventory

| Surface | Route | Status | Backend | Prod-ready |
|---|---|---|---|---|
| Jobs hub | /jobs | UI ONLY | No (MOCK_JOBS) | No |
| Job search | /jobs/search | UI ONLY | No | No |
| Job detail | /jobs/:slug | UI ONLY | No | No |
| Post a job | /jobs/post | UI ONLY | No | No |
| Packages | /jobs/packages | UI ONLY (hardcoded prices) | No | No |
| Saved jobs | /jobs/saved | UI ONLY (localStorage) | No | No |
| Applications | /jobs/applications | UI ONLY (localStorage) | No | No |
| Job alerts | /jobs/alerts | UI ONLY (localStorage) | No | No |
| Candidate profile | /jobs/profile | LIVE | Yes | Partial |
| Employer dashboard | /employer | UI ONLY | No | No |
| Employer applicants | /employer/jobs/:id/applicants | UI ONLY | No | No |
| Dashboard Jobs | /dashboard/jobs | UI ONLY | No | No |
| Admin Jobs + applicants | /admin/jobs | LIVE/PARTIAL | Yes | Partial |
| Legacy admin jobs | (unrouted) | DEAD | No | No |
| Company pages | — | MISSING | — | — |
| City/category Jobs SEO pages | — | MISSING | — | — |
| Jobs emails | — | MISSING | — | — |
| Jobs analytics | — | MISSING | — | — |

## 6. Employer Journey — status

Sign in ✅ → create employer profile ❌ (no UI) → verify ❌ → post job ❌ (toast only) → draft/preview ❌ → submit ❌ → edit/close/renew ❌ → performance ❌ (random numbers) → applicants ❌ (mock) → contact applicant ❌ ("coming soon") → promote/pay ❌.
**Breaks at step 2.** Directory `businesses` (21 rows) has no link to `employers`; `jobs.business_id` exists as an unused optional FK. Reuse is technically sensible later; nothing is wired today.

## 7. Candidate Journey — status

Browse ✅ (mock data) → search/filter ✅ (client-side over mocks) → detail ✅ (mock) → save ⚠️ localStorage → **Apply ❌ non-functional (demo toast + localStorage)** → resume upload ✅ (real, on profile page only) → track applications ⚠️ localStorage with a fake "advance status" button → withdraw ⚠️ local → alerts ⚠️ local → report ❌ toast.
**Application handling classification: NON-FUNCTIONAL** (schema supports internal/external/email via `application_method` + `application_target`, but no path uses it).

## 8. Search & Discovery

Powered by `src/hooks/useJobs.ts` filtering `MOCK_JOBS` in memory. URL state is real (`useSearchParams`, deep-linkable, back/forward OK). WHAT = title/company/description substring. WHERE = plain text substring over `location/city/state` — **no ZIP, no geo radius, no coordinates, no shared `useUserLocation` context** (unlike Directory/Marketplace/Events). Filters (category, type, work mode, experience, min salary, language, urgent, visa-friendly, halal) all operate on mock fields — they are real filters over fake data, i.e. **fake in production terms**. No pagination, no sort control, no search analytics, no zero-result logging. A second, separate Jobs search path exists in global search (`aggregate.ts`) — **duplicate engines, both mock**.

## 9. Monetization

DB: `job_packages` (9 rows), `job_payments` (empty), `packages`, `job_package_kind` enum. UI: hardcoded `$49` / `$99` in `PostJob.tsx` and `JobPackages.tsx` — **placeholders, not DB or Stripe values**. No Jobs checkout, no entitlement grant, no promotion window, no invoices. Marketplace/Directory Stripe functions exist but are not wired to Jobs. **DesiHerald cannot charge an employer for Jobs today.**

## 10. Featured / Sponsored

`jobs.is_featured`, `is_sponsored`, `sponsor_label` are plain booleans with **no start/end window, no inventory limits, no targeting, no payment link, no auto-expiry**. Ranking boost exists only in the mock sort in `useJobs.ts`. Admin can toggle `is_featured` via `ModuleManager`. Sponsored disclosure is a badge only.

## 11. Analytics

No Jobs events are defined or emitted anywhere in `src/lib/analytics/`. `job_analytics` table and `increment_job_view()` RPC exist but are never called from the app. `view_count`/`application_count` columns are never incremented.
Cannot currently answer: most-viewed jobs, employers receiving applicants, category demand, zero-result searches, demand-vs-supply cities, Apply-click conversion, featured vs organic performance. **All unmeasurable.**

## 12. SEO

Only `/jobs` in `public/sitemap.xml` and `scripts/generate-sitemap.ts`. Job detail pages have no `useDocumentMeta`, no canonical, no dynamic title/description, **no `JobPosting` structured data**. No company, category or city Jobs routes. Expired-job SEO treatment absent. Jobs currently contributes essentially nothing to organic acquisition.

## 13. Supply Snapshot (live DB)

jobs **0** (approved 0 / draft 0 / pending 0 / expired 0) · employers **0** · verified employers **0** · job_applications **0** · candidate_profiles **0** · resumes **0** · saved_jobs **0** · job_alerts **0** · job_payments **0** · job_analytics **0** · job_reports **0** · job_moderation_logs **0** · job_categories **14** · job_packages **9** · businesses **21** (potential employer prospects, no relationship modelled).

## 14. Security & Trust

- **P0**: `jobs` INSERT/UPDATE policies do not constrain `status`, `moderation_status`, `is_featured`, `is_sponsored`, `employer_id`, `view_count`, `application_count`; no guard trigger. Self-approval, self-feature and employer impersonation are possible.
- Employer isolation on `job_applications` / `job_analytics` / `employer_messages` is correctly enforced via `is_job_employer()`; employer cross-access looks sound at the policy level (not runtime-tested — zero data).
- `employers` anon SELECT grant missing while a public-read policy exists (inconsistency).
- No rate limiting, no duplicate detection, no phishing/URL checks, no employer verification workflow, no suspension flow. Reporting is a toast; `job_reports` is unwritten.
- Note: end-to-end runtime security tests were **not executed** — no employers, jobs or users exist to test with. Findings above are policy/trigger inspection based.

## 15. Cross-module boundaries

Jobs is correctly separated from Marketplace, Directory and Events at the data layer (own tables, own enums, own routes). Shared infra reused: auth (`useAuth`), admin shell/RBAC, `ModuleManager`, global search aggregator, storage for resumes. **Not** reused (and arguably should be considered later): `useUserLocation` shared location context, analytics event pipeline, Stripe checkout, email/notification infra.

## 16. Code quality

TypeScript check passes clean. Dev server serves `/jobs` (HTTP 200). No Jobs-specific tests exist (`src/test/` contains only `example.test.ts`). No Playwright Jobs specs. E2E candidate/employer/admin flows **could not be run** because the posting and apply flows do not persist anything.

## 17. Responsive

Not formally re-tested in this audit beyond code inspection: Jobs pages use the standard container/grid patterns shared with audited modules (`grid sm:grid-cols-2`, `lg:grid-cols-[280px_1fr]`, `pb-16 lg:pb-0` for MobileNav). No responsive defects identified by inspection; **treated as UNVERIFIED** since the underlying flows are mock-only.

## 18. Activation Readiness Scorecard

| Area | Status | Blocker | Notes |
|---|---|---|---|
| Public Jobs UX | PARTIAL | No | Polished, but mock-backed |
| Job Search | FAIL | Yes | Client-side over MOCK_JOBS |
| Job Detail | FAIL | Yes | Mock data, no SEO/schema |
| Employer Onboarding | NOT IMPLEMENTED | Yes | No employer profile UI |
| Job Posting | FAIL | Yes | Toast only, no insert |
| Applicant Flow | FAIL | Yes | localStorage demo |
| Employer Dashboard | FAIL | Yes | Mock + random metrics |
| Admin Moderation | PARTIAL | Yes | Generic table; no queue/reasons/logs |
| Authentication | PASS | No | Shared auth works |
| RLS / Security | FAIL | Yes | Self-approve / self-feature / employer spoof |
| Trust & Safety | NOT IMPLEMENTED | Yes | No reports, verification, rate limits |
| Location | FAIL | No | Text-only; no geo/shared context |
| SEO | NOT IMPLEMENTED | No | No JobPosting schema or landing pages |
| Analytics | NOT IMPLEMENTED | Yes (for pilot) | No events emitted |
| Notifications | NOT IMPLEMENTED | Yes | No email infra for Jobs |
| Monetization | NOT IMPLEMENTED | No | Hardcoded placeholder prices |
| Featured Jobs | PARTIAL | No | Booleans, no windows/inventory |
| Mobile UX | PARTIAL | No | Unverified against real flows |
| Supply | FAIL | Yes | 0 jobs, 0 employers |
| Employer Acquisition Readiness | FAIL | Yes | No pipeline, no Directory link |

## 19. Gap Register

### P0 — Launch / Security Blockers
1. **Privilege escalation on `jobs`** → Evidence: policies constrain only `submitter_id`; no guard trigger → any user self-publishes/self-features and can spoof `employer_id` → Next: server-owned column guard trigger + workflow RPCs.
2. **No job creation path** → `PostJob.tsx` submit = toast → employers cannot participate → Next: employer profile + job draft/submit RPCs.
3. **No application persistence** → `useLocalApplications` localStorage; "(Demo mode)" toast → candidates believe they applied; employers receive nothing → Next: server-authoritative apply RPC honouring `application_method`.
4. **`employers` anon SELECT grant missing** → public company data would 403 → Next: align grants with the public-read policy.
5. **Unsupported trust claims in UI** (24h approval, verified badge, visibility multipliers) → Next: remove or back with real workflow.

### P1 — Activation Requirements
Database-backed Jobs search RPC (WHAT + WHERE + geo, paging, facets) replacing `useJobs`/mock aggregator; real job detail with lifecycle states; employer workspace (profile, drafts, edit, close, renew, applicants); admin review queue writing `job_moderation_logs`; job expiry automation; migrate saved jobs/alerts to the existing empty tables; Jobs analytics events; reporting write path; Jobs notification/email plan (delivery currently unconfigured for Jobs).

### P2 — Monetization & Growth
DB-driven packages, Jobs checkout + entitlements, featured windows with inventory/targeting and automatic ranking expiry, promotion attribution, supply/demand activation board, Directory-business → employer prospect pipeline.

### P3 — Later
Screener questions UI (table exists, unused), employer↔candidate messaging (`employer_messages` unused), interview scheduling, recommendations, resume search, JobPosting rich results tuning.

## 20. Activation Questions

1. Employer can post a real job today? **NO** — `PostJob.tsx` performs no write.
2. DesiHerald can review before publication? **PARTIAL** — admin can change status in `/admin/jobs`, but nothing reaches the queue and moderation logging is unused.
3. Candidate can find that job? **NO** — public search reads `MOCK_JOBS`.
4. Candidate can apply? **NO** — demo toast + localStorage.
5. Employer can receive/view the application? **NO** — no employer UI on `job_applications` (admin-only panel exists).
6. Control abusive/fraudulent listings? **NO** — no reports, verification, rate limits; self-approval is possible.
7. Jobs auto-expire? **NO** — `expires_at` column exists; no cron/trigger/RPC.
8. Renew/repost? **NO**.
9. Feature/promote jobs? **PARTIAL** — admin boolean toggle only; no windows, inventory or auto-expiry.
10. Charge for Jobs today? **NO** — no checkout; prices hardcoded.
11. Measure views and Apply conversions? **NO** — no events emitted; `job_analytics` empty.
12. Identify cities/categories needing employer recruitment? **NO** — no search or supply analytics.
13. Ready for employer onboarding? **NO**.
14. Exact blockers? Items P0-1 through P0-5 above, plus zero supply.

## 21. Recommended Next Phase (scope only — not built)

**J1 — Jobs Trust & Data Foundation** (mirrors the Events E1 pattern):
1. Harden `jobs` RLS with a `jobs_guard_privileged()` trigger freezing `status`, `moderation_status`, `is_featured`, `is_sponsored`, `employer_id`, counters; fix `employers` grants.
2. Employer identity: `employers_upsert` RPC + minimal employer profile UI; decide (do not auto-couple) the optional `businesses` → `employers` link.
3. Lifecycle RPCs: `job_save_draft`, `job_submit_for_review`, `job_admin_review`, `job_close`, plus expiry automation.
4. Replace `MOCK_JOBS` in `Jobs.tsx`, `JobsSearch.tsx`, `JobDetail.tsx`, `SavedJobs.tsx` with a real `jobs_search` RPC and DB reads.
5. Server-authoritative `job_apply` RPC honouring `application_method`, with employer-side applicant view.
6. Remove unsupported trust/pricing claims until backed by real workflow.

Monetization, featured inventory, SEO landing pages and supply activation should follow as J2+ once the above is verified end-to-end.
