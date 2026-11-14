# Desi Herald — Directory Phase D3 Closeout
## Claim Verification & Ownership Operations

Status: **Implemented and verified end-to-end** in a signed-in preview session
(see section 7).


---

## 1. What D3 answers

| Question | Where it is answered |
| --- | --- |
| Who is requesting control of this business? | Claim record: name, relationship, phone, business email, message, evidence |
| Do they have legitimate authority? | Verification methods, private evidence bucket, automated review signals (`risk_flags`) |
| Who approves or rejects? | `has_claim_permission()` RBAC + `admin_claim_*` RPCs, all audit-logged |
| What happens when ownership changes later? | `business_ownership_events` history + transfer/revoke RPCs |

---

## 2. Claim lifecycle (canonical)

```
pending → under_review → verification_required → approved
                      ↘ rejected
        ↘ cancelled (claimant withdraws)
approved → revoked (staff removes ownership)
```

Single source of truth in code: `src/lib/directory/claims.ts`
(`CLAIM_STATUSES`, `CLAIM_STATUS_COPY`, `OPEN_CLAIM_STATUSES`).
`src/lib/directory/ownerPortal.ts` now re-exports `CLAIM_STATUS_COPY` so the
copy can never drift between the public dialog, owner portal and admin queue.

---

## 3. Security model

**Table lockdown (`business_claims`)**
- `anon`: **all privileges revoked**. Verified live — PostgREST returns
  `42501 permission denied for table business_claims`.
- `authenticated`: no table-level grant. Column-level `SELECT` on **23
  claimant-safe columns** only. Verified live via `pg_attribute.attacl`.
- Internal columns are unreadable by any app user:
  `risk_flags`, `staff_findings`, `admin_notes`, `reviewed_by`,
  `review_started_at`, `existing_owner_id`.
- No `INSERT`/`UPDATE`/`DELETE` grant to `authenticated` — **writes are
  RPC-only**, so no client can flip a claim to `approved`.
- `business_ownership_events`: revoked from `anon` and `authenticated`
  (staff/service only).

**Operations are RPC-only and audited**
- Claimant: `submit_business_claim`, `cancel_own_claim`,
  `respond_to_verification_request`
- Staff: `admin_claim_begin_review`, `admin_claim_request_verification`,
  `admin_claim_approve`, `admin_claim_reject`, `admin_claim_cancel`,
  `admin_claim_queue`, `admin_transfer_business_ownership`,
  `admin_revoke_business_ownership`
- All are `SECURITY DEFINER` and granted to `authenticated` only (no `anon`
  EXECUTE — verified via `pg_proc.proacl`). Authority is re-checked inside each
  function with `has_claim_permission()`; ownership is derived from
  `auth.uid()`, never from the request payload.
- Approval grants ownership, writes `business_ownership_events` and
  `admin_audit_log` **atomically** in one transaction.

**Evidence storage**
- Private `claim-evidence` bucket. Paths are always `<auth uid>/<uuid>.<ext>`;
  storage RLS matches the first path segment against `auth.uid()`.
- Staff read evidence through short-lived signed URLs (300s). Evidence is never
  written into public directory media.
- Client-side validation: PNG / JPG / WEBP / PDF, max 10 MB, max 5 files.

---

## 4. Surfaces shipped

| Surface | File |
| --- | --- |
| Shared claim library | `src/lib/directory/claims.ts` |
| Public claim / transfer request | `src/components/directory/ClaimBusinessDialog.tsx` |
| Owner portal claim tracker | `src/components/dashboard/business/OwnerClaims.tsx` |
| Owner dashboard integration | `src/pages/dashboard/DashboardBusinesses.tsx`, `src/hooks/useOwnerBusinesses.ts` |
| Admin verification queue | `src/pages/admin/AdminClaims.tsx` (route `/admin/claims`) |

**Admin queue capabilities**: status tabs (open / new / in review / awaiting
claimant / approved / closed), search, stale-only filter, "pending too long"
and "ownership transfer" counters, review signals panel, evidence viewer,
start review, request verification (with method), reject with claimant-facing
reason, approve with explicit transfer confirmation, and revoke ownership.

**Claimant experience**: only claimant-safe copy is ever shown. Verification
requests appear inline with a response box and document upload; claims can be
withdrawn with a confirmation prompt.

---

## 5. Legacy paths retired

Direct `business_claims` writes would now fail (by design), so these were
routed through the audited RPCs instead of left broken:

- `src/pages/AdminModeration.tsx` — approve/reject now call
  `admin_claim_approve` / `admin_claim_reject`.
- `src/pages/admin/AdminModerationQueue.tsx` — the generic "Claim Requests"
  module was removed; a generic status flip cannot safely grant ownership.
- `src/pages/admin/AdminDirectory.tsx` — bulk "Mark claimed" replaced with
  "Review claims", which deep-links into `/admin/claims?q=<business>`.

---

## 6. Verification performed

| Check | Result |
| --- | --- |
| `tsgo --noEmit` full typecheck | Pass, 0 errors |
| Anonymous REST read of `business_claims` | **401 / 42501 denied** |
| Table-level ACL for `anon` / `authenticated` | Empty (revoked) |
| Column-level `SELECT` for `authenticated` | 23 safe columns only |
| EXECUTE grants on all D3 RPCs | `authenticated` + `service_role`; no `anon` |
| `/admin/claims` and `/dashboard/businesses` while signed out | Correctly redirect to `/auth` |
| Public listing claim dialog (anonymous) | Renders, gates on sign-in |

## 7. Signed-in end-to-end acceptance (verified)

Bug found and fixed during the pass: `submit_business_claim` used
`PERFORM set_config(...)` after a duplicate-check `SELECT`, which resets
`FOUND`, so the `INSERT` branch was skipped and every submission silently
returned an empty row. The existence check is now captured in a local boolean
before `set_config`.

Full lifecycle exercised in the browser as a signed-in user:

| Step | Result |
| --- | --- |
| Submit claim from public listing (Hyderabad House) | Row created, `risk_flags` computed (`email_domain_mismatch`, no evidence) |
| Claim appears in `/admin/claims` with review signals | Pass |
| Start review | `status = under_review`, reviewer + timestamp recorded |
| Request verification with reason | `status = verification_required`, toast confirmed |
| Claimant sees request in owner portal | Pass — claimant-safe copy only |
| Claimant responds + uploads evidence | Stored at `<auth uid>/<uuid>.png`, `status` back to `under_review` |
| Staff sees response + evidence in drawer | Pass |
| Reject with reason | `status = rejected`, claimant-facing reason stored |
| Second claim → approve & grant ownership | `businesses.owner_id` set, `business_ownership_events` row `granted` |
| Revoke ownership with reason | `owner_id` cleared, `revoked` event written |
| Audit trail | `claim_submitted`, `claim_review_started`, `claim_verification_requested`, `claim_evidence_received`, `claim_rejected`, `claim_approved`, `ownership_revoked` all logged |

All synthetic test claims, ownership events and the uploaded evidence file were
deleted after the run.

