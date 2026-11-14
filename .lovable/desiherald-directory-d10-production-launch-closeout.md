# Desi Herald — Business Directory
## Phase D10 Closeout: Production Launch, Live Billing Activation & Operational Control

Status: **Implemented and verified — live billing intentionally OFF, awaiting business approval**

D10 adds no new commercial product. It adds the approval gate, the environment
safety rails, the kill switches, the launch market scope, the support workflow
and the monitoring surface required to turn commerce on deliberately.

---

## 1. Launch gate

`directory_launch_settings` (singleton) is the only authority for whether the
directory sells anything:

| Switch | Ships as | Who can change it |
|---|---|---|
| `live_billing_enabled` | **false** | super admin only |
| `premium_checkout_enabled` | true | admin / super admin |
| `featured_checkout_enabled` | true | admin / super admin |
| `commercial_pause` | false | admin / super admin |
| `soft_launch_only` | true | admin / super admin |

`admin_set_launch_switch` refuses to enable live billing while **any required
checklist item is unapproved** or **any required live price is unmapped**.
Provider credentials existing is explicitly *not* treated as commercial
approval.

## 2. Approval checklist

`directory_launch_checklist` — 27 items (26 required) across Product approval,
Founding offers, Provider (live), Market scope, Customer surface,
Legal / business, Operations, Assurance and Final approval. Every status change
is written to `admin_audit_log` with the approver and timestamp. Nothing is
pre-approved; the gate starts at 0 of 26.

## 3. Environment separation and fail-closed pricing

`billing_authorize_checkout` now calls `directory_checkout_gate` before it
resolves a price, and resolves prices strictly within the requested
environment. Verified live: `directory_checkout_gate('premium','live')` returns
`allowed=false, "Paid plans are not open for purchase yet."` while
`('premium','test')` returns `allowed=true`. A missing live price raises rather
than substituting a test price.

## 4. Market scope

`directory_commercial_markets` records which cities are actually open for
selling — deliberately narrower than the cities the directory supports.
`admin_market_readiness` scores each City × Category from 30 days of production
activity (supply, claims, searches, zero-result searches, profile views,
customer actions, leads) alongside Featured capacity, and gives an honest
verdict: Too thin / No demand yet / Watch / Ready. Activation stays a human
action.

## 5. Monitoring

`admin_launch_health` composes one operational picture: payment failures, grace,
failed provider events, reconciliation issues, missing live prices, Featured
inventory (including *expired but still flagged* and *paid without placement*),
analytics ingestion stall, claim backlog and support load.
`admin_webhook_failures` surfaces failed provider events with the affected
business — they are never auto-deleted.

## 6. Support operations

`directory_support_tickets` plus `admin_support_queue` /
`admin_create_support_ticket` / `admin_update_support_ticket` cover billing,
failed payment, cancellation, plan, Featured, claim, ownership, analytics and
service recovery. `admin_billing_support_view` returns one business's
subscriptions, entitlements, overrides, campaigns, founding status,
reconciliation issues and tickets in a single read.

## 7. Baseline and targets

`admin_record_launch_baseline` captures a real pre-launch measurement snapshot;
`directory_launch_targets` holds configurable supply / commercial / retention /
sales / marketplace goals, all seeded at zero. `admin_launch_report` compares
current activity to the recorded baseline. No history is manufactured.

## 8. Customer surface

`owner_checkout_availability` lets the owner portal read the gate, so a business
never sees a purchase button that cannot complete — it sees the actual reason
(not open yet, paused, or product unavailable). Existing paid access is never
revoked by a switch.

## 9. UI delivered

`/admin/launch` (`AdminLaunchControl.tsx`), sidebar entry **Launch Control**:

- **Readiness & controls** — gate summary, outstanding blockers, the five
  switches, and the full approval checklist grouped by category.
- **Live price book** — test vs live side by side with a required-live verdict.
- **Market scope** — readiness table with per-city open/close.
- **Monitoring** — billing, Featured, marketplace/analytics and queue signals,
  each with why it matters, plus failed provider events.
- **Targets & baseline** — baseline capture and target editing.
- **Support queue** — log, triage and resolve commercial requests.

## 10. Verification (this environment)

- Page loaded as staff: "Live billing is OFF — no real money can be taken",
  0 of 26 approvals, live price book incomplete, all 26 blockers listed.
- Checkout gate returns the correct allow/deny per environment (query above).
- Current measured state: 14 published listings, 5 claimed, 1 Premium active
  (test), 0 Featured campaigns, no baseline recorded yet.
- TypeScript clean (`tsgo --noEmit`); no new console errors.

## 11. Remaining before real money

These are business/operational actions, not code:

1. Approve the 26 required checklist items (pricing, founding offers, legal
   terms, disclosures, RBAC review, support staffing).
2. Create the LIVE provider catalogue and map every required live price.
3. Confirm the LIVE webhook endpoint and secrets, then reconcile against live
   provider state.
4. Open the initial commercial cities and Featured markets.
5. Capture the pre-launch baseline.
6. Run the authorised production smoke test.
7. Super admin flips **Live billing** — the database will refuse until 1–6 hold.
