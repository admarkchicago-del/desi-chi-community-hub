# DesiHeraldTV — DTV0 Product & Activation Audit

Audit date: 2026-08-15 (UTC) · Scope: read-only. No schema, code, data, route, RLS or navigation changes were made.

---

## Executive Summary

**DesiHeraldTV DTV0 Audit**

- **Product State:** Visual prototype. A polished YouTube-style front end (`/videos`, `/videos/:id`) rendering **100% hardcoded fixture data**. The `videos` table exists but contains **0 rows**.
- **Activation Verdict:** **NO-GO**
- **Readiness Score:** **17/100** (Prototype)
- **Public Experience:** Browsing, category filters, hero, trending, shorts rail and a watch page all render — every item is a fixture (including the placeholder YouTube ID `dQw4w9WgXcQ`). Engagement (like/save/comment/history/subscribe) is ABSENT.
- **Publishing:** No real publishing path. `/videos/submit` is a 3-step form that validates with zod and then only fires a toast — **zero persistence**. The only write surface is a generic CRUD grid at `/admin/content` (Videos tab) with no lifecycle, no validation, no moderation.
- **Backend:** One legacy table `videos` (29 cols) + `video_reports` + `video_moderation_logs`. **No views, no RPCs, no triggers, no cron jobs, no Edge Function in use** (`youtube-sync` exists but is unconfigured and never invoked from the app).
- **Video Infrastructure:** External YouTube embeds only. **No storage bucket for TV**, no uploads, no transcoding, no HLS, no poster pipeline. (Reels has its own private `reels` bucket — TV does not.)
- **Admin Workflow:** PARTIAL/legacy. `/admin/reels` is labelled "Reels & Videos" in the sidebar but operates **only** on the `reels` table. No DesiHeraldTV console exists.
- **Creators:** ABSENT. No creator/channel/publisher model, profiles, invitations, ownership or analytics.
- **Shows/Episodes:** ABSENT. No show/series/season/episode concept anywhere — only a flat `video_category` enum.
- **Search:** DesiHeraldTV appears in global search **from the mock array**, not the database. No video search RPC, no URL-driven state, no canonical search route.
- **Analytics:** ABSENT. `view_count` exists as a column but is never incremented; no impression/play/quartile/completion/watch-time events. (Reels has `increment_reel_view`; TV has nothing.)
- **SEO:** NOT READY. No per-page `<title>`/meta on `/videos` or `/videos/:id`, no VideoObject JSON-LD, no breadcrumbs, no slug (routes are raw IDs), only the static `/videos` hub URL is in the sitemap.
- **Monetization:** Flag-only. `is_sponsored`, `sponsor_label`, `is_featured`, `sort_weight` columns exist with no scheduling, inventory, billing, campaign or measurement layer. The "Advertise" CTA on `/videos` is a dead button.
- **Current Real Content Supply:** **0 videos** (0 published, 0 draft, 0 archived, 0 featured). 0 creators, 0 shows, 0 episodes, 0 views, 0 watch events, 0 reports. Reels has 1 approved row.
- **Main P0 Blockers:** (1) Public portal fabricates activity from fixtures; (2) no persistence for any submission; (3) no server-enforced lifecycle — `videos` RLS allows a business owner to insert directly at `status='published'`; (4) product identity undefined and colliding with Reels; (5) zero content supply.
- **Recommended Next Phase:** **DTV1 — Product Definition, Canonical Model, Ownership & Server-Enforced Lifecycle**, executed together with a truthful-empty-state pass that removes fixture dependence from every public surface.

---

## 1. Product Boundary Inventory

### Routes (`src/App.tsx`)
| Route | Component | Data source | Status |
|---|---|---|---|
| `/videos` | `src/pages/Videos.tsx` | `useVideos()` → DB, falls back to `MOCK_VIDEOS` | Renders mocks (DB empty) |
| `/videos/:id` | `src/pages/WatchVideo.tsx` | `useVideo()` → DB, falls back to `findMockVideo` | Renders mocks |
| `/videos/submit` | `src/pages/SubmitVideo.tsx` | none | Toast only — no write |
| `/videos/location/:state` | `LocationRedirect section="/videos"` | n/a | Redirect shim only |
| `/dashboard/videos` | `DashboardVideos.tsx` | `mockVideos`, `mockWatchlist` from `dashboardPhase3Mock` | 100% mock |
| `/admin/content` (Videos tab) | `AdminContent.tsx` → `EntityManager` | direct `videos` table CRUD | Only real write path |
| `/admin/reels` | `AdminReels.tsx` | `reels` table only | Mislabelled "Reels & Videos" |
| `/reels`, `/dashboard/reels` | Reels product | `reels` table + `reelsMockData` | Separate product |

No category route, no show route, no creator/channel route, no TV search route, no location route (only a redirect).

### Navigation / placement
- Header: `{ label: "DesiHeraldTV", to: "/videos" }`; contextual CTA "Submit a Video" → `/videos/submit`.
- Mobile nav: **no TV entry** (Reels only, `Clapperboard → /reels`).
- Homepage: `VideoSection` in `src/components/home/Sections.tsx` — a **hardcoded 4-item array** with local image imports and fake view counts ("42K", "128K"); it does not query the database at all. Separate `ReelsSection` also on the homepage.
- Dashboard sidebar: "Videos / TV" → `/dashboard/videos`; Admin sidebar: "Reels & Videos" → `/admin/reels`.
- Footer: no TV link.
- Sitemap: only the static `/videos` entry in `scripts/generate-sitemap.ts` / `public/sitemap.xml`.

