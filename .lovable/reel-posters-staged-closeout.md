# Staged Reel posters — preview-only closeout

Starting revision: `0b4cf5ab3631b877aa7c00967b04ba7b350f8ca0`. Saved implementation revision is the commit containing this closeout.

## Completed
- Dedicated Select from video / Upload image picker; crossOrigin precedes source, metadata and successful seek gate canvas capture, native aspect bounded JPEG encoding, scrubber, timeout/error upload fallback. No thumbnail_path writes.
- Existing uploadMedia + media_attach_v1 path, module=reels/role=poster. Persistent owner/staff state, separate safe immutable provenance (timestamp/image), pending original authorized previews, cancellation guarded by identity/version/moderation. Public prior approved image survives pending/rejected replacement.
- Staff panel for all uploaded Reel states. New controls require both server state and reels_can_review capabilities. Prepare/approve/reject use unchanged existing media contract; no Reel status mutation from poster repair.
- Canonical public current portrait/card previews on eligible approved Reels; no private processed-preview fallback for ineligible records.
- Server-computed Missing poster queue/count with filtering/pagination. Staged submit/approve transition trigger validates attached candidate / complete current-version approved poster respectively; YouTube exempt. Existing approved rows and public eligibility unchanged.

## Applied SQL
`drizzle/migrations/0033_reel_poster_contracts_v1.sql` applied successfully through reviewed migration tool after 25 isolated SQL tests. Added configuration/provenance tables, scoped state/provenance/cancel/readiness/queue functions and transition trigger. New tables have grants and RLS. No existing row updates/backfill.
Configuration intentionally has **zero singleton rows**: both column defaults and absent-row effective state are false. No browser configuration writes granted. Connected effective enforce_on_submit=false, enforce_on_approve=false.
Read-only deployed catalog: four browser RPCs authenticated EXECUTE=true, anon=false, SECURITY DEFINER with public, pg_temp.

## Verification
Commands:
```
python3 scripts/media-p0/isolated_run.py bunx vitest run src/test/reelPostersSql.test.ts src/test/reelPosterPicker.test.tsx src/test/mediaNativePredicatesSql.test.ts --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts
python3 scripts/media-p0/isolated_run.py bunx vitest run --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts
python3 scripts/media-p0/isolated_run.py python3 scripts/reels/verify_posters.py
bunx eslint src/components/reels/ReelPosterPicker.tsx src/lib/reels/posters.ts src/lib/reels/posterFrame.ts src/test/reelPosterPicker.test.tsx src/test/reelPostersSql.test.ts
git diff --check
```
- Focused: **42/42**, 3 files (25 new SQL, 10 picker/frame, 7 existing native lifecycle).
- Full: **619/619**, 53 files, credential-stripped; both connected Jobs files explicitly excluded. SQL uses real additive migration chain; native legacy functions independently covered. Gate ON transitions execute in PGlite rollback fixtures, never connected data.
- Browser: **2/2**, 1280×1800 and 390×844. Real canvas frame capture from synthetic decoded video; intercepted upload/attach/provenance/read-back and reload for frame/manual image; staff prepare/approve boundaries; enabled-policy approval button block; server Missing poster tab; approved fixture repair keeps Reel status. Separate signed-out explore→detail flow and canonical ResolvedMedia landscape component. Portrait decoded 720×1280; landscape 1280×720; zero rejected/private delivery and page errors.
- Browser responses model the service/SQL boundary, do not execute live SQL or real image processing. Landscape fixture mounts the same canonical component used by Home, not a full Home inventory flow. Screenshots under /tmp/browser/reel-posters; actual owner panel/public player inspected.
- Focused lint and diff check clean. Automatic preview typecheck/build OK at 2026-11-14 03:00:38 UTC; no prohibited manual build/typecheck run.

## Connected before = after
| Snapshot | Before | After |
|---|---|---|
| All Reel rows | 38 | 38 |
| Approved uploaded Reels | 36 | 36 |
| Reel ordered full-row hash | 293688b0828270984df8423514f84f4c | 293688b0828270984df8423514f84f4c |
| All media rows | 77 | 77 |
| Media ordered full-row hash | 9cce84dd4a931b68841eca3b9a8b0cde | 9cce84dd4a931b68841eca3b9a8b0cde |
| Missing complete public-ready posters | 36 | 36 |
| Effective enforcement submit / approve | false / false | false / false |

