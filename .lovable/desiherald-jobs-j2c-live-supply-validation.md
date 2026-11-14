# DesiHerald Jobs — Live Supply Validation (J2C)

Last verified: 2026-08-11 (UTC), against live backend data.

**Technical Status:** PASS
**Activation Stage:** SUPPLY BUILDING (Stage A)
**Operating State:** EMPLOYER SUPPLY ACTIVATION (internal — not a public Jobs launch)

## Scope of change in J2C

No new product surfaces were built. J2C added only what was required to operate and
measure real acquisition:

- New internal operating state `employer_supply_activation` on `jobs_launch_settings`
  (allowed by the state check and by `jobs_admin_set_pilot_state`, audit-logged).
- New staff-only RPC `jobs_activation_snapshot()` — server-authoritative activation
  stage, milestones, outreach velocity, time-to-first-published-job, candidate demand,
  employer retention and concentration risk.
- `ActivationStagePanel` rendered inside the existing Jobs Activation Center
  (Supply health tab). No second dashboard was created.

Canonical readiness (`jobs_pilot_readiness`) is unchanged and remains the only source
of pilot eligibility. Stage A/B/C is derived on the server from the same
`jobs_launch_settings` thresholds; no threshold is recomputed in the UI.

Defects found and fixed during verification (both in the new RPC, pre-release):
grouping error in the zero-result query rollup; ambiguous `stage` identifier.

## Current Supply

```
Jobs:       0 / 25
Employers:  0 / 8
Cities:     0 / 3
Categories: 0 / 5
```

Qualifying supply rule (unchanged): approved + unexpired + non-test job on a non-test
employer. Drafts, pending, rejected, suspended, expired, test and QA records are excluded,
so an empty employer record cannot inflate readiness.

## Employer Funnel

| Step | Count |
| --- | --- |
| Prospects | 0 |
| Contacted | 0 |
| Interested | 0 |
| Invitations created | 0 |
| Invitations shared | 0 |
| Accepted | 0 |
| Employers activated | 0 |
| Employers with published jobs | 0 |

## Candidate Demand

**DEMAND UNTESTED** — no candidate exposure has occurred. Zero searches, views, apply
clicks and applications reflect the absence of exposure, not weak demand.

## Supply Concentration

Not applicable — no live supply. Employer, city and category share are reported the
moment supply exists, as advisory risk signals that do not auto-fail readiness.

## Job Quality Risks

None observed (no submissions). Moderation remains mandatory; no bypass exists for
staff-assisted drafts, and staff attribution plus audit logging are preserved.

## Activation Conversion / Time to First Job

No sample. Medians for prospect → contacted, contacted → shared, invitation → accepted,
accepted → first published job and employer → first published job are computed but
reported as "Not enough data" with the sample size shown. No SLA is claimed.

## Employer Retention

No sample. Renewals, reposts, employers with more than one job, and expired-without-renewal
are captured from launch so retention data exists before any monetization discussion.

## Email Delivery

DISABLED. Notifications are recorded but never dispatched. Manual secure invitation-link
sharing remains the operating channel; the Activation Center reports true email state and
will only move to READY after a real controlled send test.

## P0 / P1 Defects

None open. No real-user defects reported (no real users yet).

## Deferred Requests (J3 locked)

Stripe, paid posting, featured pricing, recruiter subscriptions, AI matching/scoring,
external feeds and imports, programmatic SEO expansion, new dashboards.

## Current Recommendation

**CONTINUE EMPLOYER ACQUISITION**

Operating loop: work the Prospect Workbench queues daily (Not contacted → Contacted →
Interested → Invitation shared → Accepted → Employer active, no job → Draft → Pending →
Published). Directory businesses may seed the prospect pool but must be added
intentionally; source attribution is preserved and no automatic conversion occurs.

Next checkpoints: Employer #1 → Published job #1 → 5 employers and 10–15 useful jobs
(triggers the EARLY DEMAND TEST stage, shown automatically) → Candidate search #1 →
Apply click #1 → Application #1 → 8 employers → 25 jobs.

Reaching the thresholds changes status to ELIGIBLE FOR PILOT REVIEW only. Opening a
pilot remains an explicit, audited staff decision.
