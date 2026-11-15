# V3 implementation status ledger

Baseline timestamp: 2026-11-14 UTC. Current target: isolated staging project cd5a7799 / backend aixgvkpakcwjudcrofxb (see staging-environment.md). Prompt 3 is now expressly authorized in staging only; Prompt 4+ and source/publishing remain excluded. Authority: MASTER_PLAN_V3.md. Prompt 3 staging baseline: b7a3532f6ad5cc56f31734be108a933f3a9abb1f; source remains 91319945a2ea766d596fe8303e7b2c8a213d08db. Saved revision: the Git commit containing this ledger.

| Step | Implementation | Verification | Target / blocker |
| --- | --- | --- | --- |
| 1 | Completed (historical): documentation/read-only baseline on source | Documentation checks only | Historical: at that time no isolated target existed |
| 2 | Applied on staging only: drizzle 0000 + 0002 (portable M0), 0001 (staging-only); four legacy ticket routes gated in code; user migration 0003 preserved | DB role harness 116/116; anon HTTP 16/16; real-session HTTP 126/126 + 4 regression checks; signed-in owner/admin UI and role removal pass | Prompt 2 verification complete on staging; source/live untouched; not promoted |
| 3 | Partial implementation applied: 0004–0008, account/security, safe auth/recovery and step-up | Prior 64 real bridge HTTP checks/UI; review: 39 rollback-only staging SQL checks, 37 focused tests, 12 preflight | NOT complete: staff personal-write classification, 78 unsupported sensitive RPC adapters, direct-provider enforcement/retention implementation; additionally genuine MFA/lifecycle/revocation tests pending |
| 4–13 | Not started | Not run | Prompt 3 exits not met; not authorized |
| 14–16 | Deferred optional releases | Not run | Separate admission/payment/ranking approval; no activation |

## Prompt 1 (historical record, unchanged in substance)
Prompt 1 changed only Markdown under docs/identity on the source baseline. Its statements "no runtime changes", "isolation unavailable" and "no later prompt authorized" describe that moment only.

## Current authorization: Prompt 3 — 2026-11-15
See evidence/m3-account-security-2026-11-15.md for exact implemented/applied/tested/unverified boundaries, actual errors and portability review. Historical Prompt 2 ceilings below describe that phase, not current authorization.

### Prominent remaining implementation gaps — NOT just test-account blockers
- Global staff-membership write classification blocks legitimate personal writes outside the three account exemptions. Exact action/resource/table classification and reviewed server workflows are **not implemented**. Keep fail-closed guards; no permissive workaround authorized.
- Exact inventory: `evidence/m3-review-coverage-2026-11-15.md` and companion applied-definition JSON enumerate **79 RPC signatures/hashes and 171 guarded tables/trigger hashes**. Only organizer verification has a reviewed explicit approval adapter (**1/79**, genuine success unverified); **78/79 lack reviewed adapters**. Dynamic/external callers remain unverified.
- Same-transaction approval existence is not per-row exact-action classification. Complete effect mapping and permission/resource rechecks, approval failure/retry adapters, direct-provider policy and governed privacy fulfillment/retention before operational readiness.
- Bounded correction applied 0007/0008: always-boolean assurance, explicit `IS DISTINCT FROM TRUE`, NULL-safe action/target/kind/preference validation. **39 actual isolated SQL checks** rolled back; **20 local synthetic branch tests +17 account/transport tests =37/37**. Synthetic SQL is **not real provider MFA E2E**. Hosted mismatch probes deny at assurance boundary; deeper exact-binding/replay branch was tested locally with synthetic Auth schema only.
- Retained Auth users/sessions/factors full-row fingerprints match before/after (1/1/0); roles/approvals 0. No provider activity, account/factor changes, source access, publication or next phase. See `evidence/m3-review-correction-2026-11-15.md`.

- Hosted email/Google already enabled; auto-confirm observed already true, unchanged. Missing signup trigger restored using existing profile handler; profiles 0→1 intentional repair, independent profiles.id/user_id preserved.
- 79 volatile admin RPCs enforce exact-arguments single-use approval; 171 application write tables guard active account and privileged same-transaction approval. Real bridge lacks session_id/aal/amr; basic account allowed, sensitive operations denied.
- Real TOTP APIs and ephemeral setup UI implemented; no factors enrolled on retained account. Provider direct endpoint assurance/recovery guarantees are not claimed. Email/credential linking/factor removal remain disabled; privacy is review-only, no destructive closure/export success.
- Member/admin/revoked/final bridge tests 16 each pass; no genuine higher-assurance JWT available. Tests do not substitute bridge/SQL for MFA lifecycle proof. Build OK, focused 17/17, preflight 12/12; historical broad failures unchanged.
- Existing users/sessions 1/1 retained, roles/factors/preferences/approvals/privacy requests 0 restored; synthetic organizer removed. No provider secrets, delivery or publication.
- Prompt 3 exit NOT met; no Prompt 4 readiness. Implementation gaps above are independent of disposable-account capability; genuine assurance/session and direct-provider tests also remain blocked. Rollback retains M0 and new denials; no source promotion authorized.

