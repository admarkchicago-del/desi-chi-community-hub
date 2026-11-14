# Home H1 closeout — 2026-11-05

## Shipped in unpublished preview

Home now reads eight independent, location-keyed React Query adapters through existing public module contracts. Removed literal inventory, Trending, weekend promises, fabricated map pins/counts, ratings, audience and performance claims. Replaced fake map with a location-aware Directory browse action. Home-specific cards preserve stable record IDs and canonical detail paths, use real media or explicit neutral fallback, and omit unsupported Save/Call/Share. Business CTAs go to existing submission workflows.

Shared Header/Hero location picks update copy, public queries and module browse links. News uses registered city slugs; legacy city+state preferences now resolve through canonical cities. Jobs uses exact structured city/state before limit via an additive public read contract; TV stays explicitly “Across the community” (its current public page interface has no geography). Reels browse now consumes city/state parameters, including subsequent feed pages. Local Events excludes virtual fallback and requests the module-owned upcoming window.

Loading, success, successful empty, rejected request/Retry, and Marketplace launch-gated states are independent. No placeholder previous-location data; keys isolate late responses. Requests stale after 30 seconds; focus refetch is bounded, not real-time synchronization.

## Contract changes

- Exported Directory fetch helper using the same search_businesses arguments; existing Directory hook delegates to it.
- Added opt-in throwOnError to the Marketplace launch reader; other callers retain existing behavior.
- Unknown Jobs date no longer becomes the current date; formatter handles missing date without invalid output.
- Hardening adds `jobs_search_geo`, preserving approved/unexpired eligibility and excluding explicit `is_test` supply; city/state equality occurs before count, limit and offset. Legacy `jobs_search` remains untouched. Explicit EXECUTE grants cover anonymous/authenticated/service callers, with pinned search_path and no default PUBLIC grant. No inventory, policies, launch gates, payments, or production frontend publication changes. The additive database function applies immediately to the shared backend, independent of frontend publication.

## Observed public inventory

Read-only browser calls through the public APIs on November 5: Directory **12**, News **4**, approved public Reels **28**, TV **4**, upcoming Events **0**, Jobs **3**, current Deals **0**. Marketplace reports **internal_testing**, public_enabled=false; Home does not query its test inventory even for staff. Counts are evidence only, never hardcoded display claims.

All locations → Chicago → Los Angeles → All locations passed in the UI. Chicago: Directory/News/Reels/Jobs supplied local content (News 3, Jobs 2). Los Angeles: local rails empty, TV still national, Marketplace still gated. Network payloads confirmed geography sent before limits. Existing public News contract returns an “N8 canary story” nationally: no public exclusion flag is exposed by that contract; H1 did not hide it by guessing from title or mutate inventory. Public-contract test-supply cleanup remains an editorial/data governance follow-up.

## Validation and commands

- `bunx vitest run src/test/homeDiscovery.test.tsx src/test/jobsReadiness.test.ts src/components/directory/__tests__/directorySearch.e2e.test.tsx`: **31 passed**, 3 files. Home fixtures cover all eight adapters, upstream eligibility-window arguments, gate suppression and rejection, canonical IDs/URLs, unknown dates, successful-empty vs rejected request, Retry, and delayed old-city response isolation. No production-write tests.
- `bunx eslint src/lib/home/discovery.ts src/hooks/useHomeDiscovery.ts src/components/home/*.tsx src/pages/Index.tsx src/test/homeDiscovery.test.tsx`: passed.
- Broader changed-file lint including Header, Directory hook, Jobs API, Marketplace launch and Reels page: **26 pre-existing no-explicit-any errors**; no new-file errors. Kept scope focused rather than rewriting unrelated modules.
- Harness automatic TypeScript/build: latest `/tmp/observability/build-errors.log` entry **build OK**. Manual build/typecheck intentionally not run, per project harness instructions. Intermediate missing serializer import was corrected and subsequent builds passed.
- `python3 /tmp/browser/home-h1/verify_flows.py`: passed location round-trip, canonical sampled Directory/News/TV/Jobs/Reel details, independent Events HTTP 503 simulation and Retry recovery to genuine empty; no page errors.
- `python3 /tmp/browser/home-h1/navigation.py`: passed Header→Hero sync, shortcut grammar, Hero module submissions, aggregate navigation, local Reels browse. Aggregate ranking/filter implementation is not certified.
- `python3 /tmp/browser/home-h1/browse_inventory.py`: public inventory re-read; no horizontal page overflow at 1024, 1280, 1440 desktop or 360, 375, 390 mobile widths. Reels horizontal overflow is contained inside its rail. Screenshots reviewed (desktop, mobile, local News, rejected request, Reels rail). Final mobile hero leaves the following section visible at 375×812.

