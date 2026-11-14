# H5.4e Owner-Decision Packet: PROPOSED / NOT APPROVED

> **STATUS: PROPOSED, NOT APPROVED.** Every owner is UNASSIGNED and every item is unapproved. Collection is OFF. Approving this packet does not activate anything.

Starting commit: `e105ab75d759b08760f4f087d35f06ec705432c0`. Documentation only; no runtime, SQL, Edge, config, data, deploy or publish changes. Legal applicability is a question for qualified counsel. Nothing here is legal advice, and no law is claimed to apply.

## A. Already technically implemented (repository evidence)
- Client opt-out: `privacyOptOut()` suppresses on GPC or DNT=1 (`src/lib/analytics/privacy.ts`).
- Server exact `Sec-GPC: 1`: returns a constant disabled/zero response before any I/O, without logging (H5.4d).
- Per-tab sessionStorage pseudonymous session ID (`src/lib/discovery/measurement.ts`).
- Verified-Auth `user_id` stored on normal events (`0009`, ingestion `index.ts`). This is current behavior, not a recommendation.
- Retention setting is 180 days (range 30–730). Canary/audit rows are excluded from retention and kept indefinitely.
- Staff-gated read-only aggregate monitoring (`0029`); platform SLIs are unavailable.
- Rate limits are per-isolate and in memory only. Collection is OFF, origins are blocked, runners are consumed/disabled.

## B. Proposed only (not implemented, not approved)
Everything in the matrix below whose default differs from section A.

## 1. Current posture (from repository evidence)

| Area | Current state | Evidence |
|---|---|---|
| Client GPC/DNT | One shared opt-out, `privacyOptOut()`. It returns true when `globalPrivacyControl === true` OR `doNotTrack === "1"`, and true when there is no window. GPC and DNT are treated identically. | `src/lib/analytics/privacy.ts` |
| Server GPC | A POST with an exact `Sec-GPC: 1` header returns a constant disabled/zero response. This happens before any origin, Auth, body, rate-limit or database work, with no logging. Server-side DNT handling: none. | `ingest-discovery-events/gateway.ts`, H5.4d closeout |
| Session identifiers | A per-tab sessionStorage UUID (`measurement.ts`). A separate legacy `track.ts` session plus attribution in sessionStorage. | `src/lib/discovery/measurement.ts`, `src/lib/analytics/track.ts` |
| Signed-in identity | `discovery_events_v1.user_id` (nullable, indexed). It is populated from the Auth-verified user via `_verified_user_id`, so a signed-in user's events are linked to that user by default. | `0009`, `ingest-discovery-events/index.ts` |
| Retention | `analytics_settings.retention_days` defaults to 180 (allowed range 30–730). The retention routine nulls `user_id` for deleted Auth users. No scheduled job is confirmed. Canary/audit rows are kept indefinitely and excluded from the retention path. | `0009`, H5.4 packet §3 |
| Canary audit identity | v1 was aborted at 0/2 and v2 completed at 2/2. Two v2 events are retained: an anonymous Directory impression and an authenticated News open. The authenticated row carries a staff identity with no written retention justification. | H5.3/H5.4d closeouts |
| Export/deletion | No discovery-specific user-rights export or deletion workflow was found. Deleting an Auth user only nulls `user_id` during retention; it does not delete rows. | `rg` of the functions and migrations |
| Budget/alerting | The cost model exists only as assumptions (`scripts/discovery/costModel.ts`). The 70/80/90% thresholds are on paper only. There is no approved monthly ceiling, alert route or live alert. | H5.4 packet §6 |
| Abuse/WAF | Rate limits and friction are per-isolate and in memory. There is no distributed limiter and no WAF. Origin and user agent can be spoofed, so they are used for recognition only. | H5.4b, packet §5 |
| Monitoring | A staff-gated, read-only aggregate RPC (`0029`). Platform SLIs (latency, 4xx/5xx, log redaction, distributed rate limiting) are marked unavailable. | H5.4c closeout |
| Owners/runbooks | Product, measurement operator and security on-call are all unnamed. `h5-3-operations.md` is historical. There is no activation runbook and no rehearsed kill switch. | packet §6 |
| Release gates | Managed load evidence and live non-staff session evidence are both unresolved. A leads/inquiries/applications count discrepancy (2/0/7 now vs historical 2/1/7) remains unexplained. | H5.4c/d closeouts |

## 2. Owner-decision matrix (all PROPOSED, NOT APPROVED)