### Shared components / libs
`src/components/cards/VideoCard.tsx` (homepage card, string-typed props), an inlined second `VideoCard` inside `Videos.tsx` (duplicate), `src/hooks/useVideos.ts`, `src/lib/videoCategories.ts`, `src/lib/youtube.ts` (URL parser — **imported nowhere in the TV flow**), `src/data/videosMockData.ts`.

### Backend objects
- Tables: `public.videos`, `public.video_reports`, `public.video_moderation_logs`.
- Views: none. RPCs: none (`increment_reel_view`, `reels_bump_counter` are Reels-only). Triggers: none for TV. Cron: none referencing videos. Storage buckets: none for TV.
- Edge Function: `supabase/functions/youtube-sync/index.ts` — reads `YOUTUBE_API_KEY` / `YOUTUBE_CHANNEL_ID`, returns a `mode: "fallback"` payload when unset, upserts into `videos`. **Not scheduled, not called from the client, secrets not configured.**
- Analytics events: none for video in `src/lib/analytics/*`.

---

## 2. Current Product Definition

Based on code and database — not naming — DesiHeraldTV is today:

> **A visual prototype of a YouTube-aggregation portal.** The intended model (per `useVideos`, `youtube-sync`, `videosMockData`, the `TVChannelCard` "Subscribe on YouTube" panel) is *curated external YouTube embeds owned by DesiHerald*. Nothing else is implemented.

Conflicts/ambiguity found:
- The `videos` table treats `business_id` as the only ownership axis (business-owner RLS), implying a **business video** feature, while the UI presents an **editorial TV channel**. There is no `author_id`/`creator_id`/`owner_id`.
- `video_category` enum contains **`shorts`** and `videos.is_short`, directly overlapping the Reels product.
- `SubmitVideo.tsx` uses a **different, incompatible category list** (`food`, `culture`, `business`, `interviews`, `news`, `lifestyle`, `music`) than the `video_category` enum. Even if the form persisted, values would not map.
- Dashboard copy promises "Long-form shows, watchlist, sponsor requests" — none of which exist.

---

## 3. Public User Experience

### Discovery
| Capability | Status | Evidence |
|---|---|---|
| TV landing page | LIVE (shell) / MOCK (content) | `/videos` renders |
| Browse videos | MOCK | fixtures only, DB empty |
| Category browse | PARTIAL (client filter, no route) | `FilterPills`, `VideoSidebar` filter in memory |
| Shows / episodes / topics browse | ABSENT | no model |
| Location browse | ABSENT | `/videos/location/:state` only redirects |
| Latest / featured / trending | MOCK | `is_featured` fallback to `videos[0]`; "trending" = client sort by fake `view_count` |
| Search videos | PARTIAL/MOCK | in-memory `title/description/tags` substring filter; global search reads `MOCK_VIDEOS` |
| Pagination / load more | ABSENT | `.limit(200)` single fetch, no paging |

### Consumption
Watch page (`WatchVideo.tsx`) is LIVE as a shell: YouTube iframe with `rel=0&modestbranding=1`, aspect switch for `is_short` (9:16) vs standard (16:9), title, channel, views, date, location, category, sponsored/featured chips, description, tags, related videos (same-category client filter), Share via Web Share API with clipboard fallback, and contextual links to business/event/deal.
- Playback/fullscreen/mobile: delegated to the YouTube player — works, but only because the fixture IDs are real public videos.
- Author/publisher: MOCK (`channel_name` string, no entity). Duration: PARTIAL (column exists, fixtures supply it). Next video / autoplay / series: ABSENT.

### Engagement
views ABSENT (never incremented) · likes ABSENT · saves ABSENT ("Watch Later" button has no handler) · shares PARTIAL (works, untracked) · comments ABSENT · subscriptions ABSENT · watch history ABSENT · recommendations PARTIAL (naive same-category slice).

---

## 4. Content Source Audit

Data flow as implemented:

```
videos table (0 rows)
   └─ useVideos(): supabase.from("videos").select(...).eq("status","published")
        ├─ error OR data.length === 0  ──►  MOCK_VIDEOS  (usingMock: true)
        └─ rows ──► normalize() ──► Videos.tsx / WatchVideo.tsx
Homepage VideoSection ──► hardcoded array (never queries the DB)
Global search ──► MOCK_VIDEOS (never queries the DB)
```

Because the table is empty, **every public TV surface today serves fixtures**. `useVideo()` additionally falls back to `findMockVideo(id)`, so `/videos/dQw4w9WgXcQ` resolves to a fabricated record.

Can production content be created today? **Technically yes, only by an admin through `/admin/content` → Videos** (raw table CRUD: title, url, youtube_id, thumbnail, published_at, status, description). Category, tags, location, duration, featured, sponsor fields are **not exposed** in that form, so any record created there will be mis-categorized (`community_events` default) and lack duration/tags. `youtube-sync` could populate the table if secrets were configured and it were invoked — neither is true.

