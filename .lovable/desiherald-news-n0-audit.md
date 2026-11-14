# DesiHerald News — N0 Architecture, Product & Activation Audit

Date: 2026-08-12 (UTC). Read-only audit. No product changes were made.

- **Current maturity: PROTOTYPE** (public product) / thin BACKEND FOUNDATION (admin + one table)
- **Readiness score: 21 / 100**
- **Recommended status: NO-GO for real News publishing**

---

## 1. Architecture discovered

### Routes (src/App.tsx)

| Route | Component | Data source | Status |
|---|---|---|---|
| `/news` | `src/pages/News.tsx` (515 ln) | `src/data/newsArticles.ts` static array + hardcoded arrays | **STATIC** |
| `/news/submit` | `SubmitStory.tsx` | none — `toast.success()` only | **MOCK** (non-persistent) |
| `/news/:category` | `NewsCategory.tsx` (613 ln) | hardcoded `CATEGORIES` + `buildFeed()` generating synthetic articles from seed objects | **MOCK** |
| `/news/:category/:slug` | `NewsArticle.tsx` (736 ln) | `getArticleBySlug()` from static file | **STATIC** |
| `/news/location/:state` | `LocationRedirect` | redirect only | LIVE (trivial) |
| `/admin/news` | `admin/AdminNews.tsx` (631 ln) | `news_articles` table (direct PostgREST CRUD) | **PARTIAL (LIVE but empty + unsafe)** |
| `/admin/content` → News tab | `AdminContent.tsx` | `news_articles` generic EntityManager | PARTIAL (duplicate editor) |
| `/admin/authors` | `AdminAuthors.tsx` | aggregates `news_articles.author` text | LIVE but empty (0 rows) |
| `/dashboard/news` | `DashboardNews.tsx` | `src/data/dashboardPhase3Mock.ts` | **MOCK** |
| Homepage `NewsSection` | `components/home/Sections.tsx` | hardcoded titles/authors/dates, links hand-written | **STATIC** |

No topic/tag pages, no author archive pages, no News-specific search page, no pagination surface.

### Backend
- **Tables:** exactly one — `public.news_articles` (28 columns). No `news_categories`, `news_tags`, `news_authors`, `news_revisions`, `news_views`, `article_media`, `breaking_news`, or `newsletter_subscribers` tables exist.
- **Shared tables loosely relevant:** `categories` (10 rows, generic/site-wide), `tags` (0 rows), `media_assets` (0 rows), `search_index` (0 news rows), `search_events` (169 rows with `section='news'`, from global search).
- **Views:** none for News (contrast: `deals_public_v`, marketplace/jobs views exist).
- **RPCs / functions:** **zero** functions reference `news_articles`. (Directory/Deals/Jobs/Events each have 10–40 RPCs.)
- **Edge Functions:** none News-related.
- **Cron:** 5 jobs exist (marketplace ×2, jobs ×2, deals ×1). **No News job** — `scheduled_at` is never acted on.
- **Storage buckets:** `reels, resumes, media, business-media, claim-evidence, marketplace-media` — all private; **no news/article bucket**. `cover_image` is a free-text URL column (hotlink-by-default).
- **Triggers:** only `trg_news_updated` (updated_at).
- **Indexes:** pkey, unique slug, business_id, tags GIN, editorial_state, scheduled_at, category. No full-text index, no `published_at` index.

### `news_articles` shape
`id, business_id, title, slug, excerpt, body(text), cover_image, author(text), tags[], published_at, status(content_status), created_at, updated_at, category(text), subcategory(text), seo_title, seo_description, canonical_url, source, source_url, wordpress_imported, is_sponsored, is_featured, is_breaking, scheduled_at, related_event_id, related_deal_id, editorial_state(news_editorial_state)`

Enums exist: `news_editorial_state = draft|in_review|approved|scheduled|published`; `content_status = draft|published|archived`.

**Missing columns for a real newsroom:** author user id, created_by/updated_by/published_by, deck/subheadline, hero caption/credit, city/state/region, reading time, view counts, correction/notes fields, `deleted_at`.

---

## 2. What is genuinely working

1. `news_articles` exists with a sensible column set, unique slug, RLS enabled, sane indexes, updated_at trigger.
2. Public read RLS is safe: `status = 'published'` only — **drafts are not publicly exposed** (verified: anon REST `GET /news_articles` returns `[]`).
3. `/admin/news` is a real CRUD console with state tabs, search filter, markdown editor + preview, SEO fields, flags, and cross-module link fields. It reads/writes the real table.
4. `/admin/authors` genuinely aggregates from `news_articles`.
5. Article page ships `NewsArticle` JSON-LD with headline/dates/author/publisher/section/keywords, share links, breadcrumbs, related-module rails (those rails query real Directory/Marketplace/Events data via Supabase).
6. Typecheck passes (`tsgo --noEmit`, 0 errors) and the test suite passes (30 passed, 3 skipped, 6 files).

