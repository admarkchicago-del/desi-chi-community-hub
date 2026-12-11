# Prompt 6 staging candidate — Jobs applicant list

## Scope

The job-specific applicant page uses an authenticated, server-scoped list. For a personal job the caller must own its employer record. For a business job the job must have a verified private binding and the caller must have an active, verified session and the live `jobs.applicants.read` capability for that business. The business response omits résumé metadata and the page hides applicant status controls for business rows. The personal dashboard retains its personal-only listing. Candidate-owned and platform-admin policies remain separate.

The isolated draft catalog showed that both legacy `business_id` columns could be edited by an employer owner. The staging SQL uses those columns to identify legacy jobs that need review and stores verified bindings separately, with foreign keys to the job and business. Existing ambiguous jobs are quarantined for reconciliation. No business team can read from an unverified binding. Direct employer reads and updates of application rows remain restricted to the personal employer path.

## Staging review

- Apply `scripts/staging/p6_jobs_applicant_read_scope.sql` as one transaction on a verified, disposable Prompt 6 target. The candidate is outside the automatic migration journal. Coordinate the API change with the staging frontend preview.
- Provision the two synthetic Jobs fixtures through the authorized staging workflow. Establish each exact job-to-business binding from the audited ownership of the synthetic fixture. Review existing linked Jobs separately before binding any retained data. The checked legacy fields alone provide no authority to assign a business. No browser-facing binding writer is added.
- Use genuine isolated candidate, employer, and team sessions to check own-case and cross-business reads, the job editor denial, and revocation on the next request. Confirm that the professional test flag returns to off after the test. Keep application status transitions, messages, and business résumé delivery out of this acceptance slice.
- The staging catalog also surfaced a signature mismatch in the existing applicant status update RPC. Its function body and platform-admin route are outside this change. The new business list does not authorize status writes.

## Evidence and release boundaries

The isolated Lovable draft was inspected read-only. Local PostgreSQL tests replayed the current P5 authorization migrations against synthetic base Jobs/Auth objects and exercised the new SQL. All six applicant-access tests and 31 Prompt 5 regression tests passed. Those tests do not certify the hosted provider or deployment. The candidate has not been applied to hosted staging. Keep the remaining Prompt 5 checks open.

To stop the staging rollout, leave professional access off and stop routing the preview to the candidate. Retain the tightened policies if the staging SQL has been applied. Review any database reversal against the authorized baseline before executing it so it does not restore legacy submitter access.