---

## 5. Video Media Architecture

| Aspect | Finding |
|---|---|
| Hosting | **External YouTube embeds only** (`embed_url`, `original_url`, `youtube_id`, `source` default `'youtube'`) |
| Direct uploads | None for TV. No bucket. (`reels` bucket is private and Reels-only) |
| Thumbnails | Derived string `https://i.ytimg.com/vi/{id}/hqdefault.jpg`; no upload, no poster pipeline, no `thumbnail_path` |
| Signed URLs | N/A for TV |
| Transcoding / HLS / adaptive | None |
| CDN / bandwidth | Borne entirely by YouTube |
| Deletion / orphan cleanup | N/A (no objects) |
| Vimeo / Cloudflare Stream / Mux / Bunny | Not present anywhere |

**Suitability:** YouTube embedding is a *legitimate and cheap* production architecture for Model C/D and is fine for pilot. What is **not** production-viable is self-hosting long-form video in Supabase Storage — no transcoding, no HLS, no per-viewer signed-URL renewal at scale, and egress cost scales linearly with watch time. If DesiHerald originals are required, a dedicated provider (Cloudflare Stream / Mux / Bunny) must be selected in DTV3; Supabase Storage should be limited to thumbnails/posters.

---

## 6. Admin Publishing Workflow

Only surface: `/admin/content` → Videos tab → `EntityManager` on table `videos`.

| Action | Behaviour | Classification |
|---|---|---|
| Create video | direct `insert` into `videos` | REAL WRITE (unvalidated) |
| Save draft | `status` select only | PARTIAL — no draft semantics |
| Upload thumbnail | not offered | ABSENT |
| Upload/attach video file | not offered | ABSENT |
| External video URL | `url` + `youtube_id` free-text, no parsing/validation (`src/lib/youtube.ts` unused) | PARTIAL |
| Category / topic / geography | not exposed in the form | ABSENT |
| Show / series / episode | no model | ABSENT |
| Preview | not offered | ABSENT |
| Submit for review | no workflow | ABSENT |
| Publish | set `status` field client-side | REAL WRITE, **client-controlled** |
| Schedule | `published_at` is free-form and not enforced by any job | MOCK (date is cosmetic; row is public as soon as `status='published'`) |
| Unpublish / archive | `status` select | REAL WRITE, unaudited |
| Feature / promote | `is_featured`, `sort_weight` not exposed in UI | ABSENT in UI, column-only |
| Edit after publish | direct update | REAL WRITE, no revisions |

`/videos/submit` (public creator form): validates with zod → `toast.success(...)` → `navigate("/videos")`. **No network call. Nothing is stored. The submitter's name, email, phone and video URL are discarded.** This is the single most misleading surface in the module.

`DashboardVideos.tsx`: entirely `mockVideos` / `mockWatchlist`; Edit/Analytics buttons have no handlers.

---

## 7. Lifecycle & Moderation

There is **no lifecycle**. `videos.status` is a `content_status` enum with default `'published'` and is written directly by clients.

- Who can create/publish: any admin, **and any business owner for their own `business_id`** — the `videos owner manage` policy is `FOR ALL` with the same `WITH CHECK`, so an owner can `INSERT ... status='published'` and appear on the public portal instantly with no review.
- Default `status = 'published'` means an accidental insert is immediately public.
- `published_at` defaults to `now()` and is fully client-writable — **not server-controlled**; a row can be back- or future-dated with no effect on visibility. No scheduling job exists.
- `video_moderation_logs` and `video_reports` tables exist but are **never written by the application** (0 rows, no UI path). No report button on the watch page.
- No submission state, no reviewer assignment, no rejection reason, no audit trail, no `admin_audit_log` integration (unlike News/Deals/Jobs, which use server-authoritative RPCs).

**Bypass identified (P0):** lifecycle is enforced neither by RPC nor by trigger; `status`, `published_at`, `is_featured`, `is_sponsored`, `sort_weight` and `view_count` are all directly writable by the owning business.

---

## 8. Roles & Permissions

| Actor | `videos` capability | Enforcement |
|---|---|---|
| Anonymous | SELECT rows where `status='published'` (all columns) | RLS `videos public read` (role `public`) |
| Authenticated (no role) | same read; no write | RLS |
| Business owner | **full ALL** on rows matching their `business_id` — insert, publish, feature, sponsor-flag, delete | RLS `videos owner manage` |
| Contributor / creator / editor | no distinct grant — concept does not exist for TV | n/a |
| Admin (`has_role(auth.uid(),'admin')`) | full ALL | RLS |
| Super admin | same as admin | n/a |

Frontend gating: `AdminContent.tsx` checks `isAdmin` client-side; `/admin/reels` uses `permissions.can("reels","view")`. Authorization is enforced at both layers for admin CRUD, but **all business-logic invariants (lifecycle, featuring, view counts) are unenforced** — there is no RPC/server layer for TV at all. Compared with News/Deals/Jobs (server-authoritative RPCs + audit), TV is the least-governed module in the platform.

No privilege escalation was actively exploited; the escalation risk above was established by reading the policy definitions.

---

## 9. Creator / Contributor Capability

