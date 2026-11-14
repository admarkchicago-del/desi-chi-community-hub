# DesiHerald Reels — R0 Audit

**Overall Product State:** PROTOTYPE
**Launch Verdict:** NO-GO
**Readiness Score:** 31/100

---

## Executive Finding

Reels is **two disconnected halves**. A real database module exists (`public.reels` + likes/saves/comments/reports, RLS, private `reels` storage bucket, counter triggers, an admin console at `/admin/reels` that performs genuine writes), and a real creator upload path exists (`/reels?tab=post` uploads to Storage and inserts a `pending` row). But **the public-facing product — the feed, explore, search suggestions, homepage strip and the in-page "admin" tab — is powered entirely by the fixture file `src/data/reelsMockData.ts`.** Nothing a visitor sees comes from the database.

There is exactly **1 real Reel row** in production (approved, no duration, 0 views), **1 creator**, **0 businesses**, **0 likes/comments/saves/reports**, **0 Reels published in the last 30 days**. Storage holds 2 objects.

There are no Reel detail URLs, no video processing, no analytics, no SEO/sharing surface, and the sponsored flag is client-writable by the submitting creator. Reels is a convincing demo, not a service.

---

## What Is Real Today

| Area | Evidence |
|---|---|
| Reels schema | `supabase/migrations/20260603052248_*.sql` — `reels`, `reel_likes`, `reel_saves`, `reel_comments`, `reel_reports`; enums `reel_category`, `reel_status`, later `reel_source` (`20260603053200_*.sql`) |
| RLS + GRANTs | All 5 tables RLS-enabled with grants; public read limited to `status IN ('approved','featured')` |
| Counter integrity | Trigger fn `public.reels_bump_counter()` (SECURITY DEFINER, search_path pinned) on likes/saves/comments/reports; `public.increment_reel_view(uuid)` RPC |
| Private storage | Bucket `reels`, `public = false` (verified); owner-folder-scoped INSERT/UPDATE/DELETE/SELECT policies + admin read |
| Creator upload | `src/pages/Reels.tsx` `PostView` — auth-gated, real `supabase.storage.from("reels").upload()` + `insert` into `reels` with `status: 'pending'` |
| YouTube ingest | `src/lib/youtube.ts` + `reels_source_consistency` CHECK constraint |
| Admin console | `src/pages/admin/AdminReels.tsx` → `ModuleManager` (`src/components/admin/ModuleManager.tsx`) — real `update({status})`, sponsored toggle, delete, all audit-logged via `src/lib/admin/audit.ts` |
| Permissions model | `src/lib/admin/permissions.ts` includes a `reels` module with view/edit/approve scopes |

## What Is Mock / UI-Only

| Surface | File | Status |
|---|---|---|
| Public Reels feed | `src/pages/Reels.tsx` `FeedView` → `allReels` from `src/data/reelsMockData.ts` | **MOCK** |
| Explore tab | `src/pages/Reels.tsx` `ExploreView` | **MOCK** |
| In-page "admin" tab (`/reels?tab=admin`) | `Reels.tsx` `AdminView`, `useState(initialPending)` — approvals mutate local state only | **MOCK / MISLEADING** |
| Homepage Reels strip | `src/components/home/ReelsSection.tsx` → `reels` fixture | **MOCK** |
| Search suggestions | `src/lib/search/suggest.ts` (fixtures, links to `/reels?id=` which is not a route) | **MOCK + BROKEN LINK** |
| Global search aggregation | `src/lib/search/aggregate.ts` — `reels.map(toScorableReel)` from fixtures | **MOCK** |
| Creator "My Reels" | `src/pages/dashboard/DashboardReels.tsx` → `mockReels` from `src/data/dashboardPhase3Mock.ts` | **MOCK** |
| Business/Deal/Event sheets | `src/components/reels/{BusinessSheet,DealSheet,EventSheet}.tsx` — fixture-backed | **MOCK** |
| Likes/saves/reports in feed | `src/components/reels/ReelCard.tsx` — `useState` only, no writes | **UI-ONLY** |

---

## Public Reels

