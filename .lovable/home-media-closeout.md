# Shared media hardening — release gate closeout

## Outcome
Corrective upload/display fixture gates completed; **not all-eight native live lifecycle certification**. Frontend not published. Backend migrations/functions applied/deployed. No paid AI enabled or invoked: Media Director executes only validated deterministic recommendations, independent of external flags. Originals and legacy/native gallery/video records were preserved. No real listing/editorial content was changed.

## Changed
- Additive migrations **0018–0020**, leaving 0014–0017 unchanged: PNG/JPEG-only versioned format trigger; persistent recommendation decisions/audit; service-only unscheduled dry-run orphan cleanup with locked/version-checked tombstones; Jobs employer-logo lookup; private metadata policies fixed to avoid calling restricted eligibility functions as browser roles.
- `media-director`: pinned ImageScript v2 **cubic** resizing (not nearest-neighbor), bounded allocation/crops, PNG/JPEG header dimensions checked before decode; unique immutable variant paths; version/state conditional updates; deterministic strict recommendation schema; cleanup admin boundary. `media-delivery` retains canonical public eligibility checks.
- Versioned representative upload/attachment in Marketplace primary, Reels poster and Deals cover; legacy gallery/video producers untouched. Shared upload controls support draft-ID assurance and sequence checks; fixed hidden-input overflow.
- Approved lookup hooks added across module cards/details; employer-logo lookup resolves job identity to employer. Text-sensitive/logo display containment; public lookup selects newest approved creation, not the most recently edited old asset.
- Admin explicit recommendation Accept/Adjust-to-full-image/Ignore/Reject controls and dry-run cleanup. Acceptance never approves or publishes. Manual override stays independent.
- New dimension/schema/role/format/privacy/guard/replacement tests, updated fixtures, AGENTS and roadmap.

## Final corrective pass (from requested base 290ce914ff1f7288ed9fef0c343d0a3153d713c7)
The two identified functional defects and client metadata gap are corrected. This is **fixture-certified direct representative upload/display**, not a claim of eight live native publication lifecycles. Frontend remains unpublished; no real content was changed, no paid AI invoked.

### Changes and deployment
- Additive **0021_deals_versioned_cover_submission_v1.sql** applied: submit accepts valid existing deal-media objects OR caller-owned attached non-removed pending/approved covers; editorial approval requires valid legacy storage OR approved/ready versioned variants. Existing authorization, draft/review status checks, offer/date/business checks and audit calls retained. Private predicate execution denied to browsers.
- Additive **0022_media_approved_variant_lookup_v1.sql** applied: sharing returns only an existing current-version variant of the canonical approved eligible representative. Historical logos lacking social_share use safe legacy/branded fallback; no bulk reprocessing.
- `media-director` deployed (submitted SHA-256 `e3c6d9d73bc2c808e497e5d724e672ec5cfb310795be339e3df4a08111b0acbb`): logo processing keeps logo_square and adds padded/contained social_share; Events/Deals remain contained. Deterministic only. `media-delivery` unchanged this pass.
- Deals uploader now propagates reference/removal to parent; review uses authenticated private ResolvedMedia rather than an invalid media-asset img URL. Attached references do not rewrite legacy mirrors.
- Shared keyed `usePublicMediaAsset` plus fallback support removes null-legacy mount gates. News cards/article/related cross-module cards, Marketplace hero, Directory logo/related/NearMe cards, Jobs logos, TV hero/cards/rail/watch, Reels thumbnails/saved cards and Deals signed-URL recovery use approved lookups. HomeInventorySection/DiscoveryCard/MarketplaceCard/EventCard/BusinessResultCard remain stable.
- All eight client detail head managers request approved social_share, then safe legacy, then branded fallback. Signed legacy URLs are rejected. This is **client DOM only**, not prerender/crawler verification.

## Final eight-module matrix
| Module | Role | Uploader / attachment | Admin review | Public card/detail and sharing | Evidence / limitation |
|---|---|---|---|---|---|
| Directory | logo + cover | Existing versioned create/owner attach | Shared prepare/approve/reject | Attached-only logo/cover lookup; cover share | Prior live synthetic cover lifecycle; current SQL + desktop/mobile fixture details; full logo live processing not rerun |
| Marketplace | primary | Existing versioned draft/edit manager; gallery untouched | Shared | Empty legacy gallery still mounts primary; share | Attached-only SQL/UI/detail fixtures pass; complete native new-draft lifecycle not live-rerun |
| News | cover | Existing contributor versioned attach | Shared | Null cover still mounts cards/article; share | SQL/UI + desktop/mobile article fixtures pass; no live editorial submission |
| Reels | poster | Existing versioned ensure-draft; video native | Shared | ReelThumb/saved and native video poster; share | SQL/UI + desktop/mobile fixture background/poster pass; provider embed playback not verified |
| TV | thumbnail | Existing versioned step-2 / native attach | Shared | Hero/cards/rail/watch mount without legacy; share | SQL/UI + desktop/mobile watch fixture pass; no live native submit |
| Events | poster | Existing versioned create/edit attach | Shared | Contained card/detail/share | SQL/UI + desktop/mobile detail fixture pass; no live event submission |
| Jobs | employer logo | Existing versioned employer save/attach | Shared | Job-to-employer approved lookup; contained social_share | SQL/UI + desktop/mobile detail fixtures; historical missing social variants safely fall back |
| Deals | cover | Versioned ensure-draft and parent state/private review fixed | Pending photo can enter review; public approval still guarded | Approved lookup with native signed legacy recovery; contained share | Synthetic SQL submit/approve/replacement + desktop/mobile upload/private review pass; no connected DB canary |

