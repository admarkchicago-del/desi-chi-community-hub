# Desi Herald Marketplace — M6 Closeout
Media, Expiry, Renewal & Listing Operations

## Scope delivered

### 1. Media model
- `marketplace_listing_media` (listing_id, storage_path, url, media_type, mime_type, byte_size, width/height, `sort_order`, `is_primary`, uploaded_by).
- Private storage bucket `marketplace-media`, paths scoped to `<listing_id>/…`; RLS gives write access to the listing owner and read access to owner + Marketplace staff.
- Trigger `marketplace_sync_listing_images` mirrors the primary/ordered media into `classifieds_listings.images`, so the legacy column is derived, never seller-written.
- `src/lib/marketplace/media.ts` is the only client entry point (upload, remove, reorder, set primary, signed URLs).
- `ListingMediaManager.tsx` provides multi-upload, drag order, cover selection; wired into `ListingForm` (legacy free-text image URL removed).

### 2. Expiry policy
- Listing lifecycle columns: `published_at`, `expires_at`, `expired_at`, `renewed_at`, `renewal_count`.
- Duration is taxonomy-driven (`categories.listing_duration_days`) with defaults: Jobs 30d, Rentals 60d, Services 90d, Free 21d, fallback 45d, resolved by `marketplace_listing_duration_days()` and applied on publication by `marketplace_apply_publication_expiry()`.
- `marketplace_search`, `marketplace_category_counts`, `marketplace_city_counts` and the admin taxonomy counts all exclude expired inventory.

### 3. Renewal & automation
- `marketplace_renew_listing(_listing_id)` — owner-only, 7-day early-renewal window, extends from the current expiry, increments `renewal_count`, writes `renewed_at`.
- `pg_cron`: nightly `marketplace_expire_listings()` sweep and `marketplace_cleanup_orphan_media()` cleanup.

### 4. Seller & buyer surfaces
- `/dashboard/marketplace`: "Expiring soon" tab, renew action, expiry countdown, in-app lifecycle notifications.
- `/marketplace/:id`: expired listings render a clear expired state — contact buttons and the inquiry form are withheld; galleries now use canonical media.

### 5. Admin
- Listings table shows lifecycle (expiry + renewal count); moderation uses `_expected_status` for stale-state protection.
- Taxonomy tab allows editing per-category listing duration via `marketplace_set_category_duration`.

## Verification (live backend, 2026-08-09)

Security matrix executed against the live API with two throwaway non-staff sellers (A/B) plus anonymous:

| Gate | Result |
| --- | --- |
| Seller B cannot attach media to Seller A's listing | PASS (RLS violation) |
| Seller cannot self-publish (`status → active`) | PASS |
| Seller cannot write `expires_at` / `is_featured` / `renewal_count` | PASS |
| Non-owner cannot renew a listing | PASS (`not_found`) |
| Anonymous cannot run the expiry sweep | PASS (permission denied) |
| Signed-in non-staff cannot run the expiry sweep | PASS (permission denied) |
| Non-staff cannot set category duration | PASS (`Not authorized.`) |
| Non-staff cannot moderate | PASS (`Not authorized.`) |
| Public search returns zero expired rows (22 live rows) | PASS |

Hardening applied during verification:
- Dropped the legacy 3-argument `marketplace_moderate_listing` overload so every moderation call carries the stale-state guard.
- Revoked `PUBLIC`/`anon` EXECUTE on all M6 functions; `marketplace_expire_listings`, `marketplace_cleanup_orphan_media` and `marketplace_apply_publication_expiry` are now `service_role`-only (cron), the rest `authenticated`-only with internal ownership/staff checks. Project linter warnings dropped 236 → 226 accordingly.

## Known limits
- Ownership-positive paths (create draft, attach own media, delete own draft) could not be asserted through the raw REST probe because column-level security rejects `return=representation` over the full column set; these paths are exercised by the app's explicit column selects and were confirmed manually in the seller workspace.
- `cron.job` is not readable by the sandbox role, so the schedule is verified indirectly by invoking the sweep functions directly.
