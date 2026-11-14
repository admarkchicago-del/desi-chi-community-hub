# Directory image repair — 2026-11-13

## Scope and authoritative change
Baseline: `244e102379ade4bd27c61dbaa87c6ac41fb71785`.
Forward migration `0030_media_private_select_restore_v1.sql` applied successfully through the Lovable migration tool to the existing project's shared database. Reviewed SQL was run against the isolated full committed migration chain before application and checked against the connected catalog afterward.

The sole schema/policy change is one authenticated permissive SELECT entry point: `uploaded_by = auth.uid() OR public.is_admin_user(auth.uid())`. Both existing restrictive SELECT rules remain. The removed broad public rule stays removed. No storage policies, grants, protected writes, publication predicates, functions, processor, deployment or discovery controls changed. The published website shares this database, so this additive private-access policy is the only requested shared backend change (apart from the expressly authorized synthetic QA records below). No frontend publish or Edge deployment.

## Implementation
- Shared listing-keyed private Directory image read includes persisted attachments and exact logo/cover references, never another listing's attachment. Old responses/previews cannot flash on a different selected listing.
- Owner Photos shows current approved/legacy image separately from pending/rejected candidates after reload/tab navigation, including null legacy slots. Multiple pending uploads distinguish latest versus earlier. Replacement cancellation does not clear the prior legacy/approved slot; failed uploads preserve it. Existing upload/framing and gallery entitlements remain.
- Logos, covers in private review and owner gallery thumbnails fit without stretching. Transparency is preserved.
- Admin Directory row/drawer Review images opens a listing-scoped modal. Exact slot references sort first; every candidate shows role, moderation, processing and version. Authenticated previews replace raw `media-asset:` image URLs. Explicit version-checked prepare/approve/reject refresh the image list/current selection. No operation approves or publishes the listing.
- Individual blocked status writes open review and provide a listing-specific next action. Bulk rejection names selected listings and offers a review handoff; the atomic rejected write is not described as successful.
- Media fixtures now model the actual pre-0028 public policy name, so 0028 removes it; no permissive-all synthetic policy masks the repaired RLS.

## Direct connected evidence
- Catalog before: two restrictive SELECT policies and no permissive SELECT. After: same restrictive policies plus exactly the authenticated uploader/staff policy. Private `media` bucket remains private.
- Existing requesting user's session, minted with `--self` (no alternate identity/account), confirmed `is_admin_user = true`. A count-only staff media query succeeded with 72 existing rows; no real originals were opened/reviewed/changed.
- Initial QA probe mistakenly requested nonexistent `businesses.is_test`; subsequent whole-row/owner metadata selection was denied for protected columns. Minimal field reads succeeded. No grants were widened. Initial failed QA creation returned no record; exact slug read-back verified zero before the successful minimal-field creation.
- Dedicated synthetic draft: `728b88bf-d005-47bd-b438-64dd8b888b70`, slug `qa-directory-image-repair-20261113`, name `SYNTHETIC QA ONLY — Directory image repair 20261113`, owned by the authorized requesting identity, marked QA-only in private notes. Never approved/published.
- Real owner Photos UI uploaded a transparent 1200×300 PNG logo and synthetic PNG cover; real handler stored originals, attachment RPC persisted them, reload showed pending images with null legacy slots.
- Real staff Library loaded 74 after those uploads. Directory row lookup → private previews → explicit Prepare previews → Approve image succeeded for the two synthetic assets only. Real private storage and processor were used, unchanged/no redeployment. No native-codec crash observed.
- Stored approved/ready logo v1 variants: logo_square 512×512, social_share 1200×630 PNG. Cover v1: cover_wide 1500×500, social_share 1200×630, card_standard 800×600, card_landscape 1280×720 PNG. No paths/signed URLs recorded in evidence.
- Downloaded only the synthetic logo_square variant privately to inspect actual pixels: corner alpha 0, nontransparent bounds x=2..509/y=194..317. Full wide logo contained, not stretched/cropped; transparency retained.
- Uploaded one more synthetic logo replacement, left pending/uploaded/version 1 with no variants. Reload retained approved current logo separately from pending replacement. Final QA listing: **draft**, legacy logo/cover null; two approved/ready attached assets and one pending/uploaded logo; public logo RPC returns null. No cleanup or real record writes.
- Live owner 390px screenshot inspected: current + pending logo visible and fully fit. Desktop real upload/review used 1280×1800.