## Final validation
- **26 files / 250 tests passed**, full suite and full additive migration chain. New coverage: 20 UI/policy/metadata tests plus 6 SQL tests; latest 0021 rerun exercised; 0022 included in the full chain.
- All eight null-legacy module-role lookups tested; pending/rejected replacements retain approved predecessor. Deals owned/attached pending acceptance, cross-owner/unattached/removed/rejected denial, legacy storage acceptance, browser predicate denial, approval guard and eligible-public lookup covered in isolated PostgreSQL fixtures. Share lookup refuses missing/stale variant versions.
- Focused new media client/hook/policy/renderer/Deals uploader/DealImage/tests/function lint: **0 errors, 0 warnings**. Broader changed mature surfaces: **39 existing errors, 8 warnings**; no unrelated legacy lint cleanup claimed. Head manager retains existing dependency warnings.
- Latest preview compilation signal: **build OK 2026-11-06 02:26:40 UTC**. Harness compilation passed; no separate manual TypeScript/build command was run.
- Browser **1280×1800 / 390×844**: Home, Directory, seven conventional detail pages plus Reels, TV browse, signed-in Deals upload → review. All fixtures intercepted at the network boundary; no real submissions or inventory writes. **No overflow or page errors**. All eight detail heads selected approved social_share. Reels uses native background/video poster, not an img; screenshot confirms the approved fixture. Deals upload uses local blob preview; review resolves the reference via private preview and shows a padded image. Images were inspected directly in screenshots.
- Home/Directory continuity retained; no header code changed.
- Connected DB: read-only permission/ingestion check performed; no application data writes from this pass. Connected readback: ingest_enabled=false, discovery_events=0; anon/authenticated execution of the private Deals photo predicate=false.

## Remaining limitations and release statement
No known implementation blocker remains for the **identified direct representative-image upload/display defects** across the eight mappings; fixture gates passed. Full connected native lifecycle certification for every module is still **not established**; previous Directory live evidence remains the only live complete lifecycle. Do not interpret fixture browser tests as live server upload/delivery certification.
- No SSR/prerender/crawler completion; client detail head only, static branded fallback retained.
- AI disabled/no live inference; quality/OCR/face region analysis remains deterministic/unknown, not actual AI detection.
- No physical orphan deletion, no cleanup scheduling or destructive cleanup run.
- Richer admin review history/manual crop-adjust workflow and broad legacy lint cleanup remain outside scope.
- Existing approved logos lacking new social variants are not rewritten; reviewer can reprepare an asset separately, otherwise metadata safely falls back.
- No real content modified; frontend unpublished. Backend functions/migrations deployed as listed.

Preview routes: `/`, `/directory`, `/directory/fixture`, `/marketplace/listing/:id/:slug`, `/news/:category/:slug`, `/reels/:slug`, `/videos/:id`, `/events/:slug`, `/jobs/:slug`, `/deals/:slug`, `/deals/submit`. Fixture IDs/slug exist only in intercepted browser tests, not connected inventory.

Prior H5 disclosure retained: three temporary H5 verification events were written and deleted before H5 corrections. This pass did not enable ingestion or write discovery events.

Revision observed before documentation closeout: `11ec67d703d0712d3d475b00df4fba971dcbd7a9`; final revision is managed automatically after this response, not manually committed.

## Metadata MIME micro-fix (requested base df25c14bc73cec29e64dbaa572f6e868cf078bf4)
- `useDocumentMeta` now derives og:image:type from the chosen image: media-delivery social_share is PNG; branded JPEG fallback is JPEG; safe legacy PNG/JPEG/WebP extensions are inferred case-insensitively without query/hash. Unknown types remove the tag, including stale tags after navigation. Pending media-asset references without an approved social variant correctly use the branded JPEG type.
- Added `src/test/documentMetaImageType.test.tsx`: **8 focused tests passed**; full suite **27 files / 258 tests passed**. Focused lint: **0 errors**, two pre-existing head-manager dependency warnings retained without unrelated cleanup.
- Available harness preview signal: **build OK 2026-11-06 02:36:12 UTC**. No separate TypeScript signal was available; no manual build/typecheck run. Metadata navigation was verified through rendered hook tests, not crawler/SSR verification.
- Frontend unpublished; AI remains off. No backend calls, migrations, function deployments, or real-data changes in this micro-fix.
