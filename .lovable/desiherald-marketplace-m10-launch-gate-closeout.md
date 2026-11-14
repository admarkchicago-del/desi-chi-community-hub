# Desi Herald Marketplace — M10 Closeout

## Production Launch Gate, Operational Readiness & Go-Live Controls

M10 adds no new marketplace features. It adds the single authority that decides
whether Marketplace is open, and the controls to stop it without a deploy.

### Launch authority (server-side)

`marketplace_launch_settings` (singleton) holds:

| Field | Meaning |
| --- | --- |
| `state` | `development` → `internal_testing` → `pilot` → `live`, plus `paused` |
| `submissions_enabled` | sellers may submit listings for review (staff never blocked) |
| `inquiries_enabled` | buyers may contact sellers |
| `checkout_enabled` | sellers may purchase promotions |
| `live_billing_enabled` | real money vs test mode |
| `status_message` / `pause_reason` | public + internal messaging |
| `went_live_at` | stamped once, on first transition to `live` |

Helpers: `marketplace_public_enabled()`, `marketplace_action_allowed(action)`,
`marketplace_launch_status()` (anon-safe payload).

### Enforcement points (database, not UI)

- `marketplace_search` — returns nothing to non-staff while the state is not `pilot`/`live`.
- `marketplace_create_inquiry` — returns `code: 'paused'` when inquiries are off.
- `marketplace_reserve_promotion` — refuses reservations when checkout is off.
- `classifieds_guard_protected` — blocks non-staff submissions into the moderation
  queue when submissions are off; drafts still save.

A stale browser tab, a scripted client or a direct API call all hit the same gate.

### Operator controls

`/admin/marketplace?tab=launch`:

- state selector with confirmation (irreversible warning on **Go live**),
- four kill switches,
- 10-point readiness board (live inventory, taxonomy, stale moderation, expiry job
  health, reports, unanswered inquiries, media coverage, sellable markets, stuck
  reservations, analytics heartbeat) with blocking vs advisory checks.

RPCs: `admin_marketplace_set_launch_state`, `admin_marketplace_set_launch_switch`
(admin / super_admin only), `admin_marketplace_launch_readiness` (staff view).
Every state and switch change is written to `admin_audit_log` under module
`marketplace`, visible in the existing Audit trail tab.

### Least-privilege hardening

Revoked direct `INSERT/UPDATE/DELETE` from `anon` and `authenticated` on
`marketplace_promotions`, `marketplace_promotion_products`,
`marketplace_promotion_checkouts`, `marketplace_placement_inventory`,
`marketplace_events`, `marketplace_inquiries`, `marketplace_categories`, plus
notification and media tables where the client had more privilege than any policy
allowed. All writes now flow through the audited security-definer RPCs.

### Storefront behaviour

`MarketplaceLaunchNotice` renders an honest state: a "opening soon" panel for the
public, a staff-only "not public yet" banner, or a partial-pause note when only a
switch is off. `PromoteListingDialog` explains a paused checkout instead of
failing at Stripe.

### Current state — NOT LIVE

`state = development`. Marketplace is invisible to the public and no launch
switch was flipped. Going live is a deliberate admin action in the Launch tab.

### Verified

- Anonymous `marketplace_search` returns `[]` while gated; `marketplace_launch_status`
  is readable by anon and reports the closed state.
- Typecheck clean.
