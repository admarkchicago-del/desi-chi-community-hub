# Desi Herald Marketplace — M3 Completion Verification & Closeout Audit

Status: **PASS (with fixes applied during verification)**

## 1. Taxonomy
- 9 canonical categories / 39 subcategories active in `marketplace_categories`.
- All active listings carry `category_id` + `subcategory_id`; `classifieds_guard_taxonomy` rejects mismatched parent/child.
- Legacy free-text `category` / `subcategory` columns are no longer read anywhere in the UI.
  - Fixed `ClassifiedListing.tsx` to resolve labels from canonical IDs.
  - Fixed `SmartRecommendations.tsx` to route through `marketplace_search`.

## 2. Search pipeline is backend-authoritative
- Every discovery surface now calls `marketplace_search` (or `marketplace_city_counts`):
  Browse, category pages, home strips (Just Posted / Featured), recommendation strips.
- Removed hard-coded "Popular in Your Area" counts — replaced with live `marketplace_city_counts`.
- Removed duplicate "trending" strip and dead code `BrowseNearYou.tsx`, `AdvancedFilters.tsx`.
- `_featured_only` added to the client search contract.

## 3. Security & leakage (anonymous probes)
| Probe | Result |
|---|---|
| `draft/pending/rejected/suspended/archived/spam` fixtures via `marketplace_search` | 0 rows |
| Same fixtures via direct REST read | 0 rows |
| `contact_email` | permission denied |
| `moderation_notes`, `moderated_by`, `report_count` | permission denied |
| `id,title,category_id,subcategory_id,zip,location_mode,status` | allowed (needed by detail page) |

### Defect found and fixed
The listing SELECT policy called `marketplace_is_staff()`, which `anon` may not execute — so **signed-out visitors could not read any listing** (public detail pages and direct-table reads all failed with `42501`). Added `marketplace_viewer_is_staff()` (returns false when there is no session, execute granted to `anon`) and rewrote the policy. Public reads verified working; all leakage probes still denied.

## 4. Filters
Keyword (case-insensitive, FTS), category, subcategory, city/state, combined filters, sorting and pagination all verified against the live RPC.

## 5. Mobile / UI regressions fixed
- Marketplace hero title overflowed the viewport → responsive sizing, no horizontal overflow.
- Hero `h1` rendered dark-on-dark (invisible) → explicit `text-secondary-foreground`.
- Duplicate search bars on mobile → hero search is desktop-only; mobile uses the browse bar.

## 6. Tests
- `bunx vitest run`: 16/16 pass.
- TypeScript: clean.
- Playwright (desktop 1280 + mobile 390): marketplace home and listing detail render for anonymous visitors, no app errors.

## 7. Cleanup
All temporary fixture rows deleted (verified count = 0).