---

## 3. What is mock / static / incomplete (explicit)

- **Every public News page is static.** All reader-facing articles come from `src/data/newsArticles.ts` (6 hand-written articles) — none from the database. Zero DB→UI path exists for News.
- `NewsCategory.tsx` **fabricates articles at render time** (`BODY_TEMPLATE`, `seedToArticle`, `buildFeed`) with invented authors, cities, dates and bodies for 11 categories.
- Homepage "Stories from the community" cards: hardcoded titles/authors/"2 days ago" — several link to slugs under the wrong category path.
- "Trending" ticker on `/news`: a hardcoded string array. "Most Read"/"Trending" sidebar widgets on the article page: array slices, **no view data exists**. These labels are currently misleading.
- Breaking news: `is_breaking` boolean exists in DB but **nothing on the public site reads it**; no expiry, no ordering, no display.
- Featured / lead story: `is_featured` exists in DB, unused publicly; public leads are static array positions.
- Newsletter forms (3 of them): `onSubmit → toast.success("Subscribed!")`. **No subscriber table, no persistence.**
- `/news/submit`: validates with zod then `toast.success(...)` and navigates away. **Submission is discarded.** Admin "Submit a Story" button links to this dead form.
- `/dashboard/news` submissions/saved/reading-history: entirely `dashboardPhase3Mock`, including fake view/reaction/comment counts and reading-progress bars.
- Site search: `src/lib/search/aggregate.ts` and `suggest.ts` import the **static** `articles` file — News search is client-side over 6 fixtures, not a DB search.
- No comments, reactions, saves, or bookmarks for News anywhere (absent).

---

## 4. Database baseline (actual counts)

| Metric | Count |
|---|---|
| Total articles (`news_articles`) | **0** |
| Drafts / in_review / approved / scheduled / published | 0 / 0 / 0 / 0 / 0 |
| Archived | 0 |
| Distinct authors | 0 |
| Distinct article categories | 0 |
| `categories` table rows (site-wide, not News-specific) | 10 |
| `tags` rows | 0 |
| `media_assets` rows | 0 |
| News rows in `search_index` | 0 |
| `search_events` with `section='news'` | 169 (query logs only, no article-level events) |
| Tracked article views | **no table exists** |

No seed, demo or canary News records exist. The only "content" is 6 fixtures compiled into the JS bundle.

---

## 5. Public product findings

Reader journey `Home → /news → category → article → related → next action` renders, but is fiction. Specific issues:
1. Category pages present machine-generated stories as real reporting — the most serious credibility risk in the module.
2. Taxonomy is fragmented across four independent lists: `NewsCategory.tsx` (leadership, politics, business, real-estate, entertainment, food-lifestyle, money, advisor, health, desi-games, learn-ai), `newsArticles.ts` (community, politics, world, immigration), `SubmitStory.tsx` (community, politics, world, immigration, business, culture, sports, opinion), and the DB `categories` table. Cross-links break: article `community/...` slugs are reachable under any `:category` segment (no validation → duplicate URLs for the same article).
3. Article breadcrumb links to `/news#category`, not the category page.
4. No pagination, no "load more", no archive by date, no author page, no tag page.
5. Mobile layout is reasonable (sticky share bar, responsive grid); mobile share bar overlaps the bottom nav zone but is offset correctly.
6. Publication/author identity is displayed but unverifiable (plain text, invented names).

---

## 6. Editorial workflow findings

- Lifecycle enum is complete (`draft → in_review → approved → scheduled → published`) but is enforced **entirely client-side**: `AdminNews.transition()` does a plain `UPDATE` of `editorial_state` + `status`. Any authenticated admin can jump any state to any state, backdate `published_at` (client `new Date()`), or write `published` directly.
- **`scheduled` does nothing.** No cron, no RPC, no server job reads `scheduled_at`. A scheduled article stays `status='draft'` forever.
- **No revisions, no audit trail.** News writes bypass `admin_audit_log` entirely (other modules log through RPCs). The system cannot answer who created/edited/approved/published/unpublished a story, or what changed.
- No corrections model, no archive action (only hard `DELETE` behind a browser `confirm()` — irreversible, unlogged).
- Two competing editors exist (`/admin/news` and `/admin/content` News tab) with different field coverage.
- Contributor pipeline is broken end-to-end: the public submission form persists nothing, so there is no inbox for editors.

