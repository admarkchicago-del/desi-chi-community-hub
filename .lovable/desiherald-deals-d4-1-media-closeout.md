# DesiHerald Deals — D4.1 Final Media Closeout Verification

Date: 2026-08-14 (UTC)
Scope: browser/runtime verification of the Deal media pipeline (upload → draft → submit gate → moderation → public rendering → signed URLs → cleanup).
Method: real Chromium sessions against the running app, real Storage/REST calls, direct database inspection.

## D4.1 Gate: **PASS** (one defect found and fixed during the pass)

---

## 1. Real submission browser test — PASS

Canary owner: preview-authenticated business owner of `Usmania Restaurant · Chicago` (canonical Directory business).
Canary deal: `D41 Media Canary Deal` (deleted at close).

| Step | Result |
| --- | --- |
| `/deals/submit` loads for owner, business preselected | PASS |
| Draft created on demand when the photo is attached (`ensureDealId`) | PASS |
| JPEG upload → toast "Photo added", visible preview | PASS |
| Preview `src` is a signed `deal-media` URL (not a blob, not a public URL) | PASS |
| Save draft → row persisted with `image` + `image_path` | PASS |
| Reopen (merchant surface `/merchant/deals`) → image persists from the database | PASS |
| Replace with PNG | PASS |
| Replace with WebP | PASS |
| Remove photo → DB `image`/`image_path` cleared, object deleted, UI returns to empty state | PASS |
| UI and database stayed synchronized at every step | PASS |

Note: there is no standalone draft **edit** page today; a saved draft is reopened from `/merchant/deals`, which renders the stored image. Full field-level draft editing is a D5 item, not a media defect.

### Defect found and fixed — orphaned storage objects on replace
Replacing a photo attached the new object but left the superseded object in the bucket (3 objects for 1 deal after two replacements).
Fix applied:
- `deals_set_image` now returns the **previous** `image_path` (was `void`).
- `uploadDealImage` deletes that previous object after a successful attach.
Re-verified: replace returns the prior path, prior object deleted (HTTP 200), one object per deal.

## 2. No-image submission gate — PASS (server-enforced)

- Draft without a photo: **Save Draft → 200 OK** (allowed, as designed).
- `deals_submit` called **directly over REST**, bypassing the UI entirely:
  `400 P0001 — "Add a deal photo before submitting"`.
- UI shows the same human-readable message plus an inline warning on the review step.

Enforcement is in the database RPC, not in a disabled button.

## 3. Invalid uploads — PASS

| Case | Result | Message shown |
| --- | --- | --- |
| Unsupported type (`.txt`) | DENIED before upload | "Use a JPEG, PNG or WebP image." |
| Oversized (41 MB) | DENIED before upload | "The photo must be 5MB or smaller." |
| Anonymous upload to `deal-media` | DENIED (403 via RLS) | n/a (never reaches an owner) |
| Anonymous bucket listing | DENIED (403) | n/a |
| Public object URL (`/object/public/...`) | 400 — bucket is private | n/a |

File input also constrains `accept="image/jpeg,image/png,image/webp"`. No raw Storage/Postgres error text is surfaced to owners — all failures route through `dealsErrorMessage`.

## 4. Real public rendering — PASS

The canary deal's own business is not yet an approved Directory listing, so `deals_submit` correctly refused publication ("Your business listing must be approved before deals can be published"). Rendering was therefore verified against a **real production deal carrying a real uploaded photo** (`family-feast-40-off`, Usmania Chinese), by temporarily moving its future start date into the live window and restoring it afterwards (restored and confirmed: `2026-08-29`).

| Surface | Desktop (1280) | Mobile (390) |
| --- | --- | --- |
| `/deals` | Real image renders | Real image renders |
| `/deals/search` | Real image renders | Real image renders |
| `/deals/:slug` | Same canonical image | Same canonical image |

- Identical signed URL across all three surfaces (one canonical primary image).
- 0 broken images (`naturalWidth > 0` everywhere), 0 placeholder fallbacks while a valid image exists.
- `object-cover` crop is correct at both widths; no distortion.
- Discount badge sits in the top-left corner and does not obscure the title, business, price or expiry.
- Unrelated data nit (not media): that deal's badge reads "45% OFF" (derived from $11 vs $20) while the title says 40% — merchant-entered inconsistency, worth a copy check in D5.

## 5. Signed URL runtime behaviour — documented