## Files

Added: `AGENTS.md`, `src/lib/home/discovery.ts`, `src/hooks/useHomeDiscovery.ts`, `src/components/home/HomeInventorySection.tsx`, `src/test/homeDiscovery.test.tsx`, this closeout.

Changed: `roadmap.md`, `src/components/home/{Sections,ReelsSection,Hero,HeroSearchBar}.tsx`, `src/pages/Index.tsx`, `src/pages/Reels.tsx`, `src/components/layout/{Header,Footer}.tsx`, `src/hooks/useDirectorySearch.ts`, `src/lib/marketplace/launch.ts`, `src/lib/jobs/api.ts`, `src/lib/jobsFormat.ts`.

Baseline reviewed: `c36b292259fda160de568d1a92244bd62c08a610`; it matched HEAD at task start. Subsequent automatic checkpoints preserved; inspected implementation checkpoint: `1f76a07dd244d418c15a900782caa769ce3954dd` (final checkpoint is managed by Lovable after edits, no manual Git commit).

Working editor/dev preview: http://localhost:8080 inside the sandbox, mirrored by the editor preview the reviewer reports at https://b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovableproject.com. **Not published to production**. Do not treat the id-preview URL below as H1 verification.

## H1 hardening validation — November 5, 21:00 UTC

Base: `d55c5764e59a281bdfd6aaa29e261d1445b8bd1d`. Implementation checkpoint: `d12aa468612497ef43b8ce1119bc0f2ffdfb1296`; final documentation checkpoint is managed automatically by Lovable (reported in chat).

- Jobs Home and View all now use `_city` + `_state` (or state only) and `discovery=1`. Jobs destination accepts these parameters, displays the selected place and preserves them when changing other filters. Explicit typing a new free-text location clears the old structured constraint. Home national Jobs also excludes `is_test` through this contract.
- Legacy Chicago/IL without citySlug resolves `chicago-il` from canonical cities, not a generated slug. One resolved identity supplies News search and View all. Unmatched cities produce a separate location state and a working picker, not a repeated request-error Retry; lookup transport failures remain retryable errors. Hero News submission uses this same resolver.
- Hero receives the selected recent term directly rather than prior React state. Aggregate ranking remains deferred.
- `bunx vitest run src/test/homeDiscovery.test.tsx src/test/homeHeroHandoff.test.tsx src/test/jobsGeoContract.test.ts src/test/jobsReadiness.test.ts src/components/directory/__tests__/directorySearch.e2e.test.tsx`: **39/39 passed**, five files. The SQL migration runs against isolated in-memory PostgreSQL fixtures: CA cannot match Chicago; Springfield IL/MA separate; city partial matches fail; draft, expired and test fixtures excluded before count/pagination. No project inventory writes.
- `bunx eslint src/lib/home/*.ts src/components/home/HomeInventorySection.tsx src/components/home/HeroSearchBar.tsx src/test/homeDiscovery.test.tsx src/test/homeHeroHandoff.test.tsx src/test/jobsGeoContract.test.ts`: passed. Jobs API/JobsSearch targeted lint has **21 existing no-explicit-any errors**, with no new any usage. Preview automatic TypeScript/build latest evidence: **build OK**, 20:58 UTC; manual build/typecheck prohibited by harness instructions.
- `python3 /tmp/browser/h1-hardening/check.py`: public signed-out RPC and real UI verified CA empty (no Chicago leakage), Chicago two Jobs, persisted Chicago News success with `/news/search?city=chicago-il&state=IL`, View all exact Jobs destination with visible “Chicago, IL”, and selected recent query `/search?q=Restaurant+Manager&state=IL&city=Chicago`. Desktop/mobile screenshots reviewed, mobile width 375 equals scrollWidth 375; no page errors.
- A diagnostic read_query could not execute the new function under its tool role (permission denied); browser anonymous Data API calls succeeded. No widening of grants was needed.

### Shareable/static preview limitation