---

## 7. Security findings

1. **RLS write policy is `has_role(auth.uid(),'admin')` only.** The DB enum has `editor`, `contributor`, `moderator`, `content_manager`, `super_admin`, but *only* `admin` can write News. A `super_admin`-only user is blocked; the `editor`/`contributor` permissions shown in `src/lib/admin/permissions.ts` are **client-side fiction with no server counterpart**. Either direction is wrong: UI promises access the DB denies, and the DB grants full destructive power to a single flat role.
2. Read policy is correct (`status='published'`), so drafts/scheduled content is not leaked. Verified anonymously.
3. No ownership model: `author` is text; no `created_by`. Any admin can edit or delete any story with no attribution.
4. Rich text: `AdminNews.renderMarkdown()` escapes `&<>` before converting, so the admin preview is not trivially XSS-able, but it emits raw `<img src>` / `<a href>` from markdown — `javascript:` hrefs are not filtered. The public article renderer uses typed blocks (no HTML), so today's public risk is low, but **the DB `body` is free text with no sanitisation contract** for whenever it is rendered publicly.
5. `cover_image` is an arbitrary URL — external hotlinking with no allowlist, no size/type validation, no alt text field.
6. No storage bucket or upload policy for article media at all.
7. Table grants: legacy blanket privileges to `anon`/`authenticated` (INSERT/UPDATE/DELETE) exist; RLS is the only thing holding writes back. Should be tightened to match policy intent.

---

## 8. SEO findings

Present: clean slug URLs, unique slug constraint, per-article `document.title` + meta description update, `NewsArticle` JSON-LD, `seo_title`/`seo_description`/`canonical_url` columns, robots.txt allows `/news`, Twitterbot/facebookexternalhit allowed.

Blockers:
1. **Client-side-rendered SPA with no prerender/SSR** — article HTML, title, and JSON-LD do not exist in the initial response. Crawlers and every social scraper (Facebook, LinkedIn, WhatsApp, X — none execute JS) see the generic `index.html` shell.
2. **No per-article OG/Twitter tags** — every share of every article shows the site-wide title, description and preview image from `index.html`.
3. **No `<link rel="canonical">` per article**; `index.html` hardcodes `canonical href="/"`. `canonical_url` column is never rendered.
4. **Sitemap contains only `/news`** — zero article, category, author or tag URLs. `scripts/generate-sitemap.ts` has no News article generation and no news-specific sitemap (`<news:news>`).
5. Duplicate-URL hazard: `/news/:category/:slug` does not validate `:category` against the article, so the same article resolves at unlimited URLs.
6. No BreadcrumbList / Organization / Person schema; publisher has no logo, no `dateline`, no `articleBody` in JSON-LD.
7. Category pages would be thin/duplicate content once generated content is removed.
8. No `noindex` handling for unpublished/deleted stories; deletes are hard, producing future 404s with no 410/redirect strategy.

**Google-News-relevant technical posture:** stable URLs ✔ (with the category-validation caveat), publication/updated dates ✔ (in JSON-LD only, JS-rendered), author identity ✖ (plain text, unverifiable), article body crawlable ✖ (JS-only), organization/publication identity ✖ (no publisher logo/about/editorial pages), news sitemap ✖, transparent editorial info ✖.

---

## 9. Analytics findings

- Real signals today: `search_events` rows with `section='news'` (169) — global search queries only, and they resolve against static fixtures.
- **No article impressions, views, unique readers, scroll depth, completion, shares, related-story clicks, outbound clicks, or author/category performance.** No table, no event enum, no `news_log_event` RPC (contrast: `deals_log_event`, `job_discovery_events`, `marketplace_events`, `directory_events`, `event_discovery_events` all exist).
- Metrics shown in the UI — "Most Read", "Trending", dashboard view/reaction/comment counts — are **displayed without instrumentation**. Mark misleading.

---

## 10. Cross-module boundary findings

- News → Directory/Events/Deals coupling exists as **columns** (`business_id`, `related_event_id`, `related_deal_id`) and admin picker fields — correct pattern, currently unused (0 rows).
- Article page's related Directory / Events / Marketplace / Video rails query real backend data, so the boundary is read-only and healthy.
- News does **not** duplicate Events listing or Reels/video functionality; video appears only as embeds/related rails. No conflicting ownership model found.
- News is the **only** major module with no RPC layer, no public view, no activation console, no analytics events, and no audit logging — it is architecturally disconnected from the platform patterns established by Directory, Marketplace, Events, Jobs and Deals.

