# DesiHerald Jobs — J2B Employer Supply Launch (Closeout)

**Scope:** operate the existing Jobs marketplace for real employer supply acquisition. No new product surface was added beyond the operational tooling staff need to run outreach.

## 1. Live readiness at closeout (canonical `jobs_pilot_readiness`)

| Signal | Value | Target |
| --- | --- | --- |
| Active jobs (non-test) | 0 | 25 |
| Activated employers | 0 | 8 |
| Cities with supply | 0 | 3 |
| Categories with supply | 0 | 4 |
| Email delivery | DISABLED | enabled |
| Searches (30d) | 0 | evidence required |
| Applications (30d) | 0 | evidence required |

**Status: SUPPLY NOT READY / DEMAND UNTESTED.** The gate refuses to report readiness without positive evidence, and it did.

## 2. What was built this phase

### Outreach state machine (single state per prospect)
The prospect board now derives exactly one authoritative outreach state from real pipeline data:
`Not contacted → Contacted → Interested → Follow-up required → Invitation created → Invitation shared → Invitation accepted → Employer activated → First job started → First job published`, plus `Not interested`.
State is computed server-side from invitations, employer records and job counts — staff cannot desynchronise it by editing a label.

### Outreach recording
- `jobs_admin_record_outreach(_id,_stage,_channel,_note,_contacted,_link_shared)` — records channel, dated note append, contact timestamp and manual link-share timestamp.
- Every touch is written to `admin_audit_log` (`jobs.prospect.outreach`).
- "Mark shared" exists because email delivery is disabled: a link handed over by phone or WhatsApp is now tracked truthfully rather than assumed sent.

### Segmentation
The board filters by outreach state, city and category, and still surfaces supply-gap signals (`category_needed`, `city_needed`) derived from real zero-result searches over the last 90 days.

### Founding Employer Pilot
- `employers.founding_pilot` / `founding_pilot_at`, staff-readable only.
- `jobs_admin_set_founding_pilot(_employer_id,_on)`, audit logged (`jobs.employer.founding_pilot`).
- Internal label only: it is never exposed on public job or employer surfaces.

### Demand measurement in the readiness gate
`jobs_pilot_readiness` now returns a `demand` block (searches, zero-result searches, job views, apply clicks, applications — 30d and all-time) and a `risks` block:
- supply concentrated in one employer (>50% of live jobs)
- supply concentrated in one city or one category
- candidate demand untested (no searches recorded)

Risks are advisory and rendered separately from blockers — they do not fabricate a blocked state, and they do not let a one-employer pilot masquerade as validated demand.

## 3. Verification

- Migration applied; `jobs_pilot_readiness` returns `demand` and `risks` (live check returned `Candidate demand is untested - no searches recorded`).
- `jobs_admin_prospect_board` returns the new columns with staff-only access enforced (`Staff only` for non-staff, `EXECUTE` revoked from `anon`).
- `src/test/jobsReadiness.test.ts` — 8/8 passing: an empty or malformed payload can never render PILOT READY.
- `/admin/jobs/activation` renders the readiness board, demand panel, risk panel and prospect workbench with truthful zero states.

## 4. Honest blockers to a real pilot

1. **No supply.** 0 employers, 0 jobs. This is an operations task, not an engineering one.
2. **Email delivery disabled.** Invitations must be shared manually; the UI says so rather than claiming delivery.
3. **No demand evidence.** Zero searches means conversion rates render "Not enough data" instead of a misleading percentage.

## 5. Recommended operating sequence

1. Load 20–30 legitimate prospects (Directory businesses first) with the duplicate guard.
2. Work the board by next action; record every touch.
3. Target 8+ employers across 3+ cities and 4+ categories to avoid the concentration risks.
4. Enable email delivery before scaling outreach beyond manual link sharing.
5. Re-read the readiness gate — do not override it.

**Verdict: TECHNICALLY READY TO OPERATE — SUPPLY AND DEMAND NOT YET EVIDENCED.**