All connected reads were read-only; no accounts, synthetic connected rows/storage, existing images, moderation, Edge invocation/deployment or website publication. Missing count independently checked with equivalent read-only predicate: helper EXECUTE correctly denied the read-query role; staff queue contract verified in isolation, not live staff acceptance.

## Limitations and next-phase readiness
- Existing media-director direct-call authorization remains is_admin_user, broader than reels_can_review. New UI does not harden this pre-existing endpoint. Shared rejection/audit/concurrency hardening remains deferred; no audit improvement is claimed for the unchanged Edge service.
- Existing private preview returns original only. Approved posters on private drafts cannot show processed portrait/card bytes through public delivery; UI reports this restriction. Secondary processed previews appear only for the canonical current poster of an eligible public Reel.
- Real signed-video CORS/codec variations, real owner/staff upload/review, hosted CPU retry, live eligible HTTP delivery and physical-device Safari are not certified by intercepted fixtures.
- No backfill performed: 36 approved uploads still need posters. Policy gates **NOT SAFE to enable** and frontend remains unpublished.
- Safe next scope: separately authorized synthetic live acceptance, shared-service permission/audit/private-variant review and physical-device checks. Exclude real backfill, publishing, gate activation, feed eligibility changes and AI until independently authorized.
- Rollout requires old/new UI compatibility, full live role/processing evidence and explicitly approved backfill before gates. Rollback: revert frontend commit while leaving additive contracts and both flags OFF; do not remove existing media or rewrite legacy columns. Stop rollout on permission leaks, stale replacement overwrites, processing failures or missing public variant decoding.

## Focused rejected-poster submission correction — 2026-11-14
Starting revision: `385e2f640ad4720aecd3ccf7ed2d6cf12d28b7f2`. Saved revision is the commit containing this section.
- Applied `0034_reel_poster_submission_guard.sql` through the reviewed migration workflow, after executing its exact proposed SQL in a temporary credential-stripped PGlite fixture. Only CREATE OR REPLACE of `reel_poster_policy_guard_v1`; 0033 untouched. Submission candidates now additionally require moderation IN ('pending','approved'); version/module/Reel/role/nonremoved predicates retained. Approval branch and YouTube/default-off behavior unchanged.
- Six added isolated cases: ON rejected denial with unchanged full Reel/media records; ON pending allowed; ON approved allowed; OFF rejected allowed; OFF absent allowed; replacement DDL preserves populated rows, OFF configuration, function/trigger identity, privileges and search path. All fixtures rolled back.
- Commands: `python3 scripts/media-p0/isolated_run.py bunx vitest run src/test/reelPostersSql.test.ts --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts` (**31/31**); same runner `bunx vitest run` with both exclusions (**625/625**, 53 files). Exact pre-apply temporary SQL verification: **31/31**. `bunx eslint src/test/reelPostersSql.test.ts` and `git diff --check` clean; automatic preview build OK at 03:05:33 UTC.
- Connected read-only before/after, using `md5(string_agg(row_to_json(row)::text, '' ORDER BY id))` consistently for this follow-up: Reels **38/38**, hash **2a1c5f8f8dafb515cefa4a2076bc7e56 / 2a1c5f8f8dafb515cefa4a2076bc7e56**; media **77/77**, hash **acce6dadfdf0f45e5c96615467d20637 / acce6dadfdf0f45e5c96615467d20637**. This snapshot serialization is recorded separately from the historical table above; no cross-method hash comparison is claimed. After read confirms **36** approved uploaded Reels, **zero** policy rows and both effective flags **false**.
- Deployed catalog confirms the exact added predicate, unchanged trigger OID **28868**, definition, ACL `{postgres=X/postgres,service_role=X/postgres}`, SECURITY DEFINER and `public, pg_temp`; anon/authenticated direct EXECUTE remain false. No UI, Edge, policy, public selector, or Reel/media row changes; no deployment/publication or connected gate ON execution.
- Readiness: this focused correction is verified and safe with gates OFF. Existing live acceptance/private processed-preview/shared-service limitations above remain; enabling gates/backfill/publication is still excluded and not authorized. Next phase requires separately authorized live compatibility/role/processing acceptance; stop rollout on candidate eligibility or permission regressions, retain OFF flags on rollback.