---

## 11. Other areas

- **Notifications:** none for News (no email, push, breaking alerts, editor workflow notifications).
- **Comments/reactions/saves:** absent.
- **Newsletter/subscribers:** absent (forms are fake).
- **Monetization:** only `is_sponsored` boolean exists; no sponsor attribution, no sponsored-label rendering, no ads, no paywall/membership. Editorial vs sponsored content is currently **indistinguishable to readers**.
- **Credibility surfaces:** no About, editorial team, contact, corrections, or editorial-standards pages found.
- **Performance:** no risks today (0 rows), but `select("*").limit(500)` full-body admin fetch, client-side filtering, no pagination, no full-text index and no `published_at` index will fail at 1k+ articles. Public pages ship all article bodies inside the JS bundle.
- **Accessibility:** semantic `<article>`, `<nav aria-label="Breadcrumb">`, `<h1>` per article and lazy images are present; alt text is derived from titles, image credit/caption fields exist only in the static fixture type, and share icon buttons need explicit labels.
- **Canary testing:** not performed. The publishing lifecycle is not server-enforced and the public site does not read the database, so an end-to-end canary would have nothing to verify beyond raw table CRUD; no temporary records were created and nothing needs cleanup.
- **Build/regression:** typecheck clean; `vitest run` → 5 files passed, 1 skipped, 30 tests passed, 3 skipped. No News tests exist.

---

## 12. Readiness score

| Area | Score |
|---|---|
| Public News UX (as an interface) | 5 |
| Article architecture | 3 |
| Editorial workflow | 2 |
| Author management | 1 |
| Admin operations | 3 |
| Database architecture | 3 |
| Security / RLS | 3 |
| Search | 1 |
| Taxonomy | 1 |
| Media management | 1 |
| SEO | 2 |
| Analytics | 1 |
| Publishing reliability | 1 |
| Mobile UX | 6 |
| Performance | 4 |
| Editorial accountability | 0 |
| Monetization readiness | 1 |
| Operational readiness | 1 |

**Overall News Readiness Score: 21 / 100**

Scoring rationale: the module scores on interface quality, a reasonable single table, safe public-read RLS, and clean builds. It scores near zero on everything that makes a news system real — no DB→page path, no server-enforced lifecycle, no accountability, no author identity, no measurement, no crawlable output, and fabricated content presented as journalism.

---

## 13. P0 — Launch blocking

1. Public News reads static fixtures; the database is not connected to any reader-facing page.
2. `NewsCategory.tsx` generates synthetic articles with invented authors and dates and presents them as reporting.
3. Homepage News section and the `/news` trending ticker are hardcoded headlines with fake authors/timestamps.
4. Editorial lifecycle is client-enforced only; any admin can publish, backdate, or hard-delete with no server check.
5. Hard `DELETE` with no archive, no soft delete, no recovery, no audit record.
6. Zero editorial audit trail / revision history — cannot answer who published or changed a story.
7. `scheduled_at` is inert: scheduled publishing silently never happens.
8. Role model mismatch: only `admin` can write News server-side while the UI advertises editor/contributor access; `super_admin` is locked out.
9. No author identity model (plain text, no user link, no ownership).
10. `/news/submit` discards every submission while telling the user it was received.
11. Newsletter forms claim subscription with no persistence.
12. "Most Read" / "Trending" / dashboard engagement counts are fabricated.
13. No per-article OG/canonical tags and no SSR/prerender — articles are unshareable and effectively invisible to crawlers.
14. Sponsored content cannot be distinguished from editorial content.

## 14. P1 — Required before pilot

1. Single canonical News taxonomy (categories + slugs) replacing the four conflicting lists; validate `:category` against the article.
2. Server-side publish/unpublish/schedule/archive RPCs with role checks and server-set timestamps.
3. Article media pipeline: storage bucket, upload policy, alt text, caption, credit, size/type limits; stop hotlinking.
4. News sitemap generation (articles + categories) with lastmod, and per-page canonical tags.
5. Database-backed News search (Postgres FTS or `search_index` sync) with zero-result logging.
6. Article view/impression instrumentation + a defensible trending window, or removal of the trending/most-read labels.
7. Consolidate the two admin editors into one operational console (queues: draft / review / scheduled / published / archived, filters, bulk actions).
8. Geographic attribution columns (city/state/region/country) so Chicago/Illinois/National/South Asia coverage does not require duplicate articles.
9. Persist story submissions to a real inbox with moderation.
10. Editorial credibility pages (About, team, contact, corrections, standards) as publisher identity for structured data.
11. Sponsored-content labelling in the reader UI.