| Route | Purpose | Access | Data source | Status |
|---|---|---|---|---|
| `/reels` | Feed | Public | fixtures | MOCK |
| `/reels?tab=explore` | Search/browse | Public | fixtures | MOCK |
| `/reels?tab=post` | Submit | Auth (guarded) | Supabase | REAL |
| `/reels?tab=admin` | "Moderation" | **Public, unguarded** | local state | MOCK / P0 |
| `/reels/location/:state` | Redirect | Public | `LocationRedirect` | PARTIAL (redirects to `/reels`, no state filter) |
| `/dashboard/reels` | My Reels | Auth | fixtures | MOCK |
| `/admin/reels` | Moderation | Admin | Supabase | REAL |

**No Reel detail route exists.** No canonical URL, no creator page, no category/topic/location Reel pages. Feed: client-side `.filter()` on a fixed array; no pagination, no cursor, no infinite scroll, no ranking, no trending, no location filtering. Sorting is array order.

---

## Creator Workflow

Real: auth gate, 2-step form, video/thumbnail pick, client validation (100MB video, 5MB image, `type.startsWith('video/')`), upload, insert as `pending`. Missing: duration/aspect-ratio validation, upload progress (text label only), resumable/failed-upload recovery, draft state, preview, edit-rejected, resubmit, delete/archive UI, and any real "My Reels" workspace. Rejection reasons have no column and no surface.

## Admin & Moderation

`/admin/reels` is real for status changes, sponsored toggle, delete, and audit logging. Missing: request-changes, moderation notes, unpublish/archive states (`reel_status` has only `pending|approved|rejected|featured` — **no draft, no archived**), scheduling, report queue triage, uploader identity resolution, moderation history per reel. `reel_reports` exists and counts, but there is no report UI on the public feed (the Flag button is inert) and no admin reports queue wired to `reel_reports`.

## Video Upload / Storage

Bucket `reels`, private. Path `{{user_id}}/{{timestamp}}-video.ext` — ownership enforced by `storage.foldername(name)[1] = auth.uid()`. **Critical defect:** the app stores a **1-year signed URL** (`SIGNED_URL_TTL`) directly in `reels.video_url`/`thumbnail_url`. Consequences: (a) every asset is effectively public to anyone with the link, defeating the private bucket; (b) all media **hard-breaks after 365 days**; (c) URL rotation is impossible without a data migration. There is no MIME allow-list at the bucket level and no server-side size/duration enforcement — client checks only.

## Video Processing / Playback

**No processing pipeline exists at all.** No transcoding, no HLS/DASH, no bitrate ladders, no resolution variants, no compression, no server thumbnail/poster extraction, no duration extraction (`duration_seconds` is NULL on the only real row), no orientation detection, no failed-processing state. Raw uploads are served directly from Storage.

Playback (`src/components/reels/ReelCard.tsx`): native `<video>` with `loop`, `playsInline`, `muted` feed-level toggle, play/pause on active index; YouTube path uses an `<iframe>` re-keyed on `${{id}}-${{active}}-${{muted}}` (full remount on every scroll — costly). No `preload="none"`, so the browser may fetch multiple full MP4s in a snap-scroll list; no adaptive quality; no error/fallback UI; no loading state. Tap-to-pause is explicitly unimplemented for YouTube (`// TODO` at line 43). The 9:16 shell and snap-scroll are genuinely correct; the delivery layer behind it is not production-grade.

## Backend / Data Model

Present: `id, user_id, video_url, thumbnail_url, title, caption, category (enum), hashtags[], location (free text), business_id, deal_id, event_id, is_sponsored, status, likes/comments/saves/views/reports counts, duration_seconds, source_type, original_url, embed_url, youtube_id, created_at, updated_at`.

Missing: **slug**, storage path columns (only signed URLs), city/state (single free-text `location`, no FK to markets), published_at, scheduled_at, aspect_ratio, moderation_notes / rejection_reason, reviewed_by / reviewed_at, featured_start / featured_end, publisher/business attribution distinct from `user_id`, archived_at, processing_status. `business_id`/`deal_id`/`event_id` are **not foreign keys** — no referential integrity.

