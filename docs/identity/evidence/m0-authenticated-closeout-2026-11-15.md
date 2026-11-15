# Prompt 2 signed-in closeout — staging only

Starting revision: `73e4f9c8ebbda6b1363781c82fbdd1baa92010ed`. Its separately authorized migration 0003 (event-series active-organizer public reads) and journal/snapshot are preserved unchanged. This run adds no application, database-schema, provider, deployment, publication or source-project changes. Saved closeout revision is the commit containing this document (reported in chat).

## Session and target
Exact-origin preflight passed before runtime. Project tools confirmed the assigned staging ref/origin and session binding. The bridge environment initially reported `signed_out`; the supported `lovable auth-session --json` current-account path succeeded for the sole existing user, without creating an account. Provider `getUser`, current session and authenticated `events_my_organizers` were verified in the running app; verified identity matched the session actor and issuer matched staging. No JWT was forged; no service key was used. The same checks passed after cleanup. No account identifier, email, token, cookie or raw storage is retained here.

## Real-session HTTP results
`m0_authenticated_probe.py`: member **30/30**, owner **33/33**, genuine temporary platform admin **30/30**, role-removed owner **33/33** = **126 passed / 0 failed**. These are actual JWT requests, not SET ROLE substitutes. Every phase re-verifies the provider user.

- Each phase tests INSERT/PATCH/DELETE/conflict-upsert on all three populated dormant tables and both alternate RPCs. All browser identities including admin return explicit **403 / 42501**.
- Orders and tickets: member/owner/removed receive **200 / []** from RLS despite populated records (including this actor's synthetic buyer order); admin receives the authorized fixture row.
- Direct note, reviewer/time, invitation/contact columns and SELECT *: **403 / 42501**, including admin browsers. Safe public projection succeeds.
- Pipeline/verification: nonstaff get exact **400 / P0001 / Not authorized**; contact RPC gives **200 / []** to nonstaff. Admin pipeline, contacts and verification succeed; returned review note/reviewer match synthetic sentinel and real actor in memory only.
- Owner profile/contact read/edit and persisted readback succeed. Direct self-activation denied. Relinking to populated unowned business returns the exact canonical authorization error. Role removal rechecks every denial using the same actual session, not a new fabricated actor.

Additional HTTP regression **4/4**: migration 0003 anonymous active-series visible/inactive hidden; owner active-series visible/unrelated inactive hidden; anonymous draft hidden; owner edited profile/contact readback. Owner access to their own draft is intentionally preserved by canonical owner policy, not misclassified as a public leak. No new scan cleanup.

## Browser evidence
Fresh browser contexts/navigation restore the session and reload server capabilities between phases. Dashboard and organizer setup create/edit succeed through canonical RPCs; persisted edit was independently confirmed by database read. `/admin/events/activation` genuine staff review performs Suspend then Verify, reads suspended/verified back through the UI; `/admin/events` Organizers displays synthetic contacts. Screenshots were inspected locally, not shipped with unredacted account chrome.

Owner, admin and role-removed sessions each exercised:
- `/events/m0-session-published/confirmation/<fixture-order>`
- `/organizer/events/<fixture-event>/checkin`
- `/organizer/events/<fixture-event>/attendees`
- `/organizer/events/<fixture-event>/reports`

All **12 gate checks** render the static gate and make **zero dormant-table requests**. Public list/detail/registration work in all three phases. Registration href is inspected, never followed. Role-removed `/admin/events/activation` exposes no Verify control after fresh navigation. All captured outbound traffic stayed on localhost and approved staging; no safeguards relaxed. No network air gap claimed.

## Failures investigated, not relabelled
Initial fixture batch referenced nonexistent businesses.is_test: entire batch rolled back (0 events/organizers verified), then corrected to an ordinary synthetic pending business. Personal-organizer uniqueness prevented assigning two profiles: no mutation from that failed statement; completed UI fixture removed, only the populated active test organizer assigned. Initial UI automation raced save/refresh and selected an incorrect gate phrase; scripts corrected to real headings and awaited reload completion. Admin UI refresh resets the tab to Supply, requiring reopening Organizers after each action; this is existing behavior, not an authorization defect. A draft-hidden assertion under the actual owner returned their own draft, as canonically intended; anonymous public hiding was separately verified. Final runs passed; no application fix required.

## Restoration
Before/after: users **1→1**, sessions **1→1**, roles **0→0**, profiles **0→0**, organizers/events/series/orders/tickets/tiers/businesses/claims/audits/email-log **0→0** each. Current login remains usable; password/email/MFA/settings were not changed and no logout occurred. Only synthetic fixture rows and five generated test audit entries were removed. Five blocked notices were observed mid-run: two this run and **three pre-existing** dated 2026-11-14 (before this run). Cleanup removed only this run's organizer-scoped notices; three older null-reference blocked notices remain untouched. Prior ledger's all-zero cleanup statement did not inventory these notices. No deliveries occurred.

## Focused checks and readiness
Preflight self-test **12/12**, transport guard **4/4**; automatic preview build **OK** (latest observed 01:16:12 UTC). Historical broad suite remains **383 passed / 2 failed / 230 skipped / 20 failed files** due to removed historical migration fixtures; not rerun and not claimed green. Supporting historical DB role harness remains 116/116; unchanged anonymous checks not rerun unnecessarily.

Required remaining Prompt 2 signed-in API and staff UI checks are now met on staging. No Prompt 3 authorization or production readiness certification follows. Safe next scope: a separately authorized review of the portable M0 diff and source journal, not deployment. Exclude native admissions/payments, identity models, workspace features, provider enablement and other scan findings. Dependencies/risks remain hosted Auth hook/settings and SQL-only cron visibility, broader provider inventory, meta-CSP/user-clicked outbound navigation, unchanged legacy submitter authority, historical test fixtures. Source/publish state untouched; no source tools used.

Rollout requires explicit approval and newly versioned portable migrations after the source journal, never copied journals/snapshots/staging guards. Acceptance: repeat populated member/owner/admin deny/read checks, safe public/owner/staff workflows, zero-fetch gates and role removal. Rollback must retain browser dormant-write and private-note denials, RPC-only organizer writes and a replacement static gate; never restore permissive ACLs. Prompt 3 remains stopped.