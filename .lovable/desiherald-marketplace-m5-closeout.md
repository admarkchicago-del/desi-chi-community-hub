# Desi Herald Marketplace — M5 Closeout
Admin, Moderation & Trust Operations

## What shipped

### Canonical admin surface
- `/admin/marketplace` is now **Marketplace Operations** (`src/pages/admin/AdminMarketplaceCenter.tsx`), a single tabbed console:
  Overview · Listings · Reports · Sellers · Inquiries · Taxonomy · Audit trail. Tab state is URL-driven (`?tab=`).
- The legacy, unrouted `src/pages/AdminMarketplace.tsx` was deleted. The M1 listings console
  (`AdminMarketplaceNew.tsx`) is retained as the Listings tab — no duplicate moderation paths remain.

### Server-authoritative operations (all SECURITY DEFINER, RBAC-checked, audited)
| Function | Purpose | Permission |
|---|---|---|
| `marketplace_admin_overview()` | Ops KPIs (pending, reports, inquiries, sellers, spam, expiring) | `view` |
| `marketplace_resolve_report(report, action, note, listing_action)` | Uphold / dismiss / cancel a report, optionally actioning the listing in the same step | `review` |
| `marketplace_resolve_listing_reports(listing, action, note)` | Bulk-resolve every open report on a listing | `review` |
| `marketplace_reset_report_count(listing)` | Clear the flag counter (guard bypass scoped to the call) | `review` |
| `marketplace_set_seller_trust(user, badge, identity, business, note)` | Trust badge + verification flags | `review` |

`classified_reports` gained `resolution_note`. `EXECUTE` is revoked from `anon` on all five functions;
each also re-checks `marketplace_permission(auth.uid(), …)` and writes `admin_audit_log` with `module = 'marketplace'`.

### Operator workflows
- **Overview** — KPI grid plus a "What needs attention" list that deep-links into the queue that owns each item.
- **Reports** — status-filtered trust & safety queue with a review drawer (reason, reporter, details, flag count),
  resolution note, optional listing action (reject / suspend / spam / restore), bulk uphold/dismiss, and
  "clear all flags on this listing".
- **Sellers** — seller roster with listings / inquiries / flag rollups, pending verification requests banner,
  and staff-only trust badge + identity/business verification toggles.
- **Inquiries** — read-only oversight of buyer→seller contact with response state (unread / read / replied).
  Status transitions remain seller-owned (M4 boundary preserved).
- **Taxonomy** — canonical category tree with parent, slug, active-listing counts, SEO completeness and a live toggle.
- **Audit trail** — the Marketplace slice of `admin_audit_log`, searchable and exportable.

## Boundaries preserved
- Sellers still cannot write status, featured or trust columns; all staff mutations route through RPCs.
- Directory leads/CRM remain untouched — Marketplace reports and inquiries stay in their own tables.
- Public read paths and `marketplace_search` were not modified.

## Verification
- `tsgo --noEmit` clean.
- Playwright pass over all seven tabs as an authenticated admin: every tab renders, no new console errors
  (only pre-existing React `forwardRef` warnings from the shared shell).
