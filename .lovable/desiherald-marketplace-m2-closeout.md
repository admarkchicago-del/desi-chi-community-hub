# Desi Herald Marketplace — M2 Closeout
## Listing Lifecycle & Seller Workspace

## 1. Canonical seller surface
- `/dashboard/marketplace` is the single seller workspace (live Supabase data).
- `/marketplace/dashboard` now 301-style redirects (client `<Navigate replace>`) to it; the legacy
  `SellerDashboard.tsx` page was deleted.
- `/dashboard/marketplace/:id` is the listing editor (own listings only, scoped by RLS).
- `/marketplace/new` remains the public entry point and renders the same shared form.

## 2. Shared listing form
`src/components/marketplace/ListingForm.tsx` powers create and edit:
- Save draft / Save changes, Submit for review, Preview — sticky footer, always reachable.
- Preview (`ListingPreview.tsx`) renders unsaved form state; it is seller-only and never public.
- Business selector lists only directory businesses the user owns; the DB re-checks with
  `can_act_for_business`, so the client list is convenience, not authority.
- Live listings show an explicit warning that material edits re-open moderation.

## 3. Lifecycle rules (database-enforced)
Migration `20260809184642`:
- `classifieds_guard_protected` now flips `active`/`sold` back to `pending` (and stamps
  `submitted_at`) whenever a seller changes a material field: title, description, category,
  subcategory, listing_type, condition, images, business_id, or any contact field.
  Price, negotiable/urgent flags, tags and location remain live-editable.
- New `classifieds_guard_delete` trigger: sellers may hard-delete only `draft` rows; everything
  else must be archived, preserving moderation and commercial history.
- Table-level SELECT for `authenticated` was replaced by an explicit column grant that excludes
  `moderation_notes`; sellers only ever see `moderation_reason`.

## 4. Seller actions exposed
draft → submit / delete · pending → withdraw · active → mark sold / archive ·
sold → archive · rejected & expired → fix & resubmit · archived → restore.
All are plain status updates; the M1 trigger is the authority and rejects anything else.

## 5. Verification
- Material-edit rule proved against a non-staff seller row: `active` → `pending` on title change
  (row restored afterwards).
- PostgREST probes as an authenticated user: `moderation_notes` read → 403; `moderation_reason`
  read → 200; delete of a non-draft → rejected.
- Browser E2E (Playwright, signed-in session): post → preview → save draft → workspace shows the
  draft with correct per-status actions → editor opens for the saved row.
- `bunx vitest run` → 16/16 pass. Typecheck clean.

## 6. Follow-ups (M3 candidates)
- Buyer↔seller messaging is still not wired (audit finding remains open).
- Automated expiry job for `active` listings past `expires_at`.
- Multi-image upload via storage instead of a single cover-image URL.