## Current stage: Prompt 2 (M0) on isolated staging — 2026-11-14 UTC
Revisions: first pass 3156a44; corrective pass; final closeout corrections = the commit containing this text. Migrations applied to staging aixgvkpakcwjudcrofxb: 0000_m0_events_ticketing_and_organizer_hardening, 0001_staging_only_neutralize_email_queue_http (STAGING-ONLY), 0002_m0_organizer_writes_rpc_only.

### Before (catalog read on staging prior to 0000)
- event_orders/event_tickets/event_ticket_tiers: anon and authenticated held INSERT/UPDATE/DELETE/SELECT. Policies: orders insert guest (anon, buyer null), orders insert authenticated, orders organizer read/update, orders buyer read; tickets insert guest/authenticated, tickets organizer read/update, tickets buyer read; tiers organizer manage (ALL); admin manage ALL on each; tiers public read.
- events_ticketing_dormant_guard (SECURITY DEFINER) raised only when auth.uid() IS NOT NULL and not staff, so anon/null-uid bypassed it. Triggers: orders and tiers BEFORE INSERT OR UPDATE (tgtype 23); tickets BEFORE INSERT only (tgtype 7); no DELETE coverage anywhere. (The baseline lead "not attached to tickets" was inaccurate for this copy: an INSERT-only trigger existed.)
- increment_tier_sold and lookup_ticket_by_code: SECURITY DEFINER, executable by authenticated, no checks. admin_events_set_organizer_verification executable by anon (internal staff check).
- event_organizers: anon/authenticated column SELECT on every column except email/phone (incl. verification_note, verified_by, invited_by); authenticated INSERT/UPDATE on every column, so owners could self-verify/activate and set business_id without the RPC's can_act_for_business check.

### After
- Dormant tables: no browser INSERT/UPDATE/DELETE/TRUNCATE for anyone (incl. staff browsers); anon has no SELECT on orders/tickets; authenticated SELECT returns rows only via the preserved admin policy (central-admin revenue dashboards); tiers keep public active-tier read. Guard is SECURITY INVOKER and role-based (service_role/postgres only), BEFORE INSERT OR UPDATE OR DELETE on all three tables. increment_tier_sold/lookup_ticket_by_code service-only.
- Organizers: column SELECT for anon/authenticated = id, user_id, slug, name, bio, website, social_links, avatar_url, verified, created_at, updated_at, business_id, is_active, verification_state, activated_at. Private (email, phone, verification_note, verified_by, verified_at, invited_by) are reachable only through existing SECURITY DEFINER RPCs with their unchanged checks: events_my_organizers (owner contacts, no note), admin_events_organizer_contacts / pipeline / set_organizer_verification (is_events_staff). No browser table writes; owner create/edit via events_upsert_organizer; invitation acceptance via events_accept_invitation; verification via staff RPC (anon EXECUTE revoked).
- Consumer audit: all src organizer callers use safe columns (useEvents join name/slug/website/avatar_url/verified; AdminEvents id/name/verified/created_at; activation.ts id by user_id) or the RPCs above; no SELECT * or private-field browser consumers exist, and no consumer edits were needed. Legacy routes /events/:slug/confirmation/:orderId and /organizer/events/:id/{checkin,attendees,reports} render a static gate and no longer import the original pages.

