# Prompt 6 staging candidate — Jobs applicant list

## Scope

The job-specific applicant page uses an authenticated, server-scoped list. For a personal job the caller must own its employer record. For a business job the job must have a verified private binding and the caller must have an active, verified session and the live `jobs.applicants.read` capability for that business. The business response omits résumé metadata and the page hides applicant status controls for business rows. The personal dashboard retains its personal-only listing. Candidate-owned and platform-admin policies remain separate.

The isolated draft catalog showed that both legacy `business_id` columns could be edited by an employer owner. The staging SQL uses those columns to identify legacy jobs that need review and stores verified bindings separately, with foreign keys to the job and business. Existing ambiguous jobs are quarantined for reconciliation. No business team can read from an unverified binding. Direct employer reads and updates of application rows remain restricted to the personal employer path.

## Staging review

- Apply `scripts/staging/p6_jobs_applicant_read_scope.sql` as one transaction on a verified, disposable Prompt 6 target. The candidate is outside the automatic migration journal. Coordinate the API change with the staging frontend preview.
- Provision the two synthetic Jobs fixtures through the authorized staging workflow. Establish each exact job-to-business binding from the audited ownership of the synthetic fixture. Review existing linked Jobs separately before binding any retained data. The checked legacy fields alone provide no authority to assign a business. No browser-facing binding writer is added.
- Use genuine isolated candidate, employer, and team sessions to check own-case and cross-business reads, the job editor denial, and revocation on the next request. Confirm that the professional test flag returns to off after the test. Keep application status transitions, messages, and business résumé delivery out of this acceptance slice.
- The staging catalog also surfaced a signature mismatch in the existing applicant status update RPC. Its function body and platform-admin route are outside this change. The new business list does not authorize status writes.

## Legacy binding review

- Inventory retained jobs before the rollout using a consistent read of the job, its employer record and both legacy business links. A matching `jobs.business_id` and `employers.business_id`, a single populated link, a matching owner, or a historical submitter can help locate records for review. Each can exist without a verified relationship between the specific job and business. Include jobs whose links were cleared before the snapshot if audit history identifies them as previously business-linked.
- Approve a mapping only when records independent of the editable links establish that the specific job was posted for the specific business and the business is currently eligible. A reviewed job approval or creation record can establish the first part if it names both IDs. The governed business claim and ownership history can support the second part. A claim or transfer on its own does not prove job provenance. Keep conflicting, missing, or stale evidence quarantined, with a NULL private binding. Explicitly review personal classification before clearing any existing quarantine.
- Record each approved job ID, business ID, evidence reference and decision in the operator review record. Recheck the reviewed values at write time and coordinate the initial inventory and quarantine transaction with a pause in legacy job and employer link edits. Apply only the approved mappings through a controlled server-side operation. Keep professional access off during reconciliation. Compare the approved, applied and quarantined counts, then verify candidate/personal reads and wrong-business denial before widening the test window.
- On an ownership transfer, current roles still determine access to an already verified business job. A change to the job's business association requires a new reviewed binding. If the association is disputed or authorization needs to be rolled back, set the private binding to NULL so employer access stays closed while the record is reconciled.

## Evidence and release boundaries

The isolated Lovable Prompt 6 draft passed the hosted synthetic candidate, personal employer, business owner and delegate checks. The editor-only and same-session revocation cases denied applicant access. Professional access was restored to OFF, with zero pending invitations and zero active recipient grants. The temporary acceptance RPC and browser test route were removed. Retained legacy jobs were not reconciled or bound during this test. See the PR #2 description for the hosted results and cleanup evidence.

Local PostgreSQL tests replayed the current P5 authorization migrations against synthetic Jobs/Auth objects. All six applicant-access and 31 Prompt 5 regression tests passed. The five Jobs geography contract tests also passed after switching their setup to the pinned source-journal fixtures already in the repository. Keep the remaining Prompt 5 checks open.

The full `npm run build` passed in the isolated Lovable draft, including the unchanged staging preflight, sitemap generation and Vite bundling. The build used the repository's approved build configuration with the sandbox's injected backend variables removed from that command's environment. Sitemap generation used static entries and made no backend requests. The runtime preview continues to resolve the exact isolated draft backend. The generated sitemap files were restored after the build.

To stop the staging rollout, leave professional access off and stop routing the preview to the candidate. Retain the tightened policies if the staging SQL has been applied. Review any database reversal against the authorized baseline before executing it so it does not restore legacy submitter access.
