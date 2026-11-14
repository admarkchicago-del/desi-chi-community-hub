# Marketplace M10.4 — Pilot Supply Activation & Inventory Readiness

State at end of phase: **internal_testing**, public gate enforced, paid Featured off, live billing off.
No launch state was changed during M10.4.

## Executive summary

The Marketplace machinery is ready for a controlled pilot. The supply is not.
M10.4 did not add product surface area; it built the honest measurement layer that decides
whether a pilot may open, classified every genuine listing for pilot quality, and fixed one
real analytics defect discovered while measuring demand.

Current genuine supply is **3 real sellers, 2 active listings** against targets of 15 sellers
and 25 active listings. Electronics has 1 quality listing, Furniture has 0. Chicago metro holds
all real inventory but is far below browsable density. Verdict: **remain in internal testing.**

## 1. Current state confirmation (PASS)

| Check | Result |
| --- | --- |
| Marketplace state `internal_testing` | PASS |
| Featured checkout OFF | PASS |
| Live billing OFF | PASS |
| Guest inquiries OFF | PASS |
| Seed/test inventory excluded from supply | PASS — 21 seed listings excluded |
| Seed/test excluded from analytics | PASS — seed events dropped at ingest |
| Anonymous raw table reads blocked | PASS — listings, sellers, media, inquiries, events all 42501 |
| Authenticated seller workflow | PASS — seller workspace, drafts, submit, renew all functional |

Additional hardening this phase: `marketplace_inquiries` and `marketplace_events` previously
returned an empty array to anonymous callers (row rules blocked them, but the tables were still
reachable). Anonymous read privileges are now revoked outright.

## 2. Definitions adopted

**Real pilot seller.** A seller profile labelled `real`, or an account that has published genuine
(non-seed) inventory without completing a profile. Accounts labelled `seed`, `demo` or `internal`
never count, and neither does any listing flagged `is_test`.

**Real active listing.** Genuine, approved, `active`, not seed/test, not expired, suspended,
archived or spam, owned by a real seller. Counted towards pilot density only after passing the
quality gate below.

**Activated seller.** A real seller with at least one active listing. Currently 2 of 3.

## 3. Listing quality gate

`admin_marketplace_supply_board()` classifies every genuine active listing as
**READY**, **NEEDS SELLER CORRECTION** or **NOT SUITABLE** using transparent rules — no score,
no subjective rating, never shown to buyers:

- thin description (under 40 characters)
- no photos
- no category, no location, no price on a for-sale listing
- unclear title (under 6 characters)
- possible duplicate (same seller, same title, second occurrence onward)

Not suitable = duplicate, unclear title, or both no photos and a thin description.
Anything else with an issue needs seller correction.

Current: **2 READY, 0 needing correction, 0 not suitable.** Both real listings have a photo,
a price, a Chicago location and a usable description. No duplicates detected.

## 4. Real seller cohort and activation funnel

| Stage | Count |
| --- | --- |
| Recruited (real) | 3 |
| Started a listing | 2 |
| Submitted | 2 |
| Approved | 2 |
| Active | 2 |
| Blocked | 0 |

Activation rate: **2 / 3**. Largest drop-off: recruited → started (one account has never opened
the listing form). That is seller behaviour, not a product defect — nothing in the flow blocked
them, and the journey was proven end to end in M10.3.

Cohort table columns in the admin console: seller, type (individual / directory business),
location, started, submitted, active, inquiry-ready, derived status
(no listing yet → drafting → awaiting review → publishing). No CRM fields were added.

## 5. Real inventory

| Metric | Value |
| --- | --- |
| Real active listings | 2 |
| Quality-passing active listings | 2 |
| Pending review | 0 |
| Rejected / awaiting correction | 0 |
| Seed listings excluded | 21 |

By category: Electronics 1, Other 1.
By city: Chicago, IL 2. Nothing outside the metro.

## 6. Pilot category status

| Category | Real sellers | Quality active | Target | Status |
| --- | --- | --- | --- | --- |
| Electronics | 1 | 1 | ~10 | NOT READY |
| Furniture | 0 | 0 | ~10 | NOT READY |

Both categories exist and are active in the M3 taxonomy with full subcategory depth
(Electronics: phones, computers, TVs, audio, gaming; Furniture: sofa, beds, dining, storage, decor).
No additional categories were activated. The density target (~10) is stored as an editable
readiness threshold in launch settings, not hard-coded into the listing lifecycle.

## 7. Pilot geography — Chicago metro

Metro definition is an explicit, readable city list (Chicago plus 19 named suburbs) used only for
readiness reporting — no fuzzy text matching, no proprietary density score.

| City | Quality active | Active |
| --- | --- | --- |
| Chicago | 2 | 2 |

Status: **NOT READY.** All supply is in the city proper; no suburban supply exists yet.

## 8. Moderation capacity