## Isolated verification and limitations
- 527 tests / 48 files passed through credential-stripping runner, explicitly excluding `jobsCategoryPosting.test.ts` and `jobsWriteContract.test.ts`; those files were not run. Includes eight new full-chain authorization/guard tests, six new Directory UI/unit tests, and one cancellation regression.
- Anonymous/unrelated/uploader/staff metadata checks, original storage denial, protected writes, exact pending-ref publication rejection, review-state resolution, canonical eligible public lookup and approved predecessor retention executed in PGlite.
- Desktop 1280×1800 and mobile 390×844 intercepted browser flow passed: upload/attachment/reload, private review/preparation/approval, replacement, current predecessor, gallery/logo object-fit contain, zero horizontal overflow/page errors. Every external call fulfilled locally; this harness is fixture evidence, not processor certification.
- Focused lint clean on new files, MediaUploadField and tests. Mature AdminDirectory/OwnerMediaManager contain 23 pre-existing explicit-any lint errors; scoped lint with only that rule disabled passes. No new lint warnings.
- Automatic preview compilation/typecheck: build OK. No manual production build or site publish.
- Existing React Router future warnings and Playwright host-validation-skip environment notice remain.
- No genuinely isolated full handler stack/backend was available. Eligible public delivery is **isolated SQL selection/guard evidence only**, not a live public-render certification. Real shared-backend QA deliberately remains ineligible; never publish it to finish that check. Live unrelated-user/anonymous storage access was not impersonated; these authorization cases are full-chain isolated evidence. Hardware/mobile Safari not claimed.

## Readiness review
**Proven:** scoped connected access restoration and real synthetic upload/reload/private review/processing/storage variants, preservation of approved predecessor; isolated RLS/guard and desktop/mobile UI tests.
**Partially proven:** eligible public selection and review transitions (isolated SQL; no live eligible QA listing).
**Unproven:** isolated full-stack public media HTTP rendering and live separate nonstaff-account certification.

Safe to continue preview acceptance; not a blanket all-eight media/public-release certification. Next scope: separately authorized isolated eligible-public rendering and nonstaff acceptance; exclude real listing publication, AI, discovery, bulk cleanup and unrelated grants. Acceptance: unchanged publication guard, correct scoped visibility, retained approved predecessor, transparent logo and no real image writes. Rollout requires separate explicit frontend publishing decision; rollback of UI is independent from the additive private SELECT policy (removing it would restore the known private Library/read outage). No rollout/activation is performed here.

## Exact files
- `AGENTS.md`
- `roadmap.md`
- `.lovable/directory-image-repair-closeout.md`
- `drizzle/migrations/0030_media_private_select_restore_v1.sql`
- `drizzle/migrations/meta/_journal.json`
- `drizzle/migrations/meta/0030_snapshot.json`
- `src/lib/media/directoryImages.ts`
- `src/components/media/DirectoryImages.tsx`
- `src/components/media/MediaUploadField.tsx`
- `src/components/dashboard/business/OwnerMediaManager.tsx`
- `src/pages/admin/AdminDirectory.tsx`
- `src/test/fixtures/mediaCanonical.sql`
- `src/test/mediaContract.test.tsx`
- `src/test/directoryMediaRepair.test.tsx`
- `src/test/directoryMediaRepairSql.test.ts`
- `scripts/media-p0/verify_directory_repair.py`

The tool regenerated client database types, but their contents did not change; no types diff. Final saved commit is supplied in the closing reply rather than self-referenced here.

## Isolated public acceptance bridge — follow-up from c781abe8583aed53e365f3172fce21bf63e60c11

### Boundary and exact changes
This follow-up used localhost preview, in-memory PGlite and intercepted browser requests only. No connected tests, session mint/restoration, queries, writes, Edge invocations, migrations/policies, deployment, AI or website publishing. The connected draft and existing private-service evidence above were left untouched, not rerun or re-certified. All new synthetic image bytes are generated within the harness; no credential, signed URL or downloaded image is committed.

Files changed in this follow-up:
- `scripts/media-p0/verify_directory_public_bridge.py` — narrow repeatable companion to the existing private-upload harness.
- `src/test/directoryMediaRepairSql.test.ts` — three added isolated guard/resolver cases; total 11 tests. Full committed migration chain runs unchanged. The synthetic prerequisite enum lacks `submitted`; the test adds it **only in PGlite** after the chain so the native submitted-state edge is exercised; no migration or connected enum change.
- `src/pages/BusinessDetail.tsx` — removed conflicting `object-cover` from the Directory detail logo alone. Before correction, the actual computed public logo fit was `cover` despite the resolver's contain class. After correction it is `contain`. Covers and other modules unchanged. The repeatable browser assertion is the focused regression; no styling snapshot test added.
- `.lovable/directory-image-repair-closeout.md` and `roadmap.md` — evidence and deferred edge.