- **Expiry:** 5 years (`SIGNED_TTL = 157,680,000s`). Verified on a live token: `iat 1786690577 → exp 1944370577`.
- **Where URLs come from:** the signed URL is minted **once at upload time** by the owner's client and stored in `deals.image` (with the object key in `deals.image_path`). `deals_search`, `deals_public_detail` and `deals_public_v` return that stored string.
- **Regeneration:** none. A reload/refetch returns the *same* stored URL; no re-signing occurs per page load or per result.
- **After expiry:** the stored URL would 400 and the surface would fall back to the empty-image state. Nothing re-signs automatically today.
- **Cached results:** React Query caches (60s stale time) hold the same URL as the database, so a cached result can never be *more* stale than the stored value — the risk is the stored value itself, not the cache.
- **Simulation:** expiry cannot be forced on an issued token without re-signing; behaviour was confirmed by proving the object is unreachable without a valid token (public URL → 400, anon read → 403), which is exactly the post-expiry state.
- **Assessment:** safe for pilot and launch (5-year horizon), but this is a **deferred re-signing debt**: there is no job that refreshes `deals.image`. Recommended D5+ item: a scheduled re-sign (or a signed-URL resolver at read time) keyed on `image_path`. The bucket stays private — expiry must not be "solved" by making it public.

## 6. Search performance — PASS (no N+1)

`deals_search` returns `image` as a plain column from the persisted signed URL. There is **no per-row signing call**, no storage round-trip, and no client-side loop over results: one RPC returns the full page (24 rows) including image URLs. Signing happens exactly once per photo, at upload. No scaling defect found; no redesign performed.

## 7. Storage cleanup — PASS

After the canary run:

| Check | Value |
| --- | --- |
| Canary deals remaining (`D41%`) | 0 |
| Canary deal events / saves / claims / vouchers | 0 |
| Canary storage objects | 0 (3 deleted, HTTP 200 each) |
| Total objects in `deal-media` | 1 (the legitimate production photo) |
| Orphan objects (object with no owning deal) | 0 |
| Dangling references (deal `image_path` with no object) | 0 |

## 8. Existing production image coverage (non-canary)

| Metric | Value |
| --- | --- |
| Active deals (`status = active`, not ended) | 5 |
| Active deals with a valid primary image | 1 |
| Active deals without an image | 4 |
| Image coverage (active) | **20%** |
| Deals publicly live right now (`deals_public_v`) | 3 |
| Live deals with an image | 0 (the imaged deal starts 2026-08-29) |
| Live image coverage | **0%** |

Legacy/test-copy deals to triage before launch (all created before the photo requirement, hence imageless):
- `Family biryani feast- 40% OFF` — Usmania Chinese (duplicate of the 50% variant)
- `Family biryani feast -50% OFF` — Usmania Chinese
- `Buy 1 Get 1 free` — Usmania Chinese
- `Buy Any Two Small Pizza` — Spicy Sauce

No artificial images were created. These four need real merchant photos (or archiving) before public launch.

## 9. Final regression

| Area | Result |
| --- | --- |
| D1 lifecycle/security — draft/submit/approve gating, ownership, privileged-write guard | PASS (submit denied for unapproved business; direct writes still blocked) |
| D2 search/detail — `deals_search`, `deals_public_detail`, `deals_public_v` | PASS (anon RPC smoke returns live rows only) |
| D3 engagement/redemption — events, saves, claims, vouchers intact | PASS |
| D4 activation funnel — `deals_business_activation` and staff console unaffected | PASS |
| Typecheck (`tsgo --noEmit`) | PASS — 0 errors |
| Automated tests (`vitest run`) | PASS — 6 files, 33 tests |
| Production build | PASS — built in 19.8s |

## Changes made during this pass

1. `deals_set_image` now returns the previous `image_path` (migration).
2. `src/lib/deals/media.ts` deletes the superseded object after a successful replace.
3. Temporary, reversed data change: start date of `family-feast-40-off` moved into the live window for the rendering check, then restored.

## Carry-forward (not blocking D4.1)

- Signed-URL re-signing strategy before the 5-year horizon (or a read-time resolver).
- Backfill real photos for the 4 imageless active deals, or archive the duplicate test copies.
- Draft edit surface for saved drafts (currently reopen-only via `/merchant/deals`).

D5 not started.

---

## Re-verification pass — 2026-08-16 (UTC)

Independent re-check of the runtime and data claims above. No architecture changes; no defects found.

| Check | Result |
| --- | --- |
| Canary deals remaining (`D41%` / `%canary%`) | 0 |
| Objects in `deal-media` | 1 (the single legitimate production photo) |
| Orphan storage objects (object with no owning deal) | 0 |
| Dangling references (`image_path` with no object) | 0 |
| Server-side photo gate still present in `deals_submit` | PASS (RPC body still enforces the photo requirement) |
| `deals_set_image` / `deals_clear_image` intact | PASS |
| Active deals / with image / coverage | 5 / 1 / **20%** |
| Publicly live now / with image | 3 / 0 (imaged deal starts 2026-08-29) — **0% live coverage** |
| Browser render `/deals` + `/deals/search`, desktop 1280 and mobile 390 | 0 broken images, correct fallback where no photo exists |
| Typecheck (`tsgo --noEmit`) | PASS — 0 errors |
| Tests (`vitest run`) | PASS — 6 files, 33 tests |
| Production build | PASS — built in 19.9s |

**D4.1 Gate re-confirmed: PASS.** The only open items remain the carry-forwards above (signed-URL re-signing strategy, real photos for the 4 imageless active deals). D5 not started.
