# Discovery Measurement Runbook: DRAFT / NOT OPERATIONALLY APPROVED

> **DRAFT.** Not approved for operational use. Collection stays OFF. All owners, destinations and SLA values are placeholders to be defined by named owners. See `.lovable/home-h5-4e-decision-packet.md`.

## 1. Owner roster (placeholders)
| Role | Primary | Backup |
|---|---|---|
| Product/Data | UNASSIGNED | UNASSIGNED |
| Privacy/Legal | UNASSIGNED | UNASSIGNED |
| Engineering Operations | UNASSIGNED | UNASSIGNED |
| Security/Incident | UNASSIGNED | UNASSIGNED |

## 2. Pre-activation checklist (all must be signed; none currently are)
- [ ] D1–D16 decisions approved and recorded in the H5.4e packet
- [ ] Named owners (section 1)
- [ ] Monthly invocation/event ceiling approved; 70/80/90% alerts wired to that ceiling
- [ ] Abuse/WAF posture or signed risk acceptance
- [ ] Alert routes configured and tested
- [ ] Kill-switch rehearsal recorded (section 5)
- [ ] Privacy-request workflow and SLA approved (section 6)
- [ ] Managed-load evidence (section 8)
- [ ] Live non-staff session evidence (section 8)
- [ ] Count discrepancy 2/1/7 vs 2/0/7 resolved or accepted (section 8)
- [ ] Separate explicit activation authorization

## 3. Verify collection is OFF (read-only)
Staff opens `/admin/discovery-measurement` and confirms:
- ingest disabled;
- origins configured, with 0 open and 0 canary pointers;
- runners consumed/disabled, with 0 enabled;
- normal 1h/24h/7d counts as expected;
- browser table/boundary drift is 0.

Record the date, the observer role and a screenshot. No writes.

## 4. Alert routing (placeholders; no destinations defined)
| Signal | Threshold (proposed) | Route |
|---|---|---|
| Ingest 5xx ratio | >2% for 10 min | OWNER TO DEFINE |
| Reject ratio | >20% | OWNER TO DEFINE |
| Rows/day | >3x baseline | OWNER TO DEFINE |
| Grant drift | any | OWNER TO DEFINE |
| Retention job failure | any | OWNER TO DEFINE |
| Budget | 70/80/90% of APPROVED ceiling (none approved) | OWNER TO DEFINE |

## 5. Kill switch
1. An authorized operator sets global ingestion OFF and blocks both origins through the approved control path. Don't improvise SQL.
2. Verify OFF using section 3.
3. Confirm that new normal events stop increasing.
4. Preserve evidence; delete nothing.
5. Notify the owners.

Rehearsal record template:
| Date | Environment | Operator role | Time to OFF | Verified by | Issues | Approved by |
|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — |

## 6. Privacy requests: intake, export and deletion (decision workflow)
1. **Intake:** the channel is OWNER/LEGAL TO DEFINE. Log the request with no extra personal data.
2. **Verify identity:** the method is OWNER/LEGAL TO DEFINE.
3. **Legal applicability:** qualified counsel decides. Engineering does not.
4. **Locate data:** normal rows by `user_id` (if retained under D3), plus canary audit rows. Pseudonymous session IDs may not be linkable.
5. **Export or delete:** this is a staff-only procedure not yet built (D9). Any deletion of audit rows needs separate authorization.
6. **Respond:** the SLA value is OWNER/LEGAL TO DEFINE. Record completion.

## 7. Incidents
- **Triage:** severity, scope and affected signal.
- **Containment:** kill switch (section 5).
- **Evidence:** preserve logs/aggregates and avoid copying identifiers.
- **Communications:** the owner and recipients are OWNER/LEGAL TO DEFINE.
- **Closeout:** root cause, fix authorization, re-verify OFF/blocked, record the lessons.

## 8. Unresolved release gates
- **Managed load:** a non-production project load test that needs separate authorization; not run.
- **Live non-staff:** one authorized non-staff session acceptance; not done.
- **Count discrepancy:** leads/inquiries/applications 2/0/7 now vs historical 2/1/7. Needs a read-only investigation; unexplained.