### Verification actually run
- DB authorization (real roles, synthetic populated fixtures, rolled back): 116 pass / 0 fail. Covers anon, authenticated null uid, member, organizer owner, platform admin across INSERT/UPDATE/DELETE/upsert on all three tables, both RPCs, note/*/private-column selects and direct self-verify; member/organizer SELECT = 0 rows, admin = 1, service = 1; service insert/RPCs OK; public tier, active organizer projection, public organizer RPC, published event + external_url visible; inactive organizer and draft hidden; owner RPC edit OK; owner direct update, owner/member/anon verification RPC denied; staff verification RPC and pipeline OK; member pipeline denied. The sentinel note never appeared in output.
- Anon HTTP (approved origin, allowlisted, no redirects): 16/16.
- Browser (temporary synthetic published + draft event, then deleted): four gated routes render the gate with 0 dormant-table requests; published event in list and detail, draft hidden in both; "How to register" leads to a page with the external link; 0 ticket writes; 0 forbidden-ref requests.
- Edge guard deployed to staging: 21/21 return 503 staging_disabled.
- Tests: preflight self-test 12/12; stagingTransportGuard 2/2; full vitest (with exclusions) 383 passed / 2 failed / 230 skipped, 20 failing files. All failures read historical migration files (e.g. drizzle/migrations/0013_..., 0026/0027) that the remix removed; pre-existing environment mismatch, not M0 regressions. Not relabelled as passes.
- Final closeout (2026-11-14 23:2x UTC, only changed checks rerun): strict SQL harness 116/116; stagingTransportGuard 4/4; preflight self-test 12/12 and preflight OK; final browser request log clean (see staging-environment.md). Broad historical-migration-dependent suite not rerun (unchanged, known mismatch).
- Build: automatic preview build OK.
- Cleanup: after all runs auth.users, events, organizers, orders, tickets, tiers, user_roles, admin_audit_log all 0.

### Signed-in completion — 2026-11-15 UTC
Resumed from user revision 73e4f9c (migration 0003 preserved). Supported current-account session obtained and provider getUser/current-session/harmless owner RPC verified before and after tests. Real JWT HTTP member 30/30, owner 33/33, admin 30/30, role removed 33/33; additional regression 4/4. Dashboard, organizer create/edit, staff organizer contacts/review/suspend/verify and 12 signed-in zero-fetch gates passed. Temporary role removed; existing user/session retained 1/1, original roles 0 restored. See evidence/m0-authenticated-closeout-2026-11-15.md and raw redacted results for exact errors, paths, cleanup and limits. No application/schema regression fix needed.

### Not verified
- Auth hosted settings/hooks; pg_cron SQL-only jobs; Edge inventory beyond probed names. Billing providers deliberately disabled; no payment test claimed. Historical test-user creation error remains historical only, not a current blocker.

### Prompt 2 exit status
The remaining required authenticated HTTP and signed-in admin organizer-review checks are now met on isolated staging. This is not production certification or authorization to promote/start Prompt 3. Historical broad-suite failures and platform visibility limits remain explicit.

### Promotion mapping (future, separately authorized)
Reviewed portable files: drizzle/migrations/0000_m0_events_ticketing_and_organizer_hardening.sql, drizzle/migrations/0002_m0_organizer_writes_rpc_only.sql (SQL bodies only), src/components/events/DormantTicketingGate.tsx, src/App.tsx (gate route hunks only; NOT the StagingBanner import/render). Re-author each as a NEW migration with a unique version after the source's current journal head; never copy or overwrite this copy's drizzle journal/snapshots into source. Excluded staging-only artifacts: 0001, scripts/staging/**, src/lib/staging/**, StagingBanner, main.tsx guard import, supabase/functions/_shared/staging_guard.ts and its import line in each function, noindex meta, .env.development change, vitest exclusions/package script preflight, Maps-key emptying in .env/.env.development, the `externalEmbedsDisabled` hunks in BusinessMap.tsx/EventDetail.tsx/VenueDetail.tsx, src/test/stagingTransportGuard.test.ts, docs/identity/staging-environment.md and evidence/**, .gitignore bytecode lines (harmless, optional).

### Rollback (fail-closed)
Frontend: revert the gate only if a replacement gate exists. Database: never restore guest/browser write policies or grants, never restore the auth.uid()-dependent guard, never re-grant private organizer columns or direct organizer writes to anon/authenticated. If a reviewed consumer breaks, add a narrowly authorized SECURITY DEFINER projection instead. Staging-only guards may be removed only together with retiring this staging copy.

### Readiness review
Remaining gaps: unchanged legacy submitter authority, historical-migration test fixtures and unenumerated hosted settings/cron/provider inventory. Risks: user-clicked outbound navigation and meta-CSP limits. Recommended next: separately authorized portable-diff/source-journal review, with acceptance and fail-closed rollback specified in the signed-in closeout. Exclusions: Prompt 3+, native ticketing, publishing, source writes/provider activation. Safe to review the evidence; no promotion or next phase is automatically authorized.