## 15. P2 — Important after pilot

1. Author profile pages and archives; contributor bios and photos.
2. Tag/topic pages.
3. Newsletter + breaking-news alerts with real subscriber records.
4. Comments/reactions/saves with moderation.
5. Pagination/infinite scroll and image responsive variants.
6. Author/category performance dashboards.
7. Monetization (sponsorship slots, promoted stories, membership).
8. Accessibility polish (share button labels, image credit semantics).

---

## 16. Recommended N1–N10 roadmap

- **N1 — News Data & Security Foundation.** Extend `news_articles` (author_user_id, created_by/published_by, deck, hero caption/credit, geo, soft delete), add `news_revisions`, tighten grants, rewrite RLS around editor/contributor/admin roles, add publish/unpublish/schedule/archive RPCs with audit logging. *Exit:* every state change is server-enforced and logged; no client-side lifecycle writes remain.
- **N2 — Editorial Workflow.** One admin console with real queues, submission inbox, revisions view, corrections, scheduled-publish cron with duplicate-prevention. *Depends on N1. Exit:* draft→review→approve→schedule→publish→correct→archive works end-to-end with a canary.
- **N3 — Public Discovery & Article Experience.** Replace all static fixtures with DB-driven landing, category, and article pages; delete `newsArticles.ts` and the synthetic generators; wire breaking/featured flags. *Exit:* no News content ships in the bundle; zero-article state renders honestly.
- **N4 — Search, Taxonomy & Regional Architecture.** Canonical taxonomy tables, slug validation, Postgres FTS, geo-scoped feeds. *Exit:* real query results and city/state landing pages without article duplication.
- **N5 — SEO & Distribution.** Prerender/SSR for article routes, per-article OG/Twitter/canonical, BreadcrumbList + Organization + Person schema, news sitemap, 410/redirect policy. *Exit:* crawler and social scraper fetch full article HTML and correct previews.
- **N6 — Analytics & Audience Intelligence.** `news_events` + article metrics rollups, defensible trending, search analytics, author/category performance. *Exit:* every displayed metric traces to a stored event.
- **N7 — Editorial Operations & Contributor Management.** Author profiles, contributor onboarding/disabling, assignment and workload views. *Exit:* a multi-person desk can operate without a super-admin.
- **N8 — Engagement / Subscription.** Newsletter subscribers, breaking alerts, saves/comments with moderation.
- **N9 — Monetization.** Sponsored labelling, sponsorship inventory, promoted stories, advertiser attribution.
- **N10 — Pilot, Activation & Production Gate.** Canary lifecycle suite, load/index review, security re-scan, launch checklist.

---

## 17. Minimum viable News pilot

**Technology requirements (all currently missing except where noted):**
1. Public News landing, category and article pages served from `news_articles`.
2. Server-enforced lifecycle RPCs with server-set `published_at` and role checks; no client state writes.
3. Author identity linked to a user account; created_by/published_by recorded.
4. Audit log + revision history for create/edit/publish/unpublish/archive.
5. Soft delete/archive instead of hard delete.
6. Working scheduled publishing via cron, with duplicate-publication prevention.
7. Article image upload to a managed bucket with alt text and credit.
8. Per-article canonical + OG/Twitter tags and crawlable article HTML (prerender or SSR).
9. Article URLs in the sitemap.
10. Removal or honest implementation of trending/most-read/newsletter/submission surfaces.
11. One canonical category list with validated slugs.
12. Basic article-view instrumentation.

**Editorial / operational requirements:**
1. A named person accountable for publishing (holds the publish permission).
2. At least one separate writer role and one reviewer, so approval is not self-approval.
3. An agreed launch category set (recommend 4–6, not 11) and a realistic cadence.
4. A correction policy and an owner for corrections.
5. Image rights and source-attribution responsibility assigned before first publish.
6. A public About/contact/corrections page so the publication is identifiable.

---

## 18. Final recommendation

**Execute N1 — News Data & Security Foundation — next.**

News is the least mature module on the platform: one empty table, zero RPCs, zero audit coverage, zero cron, and a public experience that is entirely fabricated. Every other improvement (discovery, SEO, analytics, contributors) depends on a schema that records authorship and a lifecycle the server actually enforces. Building the reader experience first would just move fiction from a TypeScript file into a database. N1 must also correct the role mismatch so editors and contributors exist server-side before any real journalist is given an account.
