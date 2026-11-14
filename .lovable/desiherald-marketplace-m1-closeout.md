# Desi Herald — Marketplace M1 Closeout
## Model, Boundary & Security Hardening

Status: **COMPLETE / VERIFIED**
Scope: `classifieds_listings`, `seller_profiles`, Marketplace admin surfaces, seller posting flow.
Source of findings: `.lovable/desiherald-marketplace-activation-readiness-audit.md`

---

## 1. Canonical model

Listing state is now a **single publishing dimension**. Commercial and trust attributes are separate,
authority-owned columns and are never encoded into `status`.

| Dimension | Owner | Columns |
|---|---|---|
| Publishing status | seller (limited) + staff | `status` |
| Moderation record | staff / system | `submitted_at`, `published_at`, `moderated_at`, `moderated_by`, `moderation_reason`, `moderation_notes` |
| Commercial placement | staff / billing | `is_featured`, `featured_tier`, `featured_starts_at`, `featured_ends_at`, `featured_source` |
| Trust / verification | staff / system | `seller_profiles.identity_verified`, `email_verified`, `phone_verified`, `business_verified`, `badge`, `rating`, `listings_count` |
| Engagement counters | system | `views_count`, `inquiry_count`, `report_count` |

Enum `classified_status`: `draft, pending, active, sold, expired, rejected, suspended, spam, archived` (+ legacy `removed`).
Public visibility = `active` or `sold` only.

Client mirror of the model: `src/lib/marketplace/status.ts` (unit-tested).

## 2. Authority boundary

- **Column privileges**: `authenticated` holds `UPDATE` only on seller-safe columns of
  `classifieds_listings` and `seller_profiles`. Featured, verification, counters, and moderation
  columns are not grantable by sellers at all.
- **Trigger `classifieds_guard_protected`**: reverts protected columns on any seller write, enforces
  the seller transition table (no self-publish, no self-restore from `suspended`/`spam`), stamps
  `submitted_at`/`published_at`, and applies **rate limits (5/hour, 20/day per user)**.
- **Business linkage**: `business_id` may only reference a Directory business the user owns
  (`businesses.owner_id`) or holds an approved claim for (`business_claims.status = 'approved'`),
  validated by `can_act_for_business`.
- **Staff RPCs** (SECURITY DEFINER, `authenticated`-only, RBAC-checked, audit-logged):
  - `marketplace_moderate_listing(_listing_id, _action, _reason)` — approve / reject / suspend / spam / restore / archive / expire
  - `marketplace_set_featured(_listing_id, _featured, _tier, _starts_at, _ends_at, _source)`
  - RBAC helpers: `marketplace_permission`, `marketplace_is_staff` (revoked from `anon`)

## 3. Application changes

| File | Change |
|---|---|
| `src/lib/marketplace/status.ts` | Canonical lifecycle, public statuses, seller transition table |
| `src/lib/marketplace/moderation.ts` | Typed wrappers for the two authority RPCs + status→action map |
| `src/pages/PostClassified.tsx` | Seller submits as `pending`; copy and CTA now say "Submit for review" |
| `src/components/admin/ModuleManager.tsx` | New `setStatusOverride` / `toggleFeatureOverride` hooks for authority-owned modules |
| `src/pages/admin/AdminMarketplaceNew.tsx` | Status + featured routed through RPCs; bulk Approve / Reject / Mark spam |
| `src/pages/AdminMarketplace.tsx` | Legacy admin screen's single and bulk moderation routed through RPCs |

## 4. Verification

**Security suite (live REST, 2 provisioned users):** 24/24 PASS — tenant isolation, cross-seller
writes, status spoofing, featured spoofing, verification-badge spoofing, business-id spoofing,
counter tampering, rate limits, anon write attempts.

**Lifecycle suite (`/tmp/mp/final.py`):** 9/9 PASS
- draft creation, draft not public
- seller submit → `pending`, still not public
- staff approve → `active` + `published_at` set, becomes public
- seller marks `sold`
- staff suspend → leaves public view
- both moderation actions present in `admin_audit_log` (`module = 'marketplace'`)

**Unit tests:** `src/lib/marketplace/__tests__/status.test.ts` — 5/5 PASS
(no seller self-publish path, public statuses locked to `active`/`sold`, status carries no commercial state).

**Typecheck:** clean. **Security linter:** 191 project-wide warnings, all pre-existing and unrelated
(extensions in public, legacy SECURITY DEFINER functions from earlier phases); Marketplace added none.

## 5. Data state

- 22 existing listings remain `active`; `published_at` backfilled from `created_at`.
- All temporary test accounts, roles, profiles, businesses, and listings removed.

## 6. Known follow-ups (out of M1 scope)

- Buyer↔seller contact path still broken (M2 — Contact & Inquiry).
- No automated expiry job for `expires_at` (M2).
- Marketplace SEO, analytics, and taxonomy consolidation with Directory (M3+).
- Three competing "featured" mechanics remain conceptually — M1 made them authority-safe but did not
  merge them into the Directory billing entitlement model.