**ABSENT.** No creator/publisher/channel entity, no `creator_id`, no channel page, no onboarding, no invitations (contrast: `news_contributor_invitations`, `job_employer_invitations`, `deals_business_invitations`, `event_organizer_invitations` all exist for other modules), no verification, no ownership beyond `business_id`, no creator analytics, no creator dashboard. `channel_name` is a free-text string with no referential meaning.

---

## 10. Show / Series / Episode Model

**ABSENT.** No `shows`, `series`, `seasons`, `episodes`, `playlists` tables or columns. No episode number, show artwork, show description, host or guest fields. The only grouping primitives are the flat `video_category` enum (8 values) and the free-text `tags[]` array — i.e. **programming is represented only through categories/tags**, which cannot express recurring programs, ordering, or season structure.

---

## 11. DesiHeraldTV vs Reels

| Dimension | DesiHeraldTV | Reels |
|---|---|---|
| Table | `videos` (0 rows) | `reels` (1 approved row) |
| Ownership | `business_id` only | `user_id` |
| Storage | none | private `reels` bucket, signed URLs (`SIGNED_URL_TTL`) |
| Source | YouTube embed only | uploaded file **or** YouTube (`source_type`, `youtube_id`, `embed_url`) |
| Player | `<iframe>` in `WatchVideo` | custom vertical feed in `Reels.tsx` |
| Admin | `/admin/content` generic CRUD | `/admin/reels` moderation console (mislabelled "Reels & Videos") |
| Engagement | none | `reel_likes`, `reel_saves`, `reel_comments`, `reel_reports`, counters, `increment_reel_view` RPC |
| Analytics | none | view counter RPC |
| Mock data | `videosMockData.ts` | `reelsMockData.ts` (still used by `Reels.tsx` and global search) |

**Overlaps to resolve:** `video_category` includes `shorts`; `videos.is_short` renders a 9:16 player on the watch page; `Videos.tsx` has a "Shorts (60 sec)" sidebar item and a Shorts rail; `ReelsBottomNav` labels Reels as "Shorts". Two separate short-form surfaces are implied. Duplicated `VideoCard` components exist in `components/cards/` and inline in `Videos.tsx`.

**Recommended boundary (consistent with the code, not forced):** Reels owns **all** short-form vertical/user-uploaded video and keeps its own engagement stack. DesiHeraldTV owns **editorial long-form**: interviews, programs, community coverage, video news. Remove `shorts`/`is_short` from the TV model in DTV1 and let TV *link out* to Reels rather than mirror it. Reels' existing storage + engagement layer is the natural place to reuse if TV ever needs uploads.

---

## 12. DesiHeraldTV vs News

- A News article **cannot** contain a DesiHeraldTV video: `news_articles` has 55 columns with 16 FKs, **none referencing `videos`**; the article editor (`ArticleBodyEditor`, `MediaPicker`) attaches `media_assets`, not videos.
- A video **cannot** link to a News story: `videos` has `business_id`, `event_id`, `deal_id` — **no `news_article_id`**.
- Videos do **not** use the news table; there is no duplication of records.
- Taxonomies are **disjoint**: News uses the `news_categories` table + `news_topics` + geo-scope mapping; TV uses a hard-coded `video_category` enum with no topic or geography model.
- Workflows are disjoint: News is fully server-authoritative (lifecycle RPCs, revisions, editorial notes, `news_publish_due` cron); TV has none of that.

**Appropriate boundary:** keep separate canonical records, add a two-way optional relation (`videos.news_article_id` and an article "embedded video" reference) in DTV4, and converge TV onto the existing `news_categories`/`news_topics`/location tables rather than growing a second taxonomy. News is the correct architectural template for TV's lifecycle.

---

## 13. Search & Discovery

- **Global search** (`src/lib/search/aggregate.ts`): includes a `videos` bucket ranked from `MOCK_VIDEOS` — results are fabricated and will silently vanish when fixtures are removed. Deals were already migrated off this aggregator to a DB-backed surface; TV was not.
- **TV-specific search:** the `/videos` page has a client-side substring filter over the loaded array. No search RPC, no `tsvector` index, no `search_index` rows for videos, no zero-result handling, no analytics.
- Filters available: category (client). Missing: topic, city, state, show, creator, duration, featured, trending, date.
- No URL-driven state (`?q=`, `?category=`) — filter state is component state only, so results are not shareable, bookmarkable or indexable.
- No canonical TV search route (contrast `/news/search`, `/deals/search`, `/jobs/search`).

---

## 14. Homepage & Cross-Module Distribution

| Surface | Wired to DB? | Reality |
|---|---|---|
| DesiHerald homepage `VideoSection` | **No** | Hardcoded 4-item array with imported local images and fake view counts |
| Homepage `ReelsSection` | separate | Reels product |
| News homepage / article pages | No | no video relation |
| TV hub `/videos` | Yes (falls back to mocks) | mocks in practice |
| Category / topic / location pages | Absent | no routes |
| Related content | Client-only | same-category slice on the watch page |
| Business profiles | No | `videos.business_id` exists but no business page renders videos |
| Events / Deals | One-way link out only | `event_id` / `deal_id` produce buttons on the watch page |
| Jobs / Marketplace / Reels | No | none |

Everything cross-module is **visually implied, not wired**.

---

