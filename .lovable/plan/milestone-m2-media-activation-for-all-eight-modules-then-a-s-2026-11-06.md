# Milestone M2 — Media activation for all eight modules, then a safe AI shadow release

Base: `f6564d7`. This turn only plans. Nothing was edited, deployed or changed.

## 1. Where things stand now (checked this turn)

| Area | Current state | Gap |
|---|---|---|
| Versioned upload/attach, eight roles | Built; tested against fixtures (27 files / 258 tests) | The only live end-to-end run was the Directory cover. The other seven, plus the Directory logo, have never run live |
| Admin review | Prepare/approve/reject, recommendation Accept/Adjust/Ignore/Reject | No review history. "Adjust" only means "full image", so there is no manual crop editor |
| Media Director | Deterministic only. `RecommendationSchema` pins `provider:'deterministic'`, `model:'none'`, `mode:'contain'` | No provider interface in code. **No stored global or per-module AI flags exist** (none in migrations, none in the function), even though the closeout says "flags OFF" |
| Video poster selection | Not implemented | Needed for Reels/TV |
| Sharing metadata | Client-side only (`useDocumentMeta`); static `sitemap.xml`; `desiherald-share.jpg` fallback | Crawlers get no per-detail metadata and nothing is prerendered |
| Orphan cleanup | Service-only dry run; no schedule | Physical deletion deferred |
| Old approved logos | No social_share variant | They fall back safely; reprocessing needs to be planned |

### Stale or contradictory roadmap items
1. **Public desktop typography**: both boxes are unchecked, but the work shipped (277 tests, commit `29ec1b1`). `.lovable/desktop-typography-closeout.md` **does not exist**, even though the typography brief required it. That means box 1 should be checked and box 2 stays open until the closeout is written.
2. The H3 section contains media items (Home-to-Directory, Shared media, Media Director, Sharing). They belong under the media milestone.
3. "Shared media (partial…)" is out of date. Representative upload is fixture-complete for all eight modules, and only live certification is missing. It should be reworded, not checked.
4. "Media Director (flags OFF…)" describes flags that don't exist. Correct the wording to "deterministic, no flags yet".
5. The `media-director` startup-crash finding was confirmed stale last turn. It is not on the roadmap and needs no item.

## 2. Phase M2A — Live lifecycle certification for each module

Lifecycle per module: owner draft → upload → attach → submit → prepare → approve → public card / detail / Home / search render → social_share in the page head → replacement upload (old stays visible) → reject replacement (old stays) → unpublish → delivery 404.

Each module has two evidence tracks:
- **F (isolated fixtures, can run now):** PostgreSQL fixture chain plus jsdom/Playwright with requests intercepted at the network boundary.
- **L (connected, needs approval):** a dedicated QA test account plus synthetic records with `is_test`/QA markers, cleaned up through the existing `qa-*` cleanup pattern. Allowed only after the user approves synthetic writes.

| Module | Role | Native gate the L track must pass | F additions |
|---|---|---|---|
| Directory | logo + cover | Owner/claim | Logo live processing: logo_square + social_share |
| Marketplace | primary | Draft listing, then moderation | New-draft ensure-ID path |
| News | cover | Contributor submit, then editor | Resize/crop only, never generative |
| Reels | poster | ensure-draft; video stays native | Poster on Home rail |
| TV | thumbnail | Step-2 attach, then provider sync | Watch page, rail, hero |
| Events | poster | Organizer provisioning | Contain-only share image |
| Jobs | employer logo | Employer qualifying supply | Logo-only share image |
| Deals | cover | Business + `deals_submit` / `admin_deals_approve` | Already covered; L needed |

Acceptance for each module: every lifecycle step leaves recorded evidence (SQL read-back, delivery HTTP status/MIME/bytes, screenshots at 1280 and 390), no cross-owner access, publication is guarded, native counters are unchanged, and the synthetic record ends cleaned up or unpublished.

## 3. Phase M2B — AI analysis in shadow mode (works with any provider)

