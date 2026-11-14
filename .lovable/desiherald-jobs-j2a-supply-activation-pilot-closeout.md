# DesiHerald Jobs — J2A Controlled Supply Activation Pilot (Closeout)

## Purpose
J2A does not add product surface. It makes DesiHerald Jobs *operable*: staff can work a real
employer supply pipeline, and the decision to open a pilot is driven by server-verified evidence
rather than optimism.

## What was built

### 1. Canonical pilot readiness (single source of truth)
- `jobs_pilot_readiness()` — staff-only, returns supply, coverage, concentration, communication,
  queue, funnel and checklist state in one payload.
- Fails **closed**: any error, missing settings, or malformed payload renders `READINESS UNKNOWN`,
  never "ready" (`src/lib/jobs/readiness.ts`, regression suite `src/test/jobsReadiness.test.ts`).
- Qualifying supply rule is explicit and enforced in SQL: *approved + unexpired + non-test job on a
  non-test employer* (`jobs_qualifying_supply_v`). Test employers and test jobs can never count
  toward a pilot threshold.
- Meeting thresholds never opens the pilot. `pilot_state` is a deliberate staff action
  (`internal_activation → eligible_for_review → controlled_pilot → paused`).

### 2. Pilot readiness board (`src/components/admin/jobs/PilotReadinessBoard.tsx`)
Thresholds vs actuals, explicit blocking reasons, activation queues, city/category coverage,
supply concentration, activation funnel, and the controlled-pilot checklist grouped by
Platform / Supply / Communications / Measurement.

### 3. Employer prospect workbench (`src/components/admin/jobs/ProspectWorkbench.tsx`)
- Server-derived signals per prospect (fills a needed category/city, in Directory, invited,
  accepted-but-no-employer, employer-with-no-job, draft-never-submitted, expiring soon).
- One explicit **next action** per prospect — the queue tells staff what to do next.
- Invitation creation with secure single-use link; duplicate protection before creating a prospect
  (checks employers, prospects, invitations and Directory businesses, never auto-merges).
- Internal activation notes, staff-only.

### 4. Honest communications
Email delivery for Jobs is currently **disabled**, so:
- Readiness reports `communication_blocked` and refuses `eligible_for_pilot_review`.
- The invite flow copies a secure link and states plainly that email delivery is unavailable —
  the UI never claims an invitation was emailed when it was not.

## Verified against the live database
- `jobs_pilot_readiness()` executes and returns real zeros: 0/25 jobs, 0/8 employers, 0/3 cities,
  0/5 categories, email `disabled` → **SUPPLY NOT READY**, stage `internal_activation`.
- Prospect workbench loads with an honest empty state; Directory→Jobs opportunities list real
  businesses available for outreach.
- Regression tests: empty marketplaces and malformed payloads never report pilot ready (8/8 pass).

## Verdict
**Technical readiness: READY. Supply readiness: NOT READY.**

DesiHerald Jobs can now *run* a controlled supply activation pilot, but must not open one until:
1. 25 qualifying active jobs across 8 employers, 3 cities and 5 categories, with no single employer
   above 50% of supply; and
2. Jobs email delivery is enabled and verified, or the pilot is explicitly run on manual,
   staff-distributed invitation links at internal-activation scale only.

Next operational step is outreach, not engineering.
