# Media processor CPU correction

## Diagnosis and scope
User-supplied logs show `CPU Time exceeded` and HTTP 546 `WORKER_RESOURCE_LIMIT` in media-director. This is Edge worker CPU exhaustion, not evidence of database instance saturation; no compute upgrade recommended.

The implementation decoded the same original inside each variant loop (up to four times) and regenerated every variant on approval even after preparation. Default PNG compression adds CPU cost. These are confirmed source inefficiencies; the exact failing asset/action/input was not identified from the provided log, so no universal live recovery claim.

User explicitly authorized the function update while retaining the unpublished website. Deployed **only media-director**, tool success with submitted source SHA-256 `35cad5bead85b779bf4eec0eee2694d5fd9a2286789a4ec796d3b199aa4fd11c`. No function invocation or image/data test writes, no migrations/policies, no other deployments, no AI and no frontend publishing.

## Correction
- Decode original once for each sequential variant batch. Crop/contain resampling constructs a new image; original decoded pixels are not mutated.
- Encode output PNG with compression level 0 supported by pinned ImageScript (lossless; pixel dimensions/transparency unaffected, potentially larger output files).
- Complete ready variants with required names, exact dimensions, PNG MIME, path and current asset version are reused. Approving prepared variants skips original download/decode/resampling/encoding/upload.
- Approval reuse remains staff-gated, asset-version/moderation/ready-state/variant-map/removal guarded; lost races return 409. Original paths, storage privacy, moderation rejection and listing publication rules unchanged.
- Processing checks existing original dimension limits before decoding. Upload validation remains unchanged.

## Evidence
`python scripts/media-p0/isolated_run.py bunx vitest run --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts`: **532 tests / 49 files passed**. Both connected Jobs files excluded. Two new focused tests prove single decode/sequential rendering and exact current-version ready variant reuse/rejection; prior logo contract test follows the extracted helper.

Focused lint passed. Automatic preview build/typecheck reported build OK.

Credential-stripped Deno synthetic codec check using actual pinned ImageScript and cubic framebuffer: 1200×300 generated original → four Directory cover variants encoded/decoded at exact dimensions; original source dimensions preserved; **453 ms elapsed locally**. This is local wall-clock evidence, not hosted CPU quota certification. No original/downloaded user image used. Script and codec logs kept in `/tmp/media-cpu/`.

## Readiness and next acceptance
Safe to retry the user's previously failing private image operation manually; do not automatically retry real media or change listing eligibility. Live retry on the actual failing input remains **unverified**, as does worst-case 25-megapixel processing. Large inputs/crop intermediates may still exceed worker limits; if reproduced, next scope is bounded processing jobs or separate per-variant work, not a database resize assumption.

Acceptance: prepared approval produces no transforms, newly prepared output retains pixel dimensions/transparency and current-version guards, no listing status change and no 546 for the original failing input. Exclude AI, policy/migration changes, real inventory publication and global reprocessing. Roll back only the processor/helper source if authorization or variant regressions appear; preserve existing originals and stored variants. Website remains unpublished. No blanket all-eight or live-public certification.

## Recurrence correction — 2026-11-14

Recent read-only function logs confirmed `CPU Time exceeded` at 00:58:32 UTC, corresponding to the reported 546. Single decode per batch was insufficient to bound a worker performing four transforms. Logs do not identify the exact action/asset/input; database compute resizing is not justified.

### Narrow correction
- Render at most one missing current-version variant per invocation. Save progress with asset-version, moderation, processing-state, removal and exact variant-map compare-and-swap; concurrent changes return 409 and remove only this request's unused synthetic/new output path.
- Keep intermediate processing nonready and never approve an incomplete image. Only complete required variants become ready; approval still requires staff and the explicit review action. Prepared ready approval continues to skip all transforms.
- The client follows successful HTTP 202 continuation sequentially with strictly decreasing remaining counts and a hard bound. Auth/conflict/transport/CPU errors stop immediately, without automatic failed-request retries. Rejection remains a single unchanged request.
- Retain pinned ImageScript cubic resampling, lossless PNG compression 0, originals, existing dimensions, containment/manual crop and all publication/eligibility/privacy rules. No database migration, compute upgrade, AI or listing-status change.

### Verification
- `python scripts/media-p0/isolated_run.py bunx vitest run src/test/mediaProcessingResources.test.ts src/test/mediaProcessingRequest.test.ts src/test/mediaCompletion.test.tsx src/test/directoryMediaRepair.test.tsx --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts`: **51 tests / 4 files passed**.
- `python scripts/media-p0/isolated_run.py bunx vitest run --exclude=src/test/jobsCategoryPosting.test.ts --exclude=src/test/jobsWriteContract.test.ts`: **584 tests / 51 files passed**, both connected Jobs files excluded. Sixteen added regressions cover resume/version validity, final-only success, bounded progress, error stopping and actual client preparation/approval/rejection callers.
- `python scripts/media-p0/isolated_run.py python scripts/media-p0/verify_directory_repair.py`: **2/2 viewport flows passed**, 1280×1800 and 390×844. Actual localhost staff UI followed two logo/four cover modeled review steps, then refreshed approved/ready images; owner reload/pending replacement checks retained. Fixture status stayed draft, zero page errors/overflow. Screenshots inspected. All nonlocalhost requests intercepted; neither hosted worker nor SQL executed.
- Credential-stripped Deno with real pinned ImageScript: **12 individual synthetic codec steps passed** at 1200×300, 300×1200 and 5000×5000, four cover shapes each; exact output dimensions and unchanged source dimensions. Local elapsed ranges **75–976 ms per step** (25MP: 682–976 ms). Source/bytes only generated locally, no real images or backend access. Temporary script/results: `/tmp/media-cpu-repeat/`. Wall-clock measurements are not hosted CPU quota certification; compressibility and crop intermediates remain limitations.
- Focused ESLint, Python syntax, diff checks passed; latest automatic preview signal at 01:02:05 UTC reported **build OK**. No manual build/typecheck run under harness policy.

### Readiness / limitations
Isolated and intercepted evidence supports the bounded-step correction, not universal live recovery. Hosted retry on the originally failing input/action remains unverified, as do worst-case JPEG decoding, 25MP manual crop intermediates, hosted CPU/memory and actual public HTTP delivery. No connected media operation, test-draft/image write, policy/migration/account action, explicit deploy tool call, AI or website publication was performed; managed function source delivery is automatic. Existing connected Directory logo/cover assignment/audit/draft/private evidence is unchanged.

Next acceptance: separately authorized manual retry of the original private operation must complete without 546, preserve original/reference/history/status, and read back all current-version variants. If a single step still exhausts CPU, investigate that exact input and a bounded codec/crop strategy rather than silently raising limits. No global reprocessing, public listing approval, database compute purchase or collection activation. Safe to validate the correction; **not certified safe for arbitrary worst-case inputs**. Rollback processor/helper and client continuation together if continuation/authorization regressions arise; retain stored variants/originals and never publish as part of rollback.