## Security / RLS

Sound: anon reads only approved/featured; authors read own; ownership-scoped insert/update/delete; admin-only via `has_role`; storage folder-scoped; SECURITY DEFINER functions pinned to `search_path = public`.

Findings:
- **P0 — self-sponsorship / self-linking.** `users create own reels` and `authors update own pending reels` check only `user_id` and `status`. A creator can set `is_sponsored = true`, `business_id`, `deal_id`, `event_id` to arbitrary values. Commercial and attribution fields are client-writable.
- **P0 — `/reels?tab=admin` is publicly reachable** and renders an approval console. It writes nothing (harmless data-wise) but leaks fixture "pending" content and presents an unauthenticated moderation UI.
- **P1 — no lifecycle enforcement.** All lifecycle transitions are direct table `UPDATE`s from the client (`ModuleManager.setStatus`). There is no submit/approve/reject RPC and no state-machine trigger; RLS alone allows an admin (or any future policy widening) to move any row to any status. Every other DesiHerald module (deals, jobs, videos, events) uses staff RPCs — Reels is the outlier.
- **P1 — long-lived signed URLs** (see Storage).
- P2 — `GRANT SELECT ON public.reel_comments TO anon` with no rate limiting or spam controls.

## Discovery / Search

Reels appears as a search scope (`src/lib/search/grammar.ts:75`) and is ranked in `src/lib/search/aggregate.ts`, but **entirely over fixtures**. No `primeReelsCache()` equivalent to jobs/news/videos, no server-side search, no FTS, no RPC. Suggestion hrefs point at `/reels?id=<id>`, which no route handles — results are unclickable in practice.

## Engagement

| Feature | Classification |
|---|---|
| Views | PARTIAL — `increment_reel_view` RPC exists, **never called** anywhere in `src/` |
| Likes | PARTIAL — table + trigger real; UI is `useState` only (UI-ONLY) |
| Saves | PARTIAL — table real; UI-ONLY |
| Comments | PARTIAL — table real; no UI at all (ABSENT client-side) |
| Shares | UI-ONLY (button, no handler, no counter column) |
| Reports | PARTIAL — table real; Flag button inert |
| Follows / creator following | ABSENT |

Every count shown in the feed comes from `reelsMockData.ts`.

## Analytics

**None.** No reel impression, video-start, 3-second, quartile, completion, replay, CTA-click, share, save or profile-click events. No entry in `src/lib/analytics/*` mentions reels. `views_count` is never incremented. DesiHerald currently **cannot answer** any of: how many saw a Reel, how many watched, watch duration, best Reels, best creators, best categories, best locations.

## SEO / Sharing

**None.** No detail URL to share, no canonical, no per-Reel title/description, no Open Graph, no `og:video`, no VideoObject structured data, no sitemap inclusion (`scripts/generate-sitemap.ts` and `public/sitemap.xml` contain no reel entries), no `src/lib/seo/*` reel module. Sharing a Reel is impossible today.

## Commercial / Featured Reels

`is_sponsored` boolean + `status = 'featured'` exist and are admin-togglable with audit logs — server-authoritative in the admin path, but **creator-writable at insert (P0)**. No featured window (start/end), no inventory, no pricing, no checkout, no owner promotion request flow, no impression/click tracking. No connection to the Stripe billing used by Directory/Deals/Jobs.

## Cross-Module Architecture

Reels is **schema-independent** from DesiHeraldTV: `public.reels` and `public.videos` are separate tables with separate lifecycles (DTV1 explicitly dropped `is_short` from `videos` in favour of `reels`). That boundary is correct and should be preserved:

- **Reels** — short-form 9:16 vertical, feed-first discovery, creator/community supply.
- **DesiHeraldTV (`videos`)** — long-form, channel/program-oriented, provider-synced (`video-provider-sync`), page-first discovery.
- **News** — editorial articles that may embed either.

Recommended canonical ownership (not implemented): Reels owns vertical short-form and its own moderation; TV owns horizontal/provider content; News links out to both by ID. Reels' `business_id`/`deal_id`/`event_id` should become real FKs and remain the only cross-module coupling. Reels currently duplicates TV's ingestion (YouTube parsing) and moderation console patterns — TV's RPC-based lifecycle should be the template Reels adopts, not a second bespoke path.