### Intercepted browser evidence (not SQL execution)
Two matrices passed: Chromium desktop **1280×1800** and mobile **390×844**, with every non-localhost request fulfilled locally and service workers blocked. Session variables stripped; admin identity is a fake local fixture, never the requesting user's session. Signed-out public browsing uses a separate fresh context with no auth storage entry. Zero page errors and public horizontal overflow; screenshots of blocked review, approved flow, rejected-reference edge and public detail saved under `/tmp/browser/directory-public-bridge/` and inspected.

For the same in-memory Directory fixture:
1. Exact initial logo `31000000-0000-0000-0000-000000000001` **and** cover `31000000-0000-0000-0000-000000000002` are pending/uploaded, and both legacy slots reference those exact IDs.
2. Real Admin Directory row status selector attempts `approved` and `published`; the intercepted PATCH returns HTTP 400/P0001 with the guard's exact message `Approved media variants required before publication`. The UI shows the listing-specific blocker and opens its scoped Review images dialog. Fixture remains submitted. This models the guard's boundary response; browser does **not** execute the guard SQL.
3. Exact logo and cover previews are requested; both are labeled listing slot reference / review first. Explicit Approve image requests use their exact IDs and version 1. Review changes image state only; fixture stays submitted. Retrying the explicit listing selectors changes fixture status to approved, then published. These mutations and reviews are intercepted models, not connected processor calls.
4. A newer pending logo attachment is added to fixture state. A separate signed-out context navigates directly to the **equivalent canonical public route** `/directory/isolated-qa-bridge` (no fabricated result launcher/card). The real detail page/resolver selects approved logo and cover IDs; intercepted public delivery loads logo_square **512×512** and card_landscape **1280×720**, not the pending ID.
5. Computed logo fit is contain; cover keeps intended cover fit. Desktop logo visible; the existing mobile design intentionally hides the logo container. Mobile still requests/loads and verifies the exact logo variant dimensions/fit; do not claim a visible mobile logo. Synthetic wide logo is already transparently contained inside its square fixture variant; no live resampling claim.
6. Open Graph uses the approved cover's social_share delivery URL and image/png type. Explicitly fetching that **intercepted** URL returns synthetic **1200×630** pixels. Signed-out requests contain no private preview/original/signing/Media Director URL. Recorded media-delivery requests contain only the two approved IDs and named public variants.

### Actual isolated SQL evidence
All 11 Directory tests execute the unchanged committed chain plus isolated prerequisites:
- Both exact pending slots reject approved/published updates. Approving only logo still rejects because cover remains pending. Approving both images does not change submitted status or public eligibility; only explicit listing retry does.
- At approved and published states, anon-callable current-version variant lookups return the exact logo_square logo, card_landscape cover and social_share cover IDs. A newer pending logo does not displace the approved logo. Returning listing to draft makes public variant lookup null.
- Stale asset_version vs variant version returns null; absent `original` variant returns null; explicitly matching version 2 restores the versioned logo lookup. No original URL is returned by the public variant resolver.
- Existing full-chain anonymous/unrelated/uploader/staff, storage-original denial and protected write tests remain passing.
- Rejected exact initial logo still blocks listing approval despite a different same-listing approved/ready attached logo. Exact reference and submitted status remain unchanged after the rejected write.

### Rejected-reference edge — confirmed and deferred
Browser separately modeled rejected exact logo plus approved replacement: real scoped review shows both and explicit listing approval remains blocked. There is no scoped Assign control. No automatic reference rewrite was added.

A simple client-side read/check followed by listing PATCH cannot atomically protect replacement asset version/readiness against concurrent changes. The existing nonpublic reference guard checks module/owner/listing but does not enforce role/current variant version, and it has no atomic stale-listing-plus-stale-asset assignment contract. A safe explicit Assign approved replacement operation meeting all requested preconditions therefore needs a separately authorized backend contract, outside this no-backend-change task. It must validate same listing/slot role, approved/ready current-version required variants and stale record/asset preconditions while leaving status nonpublic. This edge remains separate; do not weaken the publication guard or reapprove a rejected image as a substitute for assignment.

