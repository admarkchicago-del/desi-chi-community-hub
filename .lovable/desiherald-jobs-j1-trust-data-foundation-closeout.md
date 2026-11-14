# DesiHerald Jobs — J1 Trust & Data Foundation (Closeout)

Status: **COMPLETE** — Jobs is now a real, database-backed product foundation. No mock data remains on any user-facing path.

## 1. Security (J1.1)
- `jobs_guard_privileged()` trigger blocks self-publication, self-featuring, employer spoofing, and edits to non-draft jobs by non-staff.
- Public `SELECT` removed from `employers`; all public reads flow through security-definer RPCs.
- `job_applications` readable only by the candidate, the owning employer, and staff.
- New: `jobs_update_application_status(uuid, text)` — employer/staff-only, whitelisted status values, revoked from `anon`.

## 2. Lifecycle
`draft → pending → approved | rejected → archived/expired`, server-owned. Approval sets `posted_at` and a 30-day `expires_at`. Rejections carry a reason back to the employer.

## 3. RPC surface (canonical data layer: `src/lib/jobs/api.ts`)
Discovery: `jobs_search`, `jobs_public_detail`.
Employer: `jobs_upsert_employer`, `jobs_my_employer`, `jobs_my_jobs`, `jobs_save_draft`, `jobs_get_draft`, `jobs_submit_for_review`, `jobs_close`, `jobs_employer_applications`, `jobs_update_application_status`.
Candidate: `jobs_apply`, `jobs_my_applications`.
Staff: `jobs_admin_queue`, `jobs_admin_review`, `jobs_moderation_log`.

## 4. Frontend rewired to the database
| Surface | State |
| --- | --- |
| `/jobs` hub (featured / urgent / latest) | live `jobs_search`, skeletons + empty states |
| `/jobs/search` | live search, filters, skeletons, error state |
| `/jobs/:slug` | live detail, JSON-LD JobPosting, preview & expiry banners, real report |
| Apply flow | real `jobs_apply` with resume attachment, auth-gated, duplicate-safe |
| `/jobs/applications` | real candidate applications |
| `/jobs/saved` | live jobs filtered by saved ids |
| `/jobs/post` | real employer gate, draft save, submit for review, edit mode (`?id=`) |
| `/employer` | real employer profile, own jobs, counts, submit/close |
| `/employer/company` (new) | employer profile create/edit with validation |
| `/employer/jobs/:id/applicants` | real applications + status transitions |
| Admin → Jobs → Moderation (new) | approve / request changes with notes, moderation log written |
| Global search + autocomplete | live jobs via a short-TTL cache (`src/lib/jobs/searchCache.ts`) |

## 5. Removed
`MOCK_JOBS`, mock applicants, mock employer stats, `localStorage`-backed applications, and `ApplicationTimeline` (fabricated stages). Saved/recent jobs remain local-only by design (ids only).

## 6. Monetisation
Paid packages are explicitly disabled in the UI — featured/sponsored placement is staff-assigned only. No fake prices are charged or implied.

## 7. Verification
- Typecheck clean.
- Browser pass on `/jobs`, `/jobs/search`, `/jobs/saved`, `/jobs/applications`, `/employer` — render correctly with zero Jobs-related console errors; anonymous users see published jobs only (currently zero, as no jobs are approved yet).

## 8. Known gaps (out of J1 scope)
Job alerts remain local-only; analytics counters, screener questions, employer messaging/scheduling, and paid packages are deferred to J2+.