## Current Real Content Supply

| Metric | Value |
|---|---|
| Total Reels | **1** |
| Published (approved/featured) | **1** |
| Pending | 0 |
| Rejected | 0 |
| Active creators | **1** |
| Businesses with Reels | **0** |
| Editorial Reels | 0 |
| Categories represented | 1 of 5 (Food) |
| Cities represented | 1 (`lombard, il`, free text) |
| Published last 7 days | **0** |
| Published last 30 days | **0** |
| Likes / comments / saves / reports | 0 / 0 / 0 / 0 |
| Storage objects in `reels` bucket | 2 |

**There is not enough real supply for pilot activation.** A vertical feed needs roughly 40–60 published Reels across ≥3 categories and ≥3 metros before it is worth showing.

---

## P0 Blockers

1. Public feed, explore, homepage strip and search are fixture-backed — visitors see content that does not exist (`src/data/reelsMockData.ts`).
2. `/reels?tab=admin` renders an unauthenticated moderation console.
3. Creators can set `is_sponsored`, `business_id`, `deal_id`, `event_id` freely — commercial/attribution fields are client-writable.
4. 1-year signed URLs persisted in the database: private bucket is effectively public, and all media expires in 365 days.
5. No lifecycle enforcement at the database level; status is a direct client `UPDATE`.

## P1 Blockers

1. No Reel detail route or canonical URL — nothing is shareable or linkable.
2. No video processing: no transcoding, no poster extraction, no duration, no compression; raw files served directly.
3. Engagement is UI-only — likes/saves/comments/reports/shares never persist; `increment_reel_view` is never called.
4. No creator workspace — `/dashboard/reels` is mock; no edit, resubmit, delete or rejection feedback.
5. Data model gaps: no slug, storage paths, city/state, published_at, moderation notes, rejection reason, featured window, FKs.
6. No `draft` or `archived` status in the `reel_status` enum.
7. No preload/quality strategy — multiple full videos may download at once on a snap-scroll feed.

## P2 Activation Gaps

1. Zero analytics — no way to measure the feed or rank content.
2. No SEO/sharing surface, no sitemap, no VideoObject schema.
3. Search is fixture-based with broken `/reels?id=` links.
4. Effectively zero real supply (1 Reel, 1 creator, 0 businesses).
5. No business/organizer/merchant publishing path.
6. No notifications of any kind on submission, approval or rejection.
7. No content policy, uploader attestation, guidelines or takedown workflow.

## Technical Debt

- Two parallel Reels admin surfaces (`/reels?tab=admin` mock, `/admin/reels` real).
- `Reels.tsx` is a 768-line four-mode monolith mixing feed, explore, upload and admin.
- YouTube iframe remounts on every scroll and mute toggle.
- `location` is free text with no normalization against `src/lib/markets.ts` / `usStates.ts`.
- Reels bypasses the RPC-lifecycle convention used by every other module.
- `reelsMockData.ts` is imported by 6+ production files, making removal a cross-cutting change.

---

## Recommended R1–R10 Roadmap

**R1 — Data, Ownership & Security Foundation**
Objective: make the schema and authorization production-safe. Deps: none. Deliverables: extend `reel_status` (`draft`, `archived`); add `slug`, `video_path`, `thumbnail_path`, `city`, `state`, `published_at`, `scheduled_at`, `duration_seconds` enforcement, `aspect_ratio`, `moderation_notes`, `rejection_reason`, `reviewed_by/at`, `featured_start/end`, `processing_status`; FKs on business/deal/event; strip creator write access to `is_sponsored` and status via column-level policy or trigger; remove the public `?tab=admin` surface. Canary: creator attempts self-sponsor + cross-owner update, both rejected. Exit gate: zero client-writable commercial fields.

