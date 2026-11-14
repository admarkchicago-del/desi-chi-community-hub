# DesiHeraldTV — DTV2 Certification Gate

**Verdict: PASS** (all applicable assertions, 0 residue)

Certified against a controlled 5-video canary set (2 × Community & Events, 1 × Food & Restaurants,
1 × featured Business & Careers with a linked News story, 1 × real YouTube reference), plus one
draft and one pending record used as negative controls.

## Gates proven

| # | Gate | Result | Evidence |
|---|---|---|---|
| A1 | Canary creation | PASS | All records created through `video_save_draft` → `video_submit` → `admin_video_approve`; no direct inserts. |
| A2 | Hub | PASS | `/videos` renders published canaries only; category rails and sidebar counts match the database; draft/pending never render; no "trending"/"popular"/view-count claims anywhere. |
| A3 | Watch page | PASS | Slug and legacy-UUID refs both resolve via `video_public_detail`; click-to-play defers the third-party player; unpublished refs 404. |
| A4 | Provider metadata & duration | PASS | `video-provider-sync` fetched a real YouTube record and persisted `duration_seconds = 214`. A video with no provider-verified duration renders no duration and emits no `duration` in JSON-LD (never a fabricated `0:00`). |
| A5 | Search | PASS (defect fixed — see D2) | Global search and autocomplete return the 4 published canaries; draft/pending/archived never appear. |
| A6 | Related content | PASS | `videos_public_related` prefers same category, then shared tags, then recency; only published, non-archived rows returned. |
| A7 | News ↔ TV integrity | PASS | `news_article_id` surfaces on the watch page only when the linked story is itself published; the relation is nullable and never fabricated. |
| A8 | SEO | PASS | Canonical `/videos/<slug>` on every watch page; `VideoObject` JSON-LD carries name, description, uploadDate, thumbnail, embedUrl, publisher — and no `interactionStatistic`. Category hubs below the 3-video inventory threshold emit `noindex,follow` with a self-canonical (verified on `community_events` = 2 videos and empty `travel_back_home`). |
| A9 | Archive propagation | PASS | Archiving the featured canary removed it from `videos_public_v`, `video_public_detail` (slug + UUID) and related rails in the same transaction, and cleared its featured placement. |
| A10 | DTV1 security regression | PASS | Anonymous writes rejected; owner writes to `status` / `published_at` / `is_featured` / provider fields reverted by `videos_guard_privileged`; non-staff approve/reject/feature raise `Staff access required`. |
| A11 | Reels regression | PASS | `reels` row count unchanged (1); no shared code path or schema touched. |
| A12 | Cleanup | PASS | `videos` = 0 rows, `admin_audit_log` (module `videos`) = 0 rows, `reels` = 1 (unchanged). |
| A13 | Health check | PASS | Typecheck clean, build green, regression tests pass; TV surfaces render truthful empty states with zero published inventory. |

## Defects found and fixed

1. **D1 — Provider metadata key mismatch (P2).** The canary seed passed metadata keys that
   `admin_video_apply_provider_metadata` did not read, so verified durations silently dropped.
   Field mapping aligned with the `video-provider-sync` contract and re-verified end to end
   against a live YouTube fetch.
2. **D2 — Global search missed all database-backed sections on a cold cache (P1).**
   `runGlobalSearch` is synchronous while the jobs / news / TV caches warm asynchronously, so a
   first-load `/search?q=…` rendered zero video (and jobs/news) results and never re-ran.
   Added `primeGlobalSearchCaches()` and made `SearchResults` re-run the aggregator once the
   caches are warm. Re-verified: 4/4 published canaries returned, 0 draft leaks.

## Residue

`videos`: 0 rows. `admin_audit_log` (module `videos`): 0 rows. `reels`: unchanged. No canary
artefacts remain in the database or storage.

## Known non-blocking notes

- Project-wide linter warnings (extensions in `public`, other modules' definer functions) predate
  DTV2 and are out of scope.
- View telemetry remains deliberately absent — no interaction statistics are emitted anywhere
  (DTV5 scope).