## 15. Featured / Promoted Content

Columns only: `is_featured` (bool), `is_sponsored` (bool), `sponsor_label` (text), `sort_weight` (int, default 0). There is **no** start/end time, no placement inventory, no campaign record, no billing link, no measurement — and contrast with the platform's mature equivalents (`featured_campaigns`, `featured_markets`, `marketplace_placement_inventory`, `directory_offers`) which TV does not participate in.

Enforcement: purely a column read at query time (`order("is_featured")`); the UI additionally falls back to `videos[0]` when nothing is featured, so "Featured" is displayed even when no editorial decision was made. `sort_weight` is never used in any query. Business owners can set `is_featured` and `is_sponsored` on their own rows. The "Advertise" CTA on `/videos` has no destination.

---

## 16. Analytics

**ABSENT.** Nothing in `src/lib/analytics/*` references video. No impression, thumbnail impression, detail view, playback start, 25/50/75%, completion, watch time, share, save, CTA click, outbound click, related click, search impression/click/zero-result, or creator performance events. `videos.view_count` is a column that no code path increments — every displayed view number is fabricated by the fixtures. No owner or admin reporting surface exists (contrast `AdminNewsAnalytics`, `MerchantAnalytics`, `admin_directory_overview`). YouTube-side analytics are not ingested.

---

## 17. Business & Monetization Readiness

Present today: `is_sponsored`, `sponsor_label`, `is_featured`, `sort_weight`, and a non-functional "Advertise" button.