**R2 — Real Creator Upload & Publishing Workflow**
Objective: replace signed-URL persistence with stored paths + short-lived signing; server-validated submit. Deps: R1. Deliverables: `reels_submit`, `reels_update_draft`, `reels_withdraw` RPCs; store paths not URLs; bucket MIME/size limits; upload progress + retry; draft save; migrate the 1 existing row. Canary: uploaded reel survives reload and remains playable with a freshly minted URL. Exit gate: no signed URL persisted in any column.

**R3 — Public Feed, Playback & Discovery**
Objective: delete fixtures from every public surface. Deps: R2. Deliverables: `reels_public_feed` RPC (cursor pagination, category/location/trending ordering); `/reels/:slug` detail route; `useReels` hook; `preload="none"` + windowed player mount; error/loading/empty states; homepage strip and `ReelsSection` on real data. Canary: `rg reelsMockData src/pages src/components` returns nothing outside a fixtures test. Exit gate: feed renders only database rows.

**R4 — Moderation & Editorial Operations**
Objective: real moderation. Deps: R1. Deliverables: `reels_approve/reject/request_changes/archive/feature` staff RPCs with audit logging; report queue over `reel_reports`; moderation history; content policy + uploader attestation at submit. Canary: non-staff RPC calls rejected; every transition audited. Exit gate: no direct client status writes remain.

**R5 — Analytics & Engagement**
Objective: measurable feed. Deps: R3. Deliverables: wire likes/saves/comments/reports to real tables; `reel_events` telemetry (impression, start, 3s, quartiles, complete, CTA, share) with batched ingestion; creator and admin dashboards. Canary: a scripted watch session produces the expected event rows. Exit gate: watch-through rate queryable per reel, creator, category and city.

**R6 — Business / Publisher Integrations**
Objective: let Directory owners, organizers, merchants and editorial publish as an entity. Deps: R2, R4. Deliverables: publisher attribution model, entity-scoped submission from owner portals, `/dashboard/reels` on real data. Exit gate: a business owner publishes and manages a reel end to end.

**R7 — Featured / Sponsored Reels**
Objective: commercial inventory. Deps: R5, R6. Deliverables: featured windows, inventory caps, Stripe checkout reusing directory/deals billing, admin approval, impression/click attribution. Exit gate: a paid placement runs and expires automatically.

**R8 — Supply Activation**
Objective: reach feed-viable density. Deps: R3. Deliverables: creator recruitment, editorial seeding, per-category and per-metro targets, supply health board mirroring the Jobs/Deals consoles. Exit gate: ≥50 published Reels, ≥10 creators, ≥3 categories, ≥3 metros, ≥10 published in the trailing 7 days.

**R9 — Pilot Readiness**
Objective: SEO, sharing and notifications. Deps: R3–R8. Deliverables: canonical detail pages, OG/`og:video`, VideoObject schema, sitemap inclusion, submission/approval/rejection notifications via the existing transactional email pipeline, performance budget on mobile. Exit gate: a shared link renders a correct preview on WhatsApp and Facebook.

**R10 — Production Launch Gate**
Objective: certify. Deps: all. Deliverables: full security scan, RLS canary matrix (anon/creator/staff), load check on the feed RPC, moderation SLA, abuse runbook, rollback plan. Exit gate: launch score ≥ 80/100 with zero P0/P1.

---

## Launch Score

| Area | Score |
|---|---|
| Public product | 4/15 |
| Video/media architecture | 4/15 |
| Backend/data integrity | 8/15 |
| Creator workflow | 4/10 |
| Admin/moderation | 5/10 |
| Security/RLS | 5/10 |
| Discovery/search | 1/5 |
| Analytics | 0/5 |
| SEO/sharing | 0/5 |
| Commercial readiness | 1/5 |
| Supply activation | 0/5 |
| **Total** | **31/100** |

## Recommended Next Step

Run **R1 — Data, Ownership & Security Foundation** immediately: it closes all five P0 findings (public admin tab, self-sponsorship, signed-URL persistence design, lifecycle enforcement, fixture exposure planning) without requiring any of the larger media work, and everything downstream depends on it.

*UNVERIFIED:* real-device tablet/mobile playback behaviour and actual bandwidth consumption were not measured (no live reels exist to profile).