| # | Decision | Current | Privacy-first default | Alternatives / tradeoffs | Approver | Implementation consequence | Blocks activation |
|---|---|---|---|---|---|---|---|
| D1 | Purpose limitation | Undocumented | Operational measurement only. No ads, personalization or ranking use. | Allowing ranking feedback would require a new privacy review and would break the AGENTS invariant. | Product/Data + Privacy/Legal | Documentation plus a purpose statement in the packet | Yes |
| D2 | Collection state | OFF | Stays OFF until all gates are met | — | Product/Data | None | Yes (gate) |
| D3 | Signed-in identity | `user_id` stored | No persistent `user_id`. Use pseudonymous tab/session IDs only. | A user-linked purpose (for example abuse investigation) needs documented scope and shorter retention. | Privacy/Legal + Product/Data | A future migration/Edge change to stop passing or storing `user_id` (separate authorization) | Yes |
| D4 | GPC | Client and server suppress before any I/O | Keep exact suppression before I/O on both client and server | None recommended | Privacy/Legal | None | No (met) |
| D5 | DNT | Client treats it like GPC; server ignores it | Document DNT as a client-only voluntary opt-out. Optionally honor `DNT: 1` on the server too. | Honoring DNT on the server means slightly less data. Ignoring it is inconsistent with the client. | Privacy/Legal | Optional small gateway change (separate turn) | Decision required |
| D6 | Consent / notice | No banner; no notice text found | A privacy-notice update describing operational measurement. Legal decides whether consent is needed. | Opt-in banner: lower volume. Notice-only: depends on counsel. | Privacy/Legal | Copy/UI work if a banner is required | Yes |
| D7 | Raw normal-event retention | 180 days | 30 days, then deletion or irreversible aggregation | 90 or 180 days gives longer trends but more exposure | Privacy/Legal + Product/Data | Change the setting and add a scheduled retention job (separate authorization) | Yes |
| D8 | Canary/audit retention | Indefinite | 365 days, then deletion or de-identification (removing the staff identity) | Keeping it indefinitely requires a written justification | Privacy/Legal + Security | A dated deletion/de-identification task (separate authorization; it would touch immutable audits) | Yes |
| D9 | User-rights export/deletion | None | A documented workflow with an approved response time limit (value owner-defined) | Manual ticket process vs self-serve | Privacy/Legal + Eng Ops | Runbook plus a staff-only procedure | Yes |
| D10 | Named owners | Unnamed | Four named owners: Product/Data, Privacy/Legal, Eng Ops, Security/Incident | — | Executive sponsor | Owner roster in the docs | Yes |
| D11 | Budget | Assumptions only | An explicit monthly invocation/event ceiling; 70/80/90% alerts are valid only against that ceiling | No ceiling means no alerts are possible | Product/Data + Eng Ops | Alerts configured later | Yes |
| D12 | Abuse/WAF | Per-isolate only | A WAF or distributed limiter, OR a signed risk acceptance with caps | A WAF may cost money. Risk acceptance is cheaper but means more forged rows. | Security/Incident | Platform configuration or an accepted-risk record | Yes |
| D13 | Alert routes and kill switch | None rehearsed | Named alert destinations plus a rehearsed OFF switch with a time target | — | Eng Ops + Security | Runbook plus a rehearsal record | Yes |
| D14 | Managed load evidence | Unresolved | Load test in a non-production project under separate authorization | Accept the risk with lower caps | Eng Ops | Separate phase | Yes |
| D15 | Live non-staff evidence | Unresolved | One authorized non-staff session acceptance | — | Product/Data + Security | Separate phase | Yes |
| D16 | Count discrepancy 2/1/7 vs 2/0/7 | Unexplained | Investigate read-only before any baseline claims | Accept it and document it | Product/Data | Read-only audit | Yes (evidence integrity) |

## 3. Legal vs engineering separation

- **For qualified counsel (no legal advice given here):** whether US state privacy laws, EU/UK rules or others apply to this traffic. Whether GPC/DNT are legally binding opt-outs. Whether consent or notice is required. Lawful retention periods. Response deadlines for user-rights requests. Whether pseudonymous IDs count as personal data.
- **Engineering recommendations:** collect as little as possible, suppress before any I/O, don't link events to signed-in users, keep retention short, separate audit rows, use only staff-gated aggregates, and rehearse the kill switch. All of these are technical defaults that apply whatever counsel decides.

## 5. Gaps and risks

- **Gaps:** owners, budget, consent decision, DNT treatment on the server, user-rights workflow, scheduled retention, audit-row identity, WAF, alerts, load evidence, non-staff evidence, the count discrepancy.
- **Risks:**
  - Linking events to signed-in users increases exposure from the first day of activation.
  - With indefinite audit retention, the staff identity stays stored.
  - Spoofed rows can skew operational metrics.
  - Without a ceiling, budget alerts are meaningless.
  - The decision packet itself could be mistaken for approval.

## 6. Scope and exclusions

- **In scope:** documentation of the posture, the matrix and the runbook draft.
- **Excluded:** activation, origin opening, runner actions, migrations, Edge deploys, publishing, synthetic traffic, changes to the identity schema, retention jobs, banners, WAF configuration.

## 7. Acceptance criteria

- Every matrix row has a current state, a default, alternatives, an approver role, a consequence and blocker status.
- Every recommendation is labelled PROPOSED/NOT APPROVED, and no owner names or amounts are invented.
- Legal questions are listed separately with no claims about which laws apply.
- Only the four documentation files above change, and that is checked in the diff.
- Collection is still OFF, and no tests are needed for a docs-only change.

## 8. Rollout and rollback implications

- Activation stays blocked until D1–D3, D6–D16 are signed off. D4 is already met; D5 needs a decision.
- Every implementation consequence (stopping `user_id` storage, the retention job, audit de-identification, a server-side DNT option, WAF) is its own separately authorized phase. Each needs its own tests and rollback (revert the migration or redeploy the previous gateway).
- Rollback for the docs turn is reverting the four files.

## 9. Verdict

**NOT SAFE** to enable collection in preview or production. It is SAFE to proceed with the docs-only H5.4e packet turn.

## Sign-off (all blank)
| Role | Owner | Approved | Date |
|---|---|---|---|
| Product/Data | UNASSIGNED | NO | — |
| Privacy/Legal | UNASSIGNED | NO | — |
| Engineering Operations | UNASSIGNED | NO | — |
| Security/Incident | UNASSIGNED | NO | — |
| Executive sponsor | UNASSIGNED | NO | — |

Per-decision sign-off D1–D16: Owner UNASSIGNED, Approved NO.