Reviewer reports both `https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app` and `https://preview--desiheraldusa.lovable.app` still serve sample Home on their authenticated fresh loads, while editor preview is current. Our fresh unauthenticated browser visits to both URLs and the lovableproject.com editor URL redirect to Lovable login, so external content cannot be certified or the reported staleness disproved. No available tool refreshes/rebuilds shared preview without production publication; the publish tool was deliberately not invoked. Platform documentation supports **Share → Create shared preview link** for current in-progress review, separate from Publish; that requires editor UI action and was not created here. Existing static preview URLs remain unverified/stale as reported, not claimed to show H1. Working development preview is verified above.

Hardening files: `src/lib/home/newsLocation.ts`, `src/lib/home/discovery.ts`, `src/lib/jobs/api.ts`, `src/pages/JobsSearch.tsx`, `src/components/home/{HeroSearchBar,HomeInventorySection}.tsx`, `src/test/{homeDiscovery.test.tsx,homeHeroHandoff.test.tsx,jobsGeoContract.test.ts}`, `drizzle/migrations/0000_jobs_structured_public_search.sql` and generated migration metadata/types, `package.json`/`bun.lock` (isolated SQL test dependency), `AGENTS.md`, `roadmap.md`, this closeout. No independent subagents used.

## Deferred / limitations

## Final narrow correction — November 5, 21:06 UTC

- Applied a new versioned migration `0001_jobs_geo_employer_eligibility_v2.sql`; already-applied `0000` remains unchanged. Live function definition independently re-read: INNER JOIN employers, `j.is_test=false AND e.is_test=false`, approved/unexpired, and `b.id ASC` after existing ranking/date order. Missing employer is rejected, including null employer_id. Grants and exact locality are preserved; no inventory mutation.
- Existing `jobs_save_alert` accepts only keyword/category/city/frequency, so it cannot express exact city+state or state-only matching. Both JobsSearch alert buttons are disabled for structured geography and share an accessible short explanation; handler also guards against unsupported calls. Free-text alert payload remains unchanged. No alert schema expansion or broader alert creation.
- Home empty states now say businesses, news stories, videos, reels, listings, upcoming events, job openings and current deals as appropriate.
- `bunx vitest run src/test/jobsGeoContract.test.ts src/test/jobsStructuredAlerts.test.tsx src/test/homeDiscovery.test.tsx src/test/homeHeroHandoff.test.tsx src/test/jobsReadiness.test.ts`: **34 tests passed**, five files. SQL tests execute migrations 0000→0001 against isolated PostgreSQL fixtures, covering test employers, missing/null employers, CA-vs-Chicago, ambiguous cities, expiry/drafts and equal-date deterministic pagination over repeated requests. Alert UI tests cover both structured actions (city/state and state-only) and successful legacy free-text payload.
- `bunx eslint src/test/jobsGeoContract.test.ts src/test/jobsStructuredAlerts.test.tsx src/components/home/HomeInventorySection.tsx`: passed. JobsSearch lint still has **4 pre-existing no-explicit-any errors**, no new violations. Automatic preview TypeScript/build: **build OK** at 21:04:38; no prohibited manual build/typecheck.
- `python3 /tmp/browser/h1-final/check.py`: dev UI confirms disabled Chicago alert, both California actions disabled, explanation visible, signed-out public Jobs RPC succeeds (Chicago two records), accurate LA businesses/news empty text, no page errors or mobile page overflow. Screenshots of alert and explanation reviewed. No actual alert or inventory writes performed.
- Changed files: new 0001 migration plus generated metadata/types, `src/pages/JobsSearch.tsx`, `src/components/home/HomeInventorySection.tsx`, `src/test/jobsGeoContract.test.ts`, new `src/test/jobsStructuredAlerts.test.tsx`, `AGENTS.md`, `roadmap.md`, this closeout.
- Working editor/dev preview remains the verified environment. Previously reported stale/login-gated shareable URLs remain unverified as documented above; no production frontend deployment or independent subagents. Implementation checkpoint `40ed47ea3f4496de78c96bb944eacd06dd99c655`; final automatic documentation checkpoint reported in chat.

### Remaining deferred scope

Full aggregate search/ranking, unified saved items, personalization/ML, payments, outbox/projections and general module redesign remain deferred. Reels keyword search/explore and TV do not gain local geography from Home; TV deliberately keeps national scope, while Reels feed browse consumes local parameters. Footer navigation/social placeholders and signed-in notification samples are existing shared-shell issues, not newly wired inventory controls. No full account, submission, payment or media playback certification was performed. Reels thumbnails may be absent and show honest fallback; playback integrity remains separate work. Current empty Events/Deals and Marketplace gate mean their real populated detail journeys are fixture-tested only, not demonstrated with production writes.