Absent: branded-content workflow, placement inventory/scheduling, pre/mid/post-roll (impossible with plain YouTube embeds without YouTube's own monetization), display ad slots, sponsor logo asset model, sponsored shows, creator packages, promotion requests, business video packages, campaign measurement, any link to `directory_billing_prices` / `packages` / Stripe checkout functions.

Foundation missing before monetization is meaningful: identity (creator/business ownership), analytics (delivery proof), inventory (what is being sold), and lifecycle (what can be promoted).

---

## 18. Live Streaming

**ABSENT.** No occurrence of live, stream, livestream, HLS, RTMP, "upcoming live", "is_live", replay or DVR in the TV code path or schema. No YouTube Live / Facebook Live / Vimeo Live integration. Events (`events` table) has no streaming fields either.

---

## 19. SEO

| Item | Status |
|---|---|
| Canonical URLs | ABSENT — no canonical tag on TV routes |
| Slug handling | ABSENT — `/videos/:id` accepts a UUID **or** a YouTube ID via `.or(id.eq/youtube_id.eq)`; two URLs resolve to one video (duplicate-content risk) |
| Page title / meta description | ABSENT — browser check confirmed both `/videos` and `/videos/:id` serve the global default title; `useDocumentMeta` is not used |
| OpenGraph / Twitter cards | ABSENT per-page (global defaults only) |
| VideoObject JSON-LD | ABSENT |
| BreadcrumbList | ABSENT |
| Sitemap | Only the static `/videos` hub; no per-video, category, show or creator URLs |
| robots.txt | No TV-specific rules |
| Category / show / creator / location pages | Do not exist |

Every TV surface beyond the hub is currently **thin and non-indexable**, and the hub itself would index fabricated content.

---

## 20. Mobile Experience

Verified at 1280px and by reading the responsive classes:
- Player ratio handled: `aspect-video`, or `aspect-[9/16] max-w-md mx-auto` when `is_short`. Fullscreen is delegated to YouTube (`allowFullScreen` present).
- `/videos` sidebar is `hidden lg:block` — on mobile the entire category navigation and the shorts/trending panels' entry points disappear; only the filter pills remain.
- Horizontal rails use `overflow-x-auto scrollbar-none` with fixed 260/300px cards — acceptable, but no snap on the TV page (the homepage rail does use `snap-x`).
- `MobileNav` has **no DesiHeraldTV entry**, so TV is unreachable from the mobile bottom bar; Reels is labelled "Shorts" in `ReelsBottomNav`, reinforcing the TV/Reels confusion.
- Watch page hierarchy on mobile: related videos sit below a long description; no sticky player.
- Non-blocking console noise observed app-wide: React "Function components cannot be given refs" warnings originating at `App` providers — not TV-specific.

No layout overflow or text-clipping defects observed on the TV routes.

---

## 21. Database Inventory

| Object | Purpose | Rows | Used by UI? | RLS | Status |
|---|---|---|---|---|---|
| `public.videos` | Canonical video record | **0** | Yes (`useVideos`, `/admin/content`) | Enabled — public read `status='published'`; ALL for admin; ALL for owning business | LEGACY / UNGOVERNED |
| `public.video_reports` | User reports | 0 | **No UI path** | Enabled — insert self, admin ALL | DORMANT |
| `public.video_moderation_logs` | Moderation audit | 0 | **No UI path** | Enabled — admin ALL | DORMANT |
| Views | — | — | — | — | NONE |
| RPCs | — | — | — | — | NONE (Reels has 2) |
| Triggers | — | — | — | — | NONE |
| Cron | — | — | — | — | NONE |
| Storage | — | — | — | — | NONE for TV |
| `supabase/functions/youtube-sync` | Channel ingest | n/a | Not invoked | verify_jwt per config | UNCONFIGURED |

**`videos` columns:** `id`, `business_id`, `title`(NN), `youtube_id`, `url`(NN), `thumbnail`, `description`, `published_at`(NN, `now()`), `status`(NN, default **`published`**), `created_at`, `updated_at`, `channel_name`, `channel_id`, `duration_seconds`, `category`(NN, default `community_events`), `tags[]`(NN), `location`, `is_sponsored`(NN), `is_featured`(NN), `is_short`(NN), `source`(NN, `'youtube'`), `original_url`, `embed_url`, `view_count`(NN, 0), `event_id`, `deal_id`, `sort_weight`(NN, 0), `sponsor_label`, `last_synced_at`.

**Schema gaps:** no `slug`, no `owner_id`/`author_id`/`creator_id`/`publisher_id`, no `submitted_by`, no `provider` enum (only free-text `source`), no `video_path`/`thumbnail_path`, no `show_id`/`season`/`episode_number`, no `topic`/`city_id`/`state_id` (only free-text `location`), no `news_article_id`, no featured window (`featured_from`/`featured_until`), no review fields (`reviewed_by`, `review_notes`, `rejected_reason`), no `search_vector`, no `updated_at` trigger, no unique constraint on `youtube_id`, `location` is unnormalized text.

---

## 22. Mock Data Audit

| File / surface | Mock content |
|---|---|
| `src/data/videosMockData.ts` | `MOCK_VIDEOS` — real public YouTube IDs used as fake DesiHerald content, incl. **`dQw4w9WgXcQ` (Rick Astley)**, `9bZkp7q19f0`, `OPf0YbXqDm0`, `kJQP7kiw5Fk`; fabricated titles, `view_count: 124000`, `channel_name: "DesiHerald TV"` |
| `src/components/home/Sections.tsx` → `VideoSection` | Hardcoded 4 videos, local imported images, invented channels ("Foodie Files", "Style Stories"), fake views "42K"/"128K"/"67K"/"29K", one flagged `sponsored` |
| `src/lib/search/aggregate.ts` | Global search video bucket ranked from `MOCK_VIDEOS` |
| `src/data/dashboardPhase3Mock.ts` → `DashboardVideos` | `mockVideos`, `mockWatchlist`, fake views and watch minutes |
| `src/pages/Videos.tsx` | Fabricated marketing copy: "28K+ Chicago Desi viewers"; hardcoded `youtube.com/@desiherald` subscribe link |
| `src/hooks/useVideos.ts` | Silent mock fallback on **error or empty** for both list and detail |
| `src/data/reelsMockData.ts` | Reels fixtures still consumed by `/reels` and global search (adjacent product) |

**Every public DesiHeraldTV surface depends on non-production data.** This is the module's defining defect.

---

## 23. Empty-State Test

Production tables already contain zero videos — so the current site **is** the empty-state test, and it fails: `/videos` renders a full portal (hero, trending top-5, three category rails, shorts rail) built entirely from fixtures, and the homepage TV rail shows four fabricated videos with fake view counts and no DB call at all.

The only truthful signal is a small amber notice on `/videos`: *"Showing sample videos. Connect the DesiHerald YouTube channel to populate live content."* It appears below the fold of the hero, is not present on `/videos/:id`, and is entirely absent from the homepage rail and global search. Honest empty states (`CategoryRow` returns `null` when empty, "No trending videos yet.") exist in the code but are unreachable while the mock fallback is active.

---

## 24. Actual Current Inventory

| Metric | Real (production DB) | Fixture/demo |
|---|---|---|
| Total videos | **0** | 4 in `MOCK_VIDEOS`, 4 hardcoded on the homepage, 3 in dashboard mock |
| Drafts / pending / published / archived | 0 / 0 / 0 / 0 | — |
| Featured | 0 | 1 |
| Categories | 8 enum values (no table, no counts) | — |
| Shows / episodes | 0 (no model) | 0 |
| Creators | 0 (no model) | fabricated channel strings |
| Video views | 0 | 124K/128K/67K/42K/29K fabricated |
| Watch events | 0 | — |
| Reports / moderation logs | 0 / 0 | — |
| Reels (adjacent) | 1 approved | large fixture set |

Nothing was created, modified or deleted during this audit.

---

## 25. Technical Health

| Check | Result |
|---|---|
| TypeScript (`tsgo --noEmit -p tsconfig.app.json`) | **PASS** — 0 errors |
| Automated tests (`vitest run`) | **PASS** — 6 files, 33/33 tests. No test covers video. |
| Production build (`bun run build`) | **PASS** in 20.5s. Warning: single 3.38 MB JS chunk (884 kB gzip) — app-wide, not TV-specific |
| Route check `/videos` | 200, renders; `h1` = *"Inside Chicago's Largest Diwali Mela: 50,000 Lights"* (fixture) |
| Route check `/videos/dQw4w9WgXcQ` | 200, 2 iframes, fixture record resolved via mock fallback |
| Console errors | Only app-wide React `forwardRef` warnings from provider components; no TV-specific runtime errors |

No corrective changes were required to run the audit.

---

## 26. Activation Readiness

| Capability | Score |
|---|---|
| Public discovery | NOT READY (mock-backed) |
| Video playback | PARTIAL (embed works; content fabricated) |
| Content publishing | NOT READY |
| Media upload / hosting | NOT READY (external-only, no upload path) |
| Admin moderation | NOT READY |
| Lifecycle / security | NOT READY (client-controlled publish) |
| Search | NOT READY |
| Categories / topics | PARTIAL (enum only, no routes) |
| Shows / episodes | NOT READY (no model) |
| Creator workflow | NOT READY |
| News integration | NOT READY |
| Reels integration | NOT READY (overlapping, undefined) |
| Homepage distribution | NOT READY (hardcoded) |
| Analytics | NOT READY |
| Featured / promoted | NOT READY (flags only) |
| SEO | NOT READY |
| Mobile | PARTIAL |
| Live streaming | NOT APPLICABLE (not in scope today) |
| Monetization | NOT READY |
| Operational tooling | NOT READY |

---

## 27. Product Maturity Score

**17 / 100 — Prototype.**

Credit given for: a working watch-page shell with correct aspect handling and share, a table with a sensible column skeleton, a public-read RLS policy, an ingest Edge Function scaffold, and clean typecheck/tests/build. Everything that determines whether a media product is real — persistence of submissions, server-enforced lifecycle, ownership, analytics, taxonomy routes, SEO, and actual content — is absent. UI completeness is explicitly not credited.

---

## 28. Launch Verdict

**NO-GO.**

DesiHeraldTV cannot be promoted, indexed, sold against, or opened to creators. Three independent reasons, any one of which is disqualifying:
1. **Truthfulness.** The public portal and homepage present fabricated videos, fabricated channels and fabricated view counts as DesiHerald content, including a well-known unrelated YouTube video. This is a brand and credibility risk today, before any launch.
2. **No publishing path.** The public "Submit a Video" form discards every submission after showing a success toast. If a real creator used it today, their content and contact details would be lost silently.
3. **No governance.** Publication is client-controlled; a business owner can insert a self-published, self-featured, self-"sponsored" video into the public portal with no review, and no audit record would exist.

---

## 29. Blockers

### P0 — Launch / Security Blockers
1. **Fixture-backed public surfaces.** `MOCK_VIDEOS` fallback in `useVideos`, hardcoded homepage `VideoSection`, and `MOCK_VIDEOS` in global search must be removed in favour of truthful empty states.
2. **Silent data loss on submission.** `/videos/submit` persists nothing; the form must either write to the database or be taken down.
3. **Client-controlled lifecycle.** `videos.status` default `'published'` + `FOR ALL` business-owner policy + client-writable `published_at`, `is_featured`, `is_sponsored`, `view_count`. Requires server-authoritative RPCs and a trigger guard, matching the News/Deals pattern.
4. **Product identity undefined.** TV vs Reels ownership of short-form (`shorts` enum value, `is_short`) must be decided before any schema work.
5. **Zero content supply.** No videos exist; nothing to launch.
6. **Category contract mismatch.** The public submit form's categories cannot map to `video_category`.

### P1 — Pilot Blockers
7. Real admin publishing console (lifecycle, category/tags/location, thumbnail, duration, YouTube URL parsing via the existing `src/lib/youtube.ts`, preview, schedule, feature).
8. Ownership model: `owner_id`/`creator_id`/`submitted_by` and a real publisher entity; `business_id`-only ownership is insufficient.
9. Slug + canonical URL, per-page title/meta/OG, VideoObject JSON-LD, sitemap inclusion.
10. DB-backed discovery: search RPC, category routes, pagination; remove TV from the mock aggregator and register it in `search_index`.
11. Server-side view counting and core playback analytics (start, quartiles, completion).
12. Moderation loop actually wired to `video_reports` / `video_moderation_logs` + `admin_audit_log`.
13. Mobile: add a TV entry point; resolve the "Shorts" naming collision with Reels.
14. `youtube-sync` secrets, scheduling, dedupe on `youtube_id`, and an admin trigger — if Model C/D is chosen.

### P2 — Growth Improvements
15. Shows/series/seasons/episodes model and show pages.
16. Creator profiles, channel pages, invitations, creator analytics.
17. Engagement: saves/watchlist, likes, watch history, better recommendations.
18. News ⟷ TV two-way embedding; converge on `news_categories`/`news_topics`/geo tables.
19. Featured/sponsored inventory with scheduling windows, campaign records and measurement.
20. Business profile, Events and Deals video rails.
21. Live-stream support (scheduled + replay).
22. Self-hosted originals via Cloudflare Stream / Mux / Bunny, if editorially required.

---

## 30. Recommended Development Phases

Merged and reordered against what exists — the generic 9-phase framework is **not** appropriate here because there is nothing to preserve.

- **DTV1 — Product Definition, Canonical Model & Server-Enforced Lifecycle.** Decide TV vs Reels boundary; extend `videos` with slug, ownership, provider, review fields, featured window; drop `shorts`/`is_short` from TV; RPC-only writes (`tv_save_draft`, `tv_submit`, `tv_approve`, `tv_reject`, `tv_publish`, `tv_schedule`, `tv_archive`, `tv_set_featured`); tighten RLS to read-only for clients; trigger-guard status/published_at; wire `admin_audit_log`; cron for scheduled release (mirror `news_publish_due`).
- **DTV2 — Truthful Public Surfaces.** Remove all fixture fallbacks (`useVideos`, homepage rail, global search); real empty states; DB-backed hub, category routes, watch page, related content, pagination.
- **DTV3 — Publishing Operations.** Real admin TV console (replacing the `/admin/content` grid): YouTube URL parsing via `src/lib/youtube.ts`, metadata, thumbnail selection through the existing `media_assets` library, preview, schedule, feature; make `/videos/submit` a genuine, rate-limited submission that lands in the review queue; moderation queue on `video_reports`.
- **DTV4 — Search, Taxonomy & SEO.** Search RPC + `tsvector`, `search_index` registration, category/topic/location routes, slugs, canonical, VideoObject + BreadcrumbList JSON-LD, sitemap.
- **DTV5 — Analytics & Engagement.** Server view counting, playback quartiles and watch time, saves/watchlist, share tracking, admin reporting.
- **DTV6 — Supply Activation.** Ingest pipeline (`youtube-sync` productionized), programming calendar, contributor/creator invitations reusing the platform's invitation pattern, activation dashboard.
- **DTV7 — Shows, Creators & Cross-Module Distribution.** Shows/episodes model, creator/channel pages, News ⟷ TV relations, homepage/business/event/deal rails.
- **DTV8 — Commercialization.** Sponsored/featured inventory with windows, sponsor assets, business video packages, campaign measurement.
- **DTV9 — Pilot Certification.** Publishing canary, mobile QA, analytics validation, security regression.

Live streaming and self-hosted media are deliberately excluded until DTV7+ demand justifies them.

---

## 31. Activation Model Recommendation

| Model | Complexity | Supply requirement | Moderation | Infra cost | Monetization | Launch speed |
|---|---|---|---|---|---|---|
| **A — Editorial Video Portal** (DesiHerald originals) | Low-Med | High (must produce every video) | Low | Low (YouTube embeds) | Med (sponsored segments) | Slow — production capacity is the constraint |
| **B — Creator / Community Platform** | High (creator identity, submissions, rights, payouts) | Med | High | Med-High if uploads | Med-High long term | Slowest |
| **C — Aggregated South Asian Video Hub** (curated external) | **Low** | **Low** — curation only | Low-Med (rights/embeddability) | **Lowest** | Low initially (display/featured only) | **Fastest** |
| **D — Hybrid Network** (originals + approved creators + curated) | Med-High | Med | Med-High | Med | Highest | Med |

**Recommendation: launch as Model C, architected for D.**

Rationale specific to DesiHerald: content supply is zero and there is no in-house video production capacity evidenced anywhere in the platform, so any model requiring originals stalls at launch. Curation is the only lever that can populate the portal in days rather than months, it costs nothing in bandwidth (YouTube hosts and serves), and the `youtube-sync` function plus the `videos` table already assume this shape. Critically, curation also produces the **audience proof** needed before asking regional creators (restaurants, cultural orgs, temples, event organizers, community correspondents) to submit — the same sequencing that worked for Directory and Deals supply activation.

Build DTV1's schema with `owner_id`, `provider` and a review lifecycle from day one so that adding approved creators (Model B behaviour) and DesiHerald originals is a workflow change in DTV6/DTV7, not a migration. Do **not** self-host video at launch. Curated items must be visibly attributed to their original channel — never re-badged as "DesiHerald TV", which is exactly the failure mode the current fixtures demonstrate.

---

## 32. Content Supply Activation Targets

Recommended minimum inventory **before DesiHeraldTV is linked from the homepage, mobile nav or promoted to users** (targets, not existing content — real supply is 0):

| Metric | Pilot minimum | Public promotion | Rationale |
|---|---|---|---|
| Total published videos | 25 | 60 | Below ~25 the category rails render nearly empty and the portal looks abandoned |
| Active categories | 4 of 6 | 6 | Each visible rail needs ≥6 items to scroll credibly |
| Videos per active category | 6 | 10 | Prevents the `CategoryRow` null-render gaps |
| Shows / series | 0 (not modelled) | 2 recurring programs | Only after DTV7 |
| DesiHerald originals | 3 | 8 | Establishes editorial voice against curated content |
| Community / creator videos | 0 | 10 | Gate behind DTV6 creator workflow |
| Curated external videos | 22 | 42 | The bulk of Model C launch inventory |
| Publishing frequency | 3 / week | 5 / week | Sustains a "Latest" rail and gives returning users a reason |
| Geographic coverage | Chicago metro only | +2 metros | Match the platform's existing market model |

Promote to users only once the mock fallbacks are gone and these thresholds are met with real records.

---

## 33. Audit Rules Compliance

- No schema, code, product, navigation, RLS, route or data change was made.
- No test content was created; no canary rows were inserted; nothing was deleted.
- Behaviour was traced end-to-end (component → hook → query → table) rather than inferred from names; the `/videos/submit` "success" toast was confirmed to have no network call, and the empty `videos` table was confirmed by direct count.
- Frontend authorization (`isAdmin` checks) is reported separately from database authorization (RLS policy text).
- Overlap with News and Reels was mapped before any new-table recommendation; DTV1 extends the existing `videos` table and reuses `news_categories`/`media_assets`/`admin_audit_log` rather than duplicating infrastructure.
