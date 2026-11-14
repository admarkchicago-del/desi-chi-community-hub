# Desi Herald — Business Directory
## Phase D2: Real Business Owner Portal — Closeout

Status: **Complete**. The mock owner portal has been replaced with a production-connected portal backed by the D1-hardened schema, RLS, guard triggers, and scoped media storage.

---

## 1. What shipped

### Data & access layer
| File | Purpose |
| --- | --- |
| `src/lib/directory/ownerPortal.ts` | Owner-editable field allowlist, canonical `HoursMap` type, profile-completion scoring, field validation, status copy. |
| `src/lib/directory/ownerSave.ts` | `saveOwnerBusiness()` — writes only allowlisted fields, then re-reads the row to report which values the D1 guard trigger actually accepted. |
| `src/hooks/useOwnerBusinesses.ts` | Resolves all businesses owned by the signed-in user (multi-listing aware) plus any pending claims. |

### Portal UI
| Component | Function |
| --- | --- |
| `OwnerOverview` | Status alerts, profile completion checklist, performance summary. |
| `OwnerProfileForm` | General info, contact, address, socials. Resets `geocode_status` when the address changes. |
| `OwnerHoursEditor` | Weekly schedule editor serialising to the D1 canonical `businesses.hours` JSONB shape. |
| `OwnerMediaManager` | Logo / cover / gallery upload into `business-media` under `business_id/…`, read back via signed URLs. |
| `OwnerReviews` | RLS-scoped approved reviews with reviewer names resolved from `profiles`. |
| `OwnerLeads` | Real lead inbox scoped to the owner's businesses. |
| `OwnerSaveBar` | Sticky unsaved-changes / saving state bar. |
| `src/pages/dashboard/DashboardBusinesses.tsx` | Portal shell: business switcher, deep-linkable tabs, empty/claim states. |

### Admin & cleanup
- `src/pages/admin/AdminDirectory.tsx` — Claim column now shows owner/claimant display name, claim date, and last owner update.
- `src/pages/dashboard/DashboardHome.tsx` — Businesses card now counts real owned listings and live (public) listings.
- `src/data/dashboardPhase2Mock.ts` — all business mocks (`mockBusinesses`, `mockBusinessLeads`, `mockBusinessReviews`) deleted; no mock business data remains anywhere in `src`.

---

## 2. Acceptance tests (executed live against the backend)

Two throwaway accounts (Owner A, Owner B) were created, email-confirmed, signed in with real user JWTs, exercised through the PostgREST/Storage APIs the app itself uses, then deleted along with all test rows and files.

| # | Test | Result |
| --- | --- | --- |
| 1 | Owner insert with spoofed `owner_id`, `status`, `verified`, `featured`, `plan`, `rating` | **PASS** — guard forced `owner_id = auth.uid()`, `pending_review`, unverified, unfeatured, `free`, rating 0 |
| 2 | Owner edits permitted content (description, phone, hours JSONB) | **PASS** — persisted exactly as sent |
| 3 | Owner attempts privilege escalation on update (status/verified/featured/plan/rating/owner_id) | **PASS** — all reverted by `businesses_guard_protected()` |
| 4 | Owner A updates Owner B's listing | **PASS** — zero rows affected (RLS) |
| 5 | Owner A reads Owner B's unpublished listing | **PASS** — no rows returned |
| 6 | Anonymous read of a `pending_review` listing | **PASS** — no rows returned |
| 7 | Owner reads `leads` table broadly | **PASS** — only own-business leads; no platform-wide leak |
| 8 | Owner reads `business_claims` broadly | **PASS** — own claims only |
| 9 | Anonymous read of `business_claims` | **PASS** — denied |
| 10 | Owner uploads to `business-media/<own business id>/` | **PASS** — 200 |
| 11 | Owner uploads to another owner's business folder | **PASS** — 400 denied |
| 12 | Anonymous upload to `business-media` | **PASS** — 400 denied |
| 13 | Signed URL creation for own media | **PASS** — 200 |
| 14 | Full TypeScript typecheck after de-mocking | **PASS** — clean |

Cleanup verified: test businesses deleted, test storage object deleted, both test auth users deleted.

---

## 3. Design decisions

- **Private bucket + signed URLs.** `business-media` cannot be made public (workspace policy `cloud_block_public_buckets`), so the portal issues long-lived signed URLs, mirroring the existing admin media pattern.
- **Storage paths keyed by business id.** Policies match the first path segment against a business the caller owns, so renaming a business never breaks or re-scopes access.
- **Write-then-verify saves.** Because guard triggers silently coerce protected fields, `saveOwnerBusiness()` re-reads the row and surfaces "requested but not applied" values instead of showing a false success.
- **Reviews → profiles is a manual join.** `reviews.user_id` references `auth.users`, not `profiles`, so reviewer names are fetched in a second RLS-scoped query.

---

## 4. Remaining risks / follow-ups

| Risk | Impact | Suggested next step |
| --- | --- | --- |
| Signed URLs expire (5-year TTL) | Media eventually 404s | Refresh signatures on read, or revisit public-bucket policy |
| No owner-initiated "submit for review" transition audit entry | Harder moderation forensics | Log owner status-change requests to `admin_audit_log` in D3 |
| Lead status updates by owners are not yet wired | Owners can read but not triage leads | Add owner-scoped `leads.status` update policy + UI |
| `business_hours` / `business_media` tables remain (deprecated in D1) | Schema confusion | Drop after confirming no external consumers |
| Non-business dashboard modules still mock-backed | Inconsistent data fidelity | Continue phase rollout (marketplace, events, jobs, deals) |
| Claim flow UI is read-only in the portal | Owners must claim from public pages | Add in-portal claim submission in D3 |