### Commands and outcomes
```text
python -c 'import playwright, PIL; print("browser dependencies ready")'
python scripts/media-p0/isolated_run.py bunx vitest run src/test/directoryMediaRepairSql.test.ts --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts
  11/11 tests, 1 file passed
python scripts/media-p0/isolated_run.py python scripts/media-p0/verify_directory_public_bridge.py
  2/2 viewport matrices passed; exact blocked actions/reviews/retries/public variants/metadata/rejected edge
python scripts/media-p0/isolated_run.py bunx vitest run --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts
  530/530 tests, 48 files passed; both connected Jobs files excluded
bunx eslint src/test/directoryMediaRepairSql.test.ts
  passed
```
Automatic preview build/typecheck reported build OK after the narrow detail correction. No manual build/typecheck. Early fixture iterations failed for missing submitted enum, ambiguous duplicate toast, and harmless nonauth local storage; those prerequisites/selectors were corrected. The computed-fit assertion exposed the real logo defect and passes after the single-class removal. Test fixtures generate images in memory; outputs/screenshots stay outside the checkout.

### Updated readiness verdict
**Passed:** isolated publication guard/current-version/public eligibility SQL and the real public frontend bridge under intercepted HTTP at both sizes; original exclusion, pending predecessor preservation and social metadata. Historical connected private evidence remains valid as recorded, not re-tested here.

**Unverified:** actual public HTTP delivery using a live eligible record, real public delivery handler/storage response and live nonstaff authorization. The shared synthetic QA draft stays private; this is **not live public certification**. Existing mobile logo visibility remains unchanged and physical Safari remains unverified.

Safe to continue **isolated/preview acceptance**, not to publish or change QA eligibility. Next scope: separately approved atomic assignment contract for rejected-reference recovery; separately approved isolated full-handler public certification if needed. Exclude real listing/image writes, QA publication, AI, migration/Edge deployment and collection activation until separately authorized. Acceptance for assignment must prove wrong listing/role, stale listing/asset, missing/current-version variants and public-state rejection, and that explicit assignment never publishes. Rollout remains behind explicit user publishing decision; narrow logo correction can be rolled back independently without changing the guard or private-access repair. No rollout performed.

## Authorized rejected-slot recovery — follow-up from 34b30aa65a7a24e6038052a8af6e9511ca9689eb

**Applied:** `0031_directory_rejected_image_assignment_v1.sql` through the reviewed additive workflow to the shared project database, after 25 isolated proposed-function tests passed. The committed chain then passed 27 recovery tests including audit-failure rollback. The new authenticated-only EXECUTE RPC fails closed on null/nonstaff identity, pins public, pg_temp, locks listing then both media IDs in UUID order, validates expected listing revision/status/reference plus rejected exact role and same-listing approved/ready current-version required candidate variants. Updates only the selected slot plus revision, and writes safe old/new references and role to existing audit in the same transaction. No listing status change, policy/storage/public guard or canonical resolver change. No Edge deployment; media-director CPU correction preserved.

**UI:** staff-only Assign approved replacement appears only for valid candidates in rejected slots on reviewable nonpublic listings. It identifies the rejected reference, distinguishes review/assignment/listing approval, reloads authoritative listing/metadata and refreshes the table after success. Conflicts clear stale authoritative eligibility and refresh for reselection. Owners/public/unblocked/pending/stale-variant cases show no assignment button. Gallery and contained image presentation unchanged.

### Actual shared synthetic-draft actions (not intercepted)
An available injected real session passed authenticated staff validation. Exact ID `728b88bf-d005-47bd-b438-64dd8b888b70`, slug/name and **draft/null logo/null cover** prestate checked before writes. Initial three synthetic assets matched the designated history.
- Existing pending synthetic logo `374fae14-2adc-4a17-8589-7d16ac18a6af` rejected using existing Media Director review.
- One minimal extra synthetic cover uploaded from locally generated 1280×720 PNG, attached to this same draft, then rejected using existing review. Original approved logo/cover were neither modified nor recreated.
- Staged only logo/cover rejected references with exact ID/slug/draft/revision/null-slot write preconditions. No status write or Approve/Publish click on the shared backend.
- Real `/admin/directory` row → Review images → **Assign approved replacement** executed separately for logo and cover. Real RPC succeeded; modal and table refreshed. Browser reload/reopen retained both approved slot references and no remaining enabled assignment action.
- Authoritative signed-in read-back: logo `media-asset:28027086-de7a-47fa-9d70-a314658dca20`, cover `media-asset:e63aa4a3-d72f-4dc9-8578-2d865e627457`; **status draft**, both old originals still rejected, two assignment audit rows, both public lookups null. Zero page errors. Desktop 1280×1800 and 390×844 screenshots inspected for preserved fit/history. No synthetic cleanup or unrelated data/image changes.
- Existing real staff identity was used, not minted/substituted. No live nonstaff identity used. Direct privileged tool aggregate cross-check containing public RPCs was denied EXECUTE; no permissions were widened. Successful public-null evidence is the real staff-browser RPC/read-back above, not that failed tool query.