- **Flags:** a new `media_ai_settings_v1` table for global + per-module + per-feature settings. Default OFF, writable only by the service role, read-only for staff. A missing row means OFF.
- **Provider interface:** `analyzeImage`, `inspectQuality`, `detectTextRegions`, `suggestCrop`, `moderateImage`, `suggestAltText`, `selectVideoPoster`. Ships with a `deterministic` adapter and a `mock` adapter (tests only).
- **Recommendation schema v2:** an additive `schema_version:2` that allows a provider/model enum, `mode` set to contain/crop/manual, a confidence band, cost, and latency. v1 rows stay valid.
- **Confidence bands:** high means preselected with a preview; medium needs confirmation; low falls back to contain/manual; unsafe goes to moderation. Manual framing always wins, and accepting a recommendation never approves anything.
- **Policy limits enforced on the server:** never generative for logos, News, or Marketplace; OCR-protected regions for Events and Deals; no face identification or sensitive-trait inference; text read from images is treated as untrusted.
- **Audit:** `media_ai_runs_v1` records provider, model, version, latency, estimated cost, outcome, and the editor's decision.
- **Video poster:** frame candidates come from existing provider thumbnails or a client-extracted frame. No server-side video decoding.
- **Approval needed before any live call:** (a) choose the provider, recommended Lovable AI Gateway with a Gemini vision model and no user key; (b) a cost cap per day; (c) a service-only flag flip for one module in shadow mode; (d) a privacy statement approving that originals are sent to the provider. Until all four are approved, only the mock and deterministic adapters run.

## 4. Phase M2C — Metadata that crawlers can see

Recommended approach: an edge function `share-meta` (`/s/:module/:slug`) that rechecks canonical eligibility and returns minimal HTML with OG/Twitter tags, canonical, and the approved social_share URL, then redirects people to the app page. A dynamic sitemap comes from the same eligibility sources. Full SSR or a TanStack migration is the alternative, but it's larger and not recommended now.
- Detail pages advertise the `/s/` URL in share actions. Crawlers that read the site's own URLs still need hosting-level prerender, which stays a documented limitation.
- Verification uses fixture-backed `curl` against the function in local or test mode only. **No deployment** until approved; the effect on the published site is verified only after an approved publish.

## 5. Ordered work packets (each can ship on its own)

| # | Packet | Needs | Gate | Rollback |
|---|---|---|---|---|
| **P0** | Documentation reconciliation + F-track certification harness | Nothing | Roadmap fixed, typography closeout written, per-module F lifecycle tests green | Docs/tests only |
| P1 | AI flags table + provider interface + mock adapter + schema v2 | One migration (approval to apply) | Flags default OFF; tests show no network call unless flag + provider are set | Flag OFF / `deterministic` fallback |
| P2 | Admin review history + manual crop editor | P1 | Manual override beats AI in tests | Hide via flag |
| P3 | L-track certification per module | QA account + approval for synthetic writes | Matrix in §2 is all green | Cleanup function; unpublish |
| P4 | Reprocess old logo social variants (dry run, then batch) | Approval | Version-checked; no change to attached assets | Old variants kept |
| P5 | `share-meta` + dynamic sitemap | Deploy approval | Curl shows eligible-only tags; ineligible returns 404 | Delete function; client meta still works |
| P6 | Live AI shadow for one module | §3 approvals | Cost cap and latency recorded; no decision taken automatically | Flag OFF, immediately |

Kill switches: AI global/module/feature flags (service only); `media-director` deterministic fallback on any provider error; disabling `share-meta` leaves client-side metadata in place; cleanup stays dry-run unless explicitly executed.

Security/privacy constants: originals stay private; only approved eligible variants are delivered; upload permission never grants publication; no staff bypass in public lookups; pinned `search_path` on SECURITY DEFINER functions; no PII in AI audit; real content is never modified.

Test matrix (all eight modules × these checks): upload format/size, attach ownership, cross-owner denial, pending stays private, approval guard, replacement preservation, attached-only render, social_share selection, contain policy, AI-off no-network, mock-provider band routing, manual override, stale-version denial, crawler tag eligibility (P5).

Evidence artifacts: `.lovable/media-m2a-certification.md` (matrix + SQL read-backs + screenshot list), `.lovable/media-m2b-shadow.md`, `.lovable/media-m2c-share-meta.md`, and test files `src/test/mediaLifecycle<Module>.test.ts(x)`.

## 6. Recommended first build packet: **P0**

What it delivers, with no credentials, paid calls, data changes, or deployment:
1. Fix the roadmap: check typography box 1, move the media items out of H3, reword the stale lines, and add M2A/B/C items.
2. Write `.lovable/desktop-typography-closeout.md` from the existing commit evidence, clearly marking anything not re-measured.
3. Add `mediaLifecycle.sql` fixture tests: the full lifecycle for each of the eight modules in the isolated PostgreSQL chain (upload row → attach → submit through each native predicate → prepare-equivalent variant rows → approve → public lookup → replacement pending/rejected → unpublish → lookup empty).
4. Add Playwright fixture scripts that walk every module through card → detail → head at 1280/390, saved as repeatable evidence.
5. Write `.lovable/media-m2a-certification.md` with the F column filled and the L column marked "awaiting QA account approval".

P0 acceptance: full suite green with exact counts, preview build OK, and no writes to the connected database.