0 pending, 0 stale, 0 rejected. Every submission so far was reviewed the same day. Internal
target recorded on the board: review new pilot listings within one business day. This is an
internal operating target, not a seller guarantee, and current volume is far below capacity.

## 9. Inquiry and notification readiness

The buyer → seller inquiry path was proven end to end in M10.3 (gate blocks when switched off,
reaches business rules when switched on, guest inquiries refused). No real buyer inquiries exist
yet against the two live listings, so reply-rate evidence is **insufficient**, not failed:

| Measure | Value |
| --- | --- |
| Inquiries received on real listings | 0 |
| Read | 0 |
| Replied | 0 |

In-app notification sufficiency cannot be judged on zero observations. Recommendation:
**email alerting is REQUIRED BEFORE PUBLIC LAUNCH**, not before pilot — the controlled cohort is
small enough to operate on in-app notices, but this must be re-tested during the pilot. If pilot
sellers repeatedly miss inquiries, email becomes a blocker before public launch. No fake email
infrastructure was configured.

## 10. Trust & Safety

The report → admin queue → resolve/dismiss/suspend workflow exists and was exercised during M5/M10.3.
No new abuse data was fabricated. Reporter identity and seller account identifiers remain private
to staff; anonymous access to report and inquiry tables is blocked.

## 11. Defect fixed (P1)

**All marketplace search analytics were being silently dropped.** `log_marketplace_events`
declared a record variable that was only assigned for listing-scoped events, so any search,
category view or location search raised `55000` and returned zero inserted rows. Every zero-result
search, search impression count and demand-gap signal since M7 was lost. Rewritten with scalar
variables; verified a search event now persists with `zero_result = true`.

Consequence: the zero-result demand-gap analysis requested for M10.4 has **no historical data** to
report. Collection starts now.

## 12. Analytics separation and pilot baseline

- Every marketplace event now records the launch stage it occurred in (`launch_state`), stamped by
  a database trigger at insert. Internal-testing activity is therefore permanently distinguishable
  from pilot and public activity without deleting anything.
- `marketplace_launch_settings.pilot_started_at` is set automatically the first time the state
  moves to `pilot`, giving a single baseline marker.
- The organic baseline on the board counts production, organic, non-staff events only.

Current organic baseline: 0 impressions, 0 views, 0 inquiry starts — a consequence of the analytics
defect above plus a gated marketplace. A meaningful pre-paid baseline must be captured during the
pilot before any Featured placement is enabled.

## 13. Seller-facing onboarding

The seller dashboard now shows a three-step explainer to any seller with no active listing:
create the listing, submit for review, get found and contacted once approved. It also states the
45-day lifetime, renewal reminders, where inquiries arrive, and links the guidelines. No wizard was
added — the existing flow has not been shown to be a blocker.

## 14. Manual database dependencies

**None.** Every operation used in this phase — cohort labelling, moderation, launch controls,
seller trust, taxonomy, readiness reporting — runs through admin RPCs with audit logging.
The only SQL used in M10.4 was read-only inspection and shipped schema changes.

## 15. Supply blockers to reach pilot

- 12 more real sellers (3 of 15)
- 9 more quality Electronics listings (1 of ~10)
- 10 more quality Furniture listings (0 of ~10)
- 23 more quality active listings overall (2 of 25)
- Suburban Chicago supply: all inventory is in the city proper
- At least one real buyer → seller inquiry answered by a real seller
- One Directory-business seller publishing genuine inventory (all current sellers are individuals)

## 16. Technical blockers

P0: none. P1: none open — the analytics defect above was found and fixed in this phase.

## 17. Recommended pilot configuration (NOT APPLIED)

Apply only after the supply gaps close and a human approves the transition:

```text
Marketplace state:      pilot
Marketplace:            ON
Seller submissions:     ON
Buyer inquiries:        ON
Guest inquiries:        OFF
Featured checkout:      OFF
Live billing:           OFF
Pilot categories:       electronics, furniture  (only those marked READY)
Pilot geography:        Chicago metro           (only if marked READY)
```

## 18. Pilot exit criteria (towards public launch)

Stable technical operation, inventory sustained above pilot thresholds, buyers finding relevant
listings, real inquiries generated and answered, moderation kept current, Trust & Safety workload
manageable, no security or privacy incidents, expiry and renewal working unattended, low error
rates. Revenue is not required while commercial Marketplace is disabled.

## 19. Pilot pause criteria

Security or privacy issue, any raw data exposure, inquiry delivery failure, search failure, abuse
spike, unmanageable moderation backlog, seller impersonation, data integrity problem.
Low demand alone is product learning, not an incident.

## 20. Final readiness

| Dimension | Verdict |
| --- | --- |
| Technical | READY |
| Supply | NOT READY |
| Operations | READY |
| Paid Featured | NOT READY (deliberately off) |

**Recommendation: remain in INTERNAL TESTING** until Electronics and Furniture each reach roughly
ten quality listings in the Chicago metro and at least one real inquiry is answered by a real seller.