### Verification and limits
`python scripts/media-p0/isolated_run.py bunx vitest run --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts`: **566 tests / 50 files passed**. Recovery SQL **27**; new UI cases **7** (13 Directory UI cases total). Full unchanged publication guard executes only in isolated PostgreSQL for approval/publication acceptance/rejection; connected draft remains private. Covers audit rollback, stale sequential loser, null/nonstaff/anon/grants, wrong listing/module/role, removed/not ready/not approved, missing/stale/empty/original variants, stale asset/listing/status/reference, public state and unchanged other slot/gallery/history. Locks are implemented deterministically; no managed distributed-concurrency stress certification claimed.

Focused lint passed on utility/panel/SQL/UI tests; mature AdminDirectory passed with its pre-existing explicit-any rule disabled. Automatic preview compilation/typecheck reported build OK; no manual build/typecheck under harness restrictions. Live UI/RPC verification is actual shared-service evidence, not intercepted responses. Existing intercepted public evidence remains as previously recorded; no live public-image certification.

**Readiness:** safe for further preview acceptance of staff rejected-slot recovery; website remains unpublished. Live separate nonstaff denial and physical Safari remain unverified; isolated auth cases passed. Next scope, only with separate approval: nonstaff session acceptance and isolated full-delivery public certification. Exclude real listing/image changes, QA eligibility, AI, analytics, Edge redeployment and other modules. Acceptance/rollback: stop use if atomic preconditions/audit/unchanged status regress; disable new UI or revoke the narrowly added RPC only through a separately reviewed decision, preserving originals, histories and existing publication guards. No production website rollout performed.

## Defensive nullable-contract correction — follow-up from 098fb0fb782aa600858cb1f6d858219e96c1b1fe

**Applied:** `0032_directory_replacement_null_contract_guard.sql` (journal index 32), through the normal migration tool after isolated verification. It replaces the identical RPC and changes only the two locked-row version comparisons from `<>1` to `IS DISTINCT FROM 1`. Migration 0031 is unchanged. Identity, staff check, authenticated-only EXECUTE, pinned path, locks, preconditions, slot/revision output, transaction/audit and listing status behavior are preserved. The tool added a trailing blank line; SQL otherwise matches the isolated-tested proposal exactly. No policies, public selection, storage, UI, Edge functions, AI or discovery changes.

**Regression evidence:** before the forward fix, both new null-version tests failed because assignment incorrectly succeeded. Legacy exact rejected reference and legacy approved/ready candidate are inserted with null contract versions directly, otherwise matching the production metadata; no trigger is disabled or weakened and no versioned row is downgraded. After the fix, both deny with controlled errors, retain the complete listing slot/status/revision/gallery read-back and both image states, and write zero assignment audits. The existing 27 cases continue passing, including logo/cover success and unchanged isolated publication guard.

```text
python scripts/media-p0/isolated_run.py bunx vitest run src/test/directoryReplacementSql.test.ts --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts
  29/29 tests, 1 file passed
python scripts/media-p0/isolated_run.py bunx vitest run --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts
  568/568 tests, 50 files passed
bunx eslint src/test/directoryReplacementSql.test.ts
  passed
```

Both suites passed against the proposed replacement before application and again against the committed full migration chain afterward, with the temporary proposal loader removed. Both connected Jobs files were explicitly excluded. No manual build/typecheck or browser run was needed for this SQL/test-only correction.

**Read-only deployed catalog:** both `IS DISTINCT FROM 1` checks present, unchanged RPC signature, SECURITY DEFINER with `search_path=public, pg_temp`, fail-closed staff predicate present; authenticated EXECUTE true, PUBLIC/anon/service_role EXECUTE false. Catalog inspection did not invoke the assignment RPC or inspect/mutate shared draft/image rows.

**Preserved live evidence:** the connected logo and cover assignments above remain the recorded live results. The user independently confirmed both audited approved references, both older images still rejected, draft state and null public lookup. These results were not rerun or recertified in this correction. All existing shared data was left as-is; no connected draft/image operations, Edge calls/deployments, accounts or website publishing occurred.

**Readiness:** safe to continue narrow preview acceptance; no activation/publication authorized. Remaining gaps are unchanged: live separate nonstaff and eligible public HTTP delivery, physical Safari and distributed-contention testing. Next scope requires separate approval and excludes QA publication, real image changes and unrelated services. Acceptance is denial without slot/audit changes for null contracts plus preserved valid logo/cover recovery; stop assignment use if these regress, and use only a separately reviewed fail-closed rollback—not restoration of the null bypass.