# H4.1 — Account Hub correction pass

## Boundary and checkpoints
- Requested/start checkpoint verified: `56139dfe05a33c1f643a310e7ea283b8a6b70495`.
- Latest observed automatic code checkpoint before this documentation update: `aeffbde9d755ed2d73d7ca2f93683fd383d68ae7` (not asserted as the final documentation commit).
- Development/editor preview only; no frontend publishing/deployment or independent subagents.
- One additive shared-database migration applied: `0008_account_hub_module_summary_v1.sql`; 0007 was not edited. No inventory, account, existing content, saves, launch gate, RLS, or lifecycle mutations were performed.

## Implementation
- Nine allowlisted module calls, each selecting only its authoritative ownership tables; caller identity exclusively from auth.uid(). STABLE SECURITY DEFINER with public, pg_temp pinned search_path; anon/PUBLIC revoked, authenticated granted, invalid keys raise 22023 and signed-out identity raises 42501. No staff bypass.
- Retired authenticated execution of old aggregate, retaining migration-chain compatibility; added idx_news_submitted_by.
- Exact version/module validation, plain-object envelope/counts/capabilities validation; all counts finite nonnegative integers. Missing or unexpected required capabilities/envelope fields rejected. Invalid responses throw, never coerce to zero.
- Nine independently keyed queries include user identity and module; AbortSignal passed into RPC. No previous-account placeholders.
- Dashboard tiles and My Posts cards independently load/error/retry. Capability widgets require their successful originating envelope; Needs Action never shows partial numeric totals. Failed Events never implies organizer setup. Profile remains independent; Saves remains Open without total.
- Header mobile SheetDescription added; metadata narrowed from unknown; My Posts config moved to lib/account/postModules.ts without route/label changes. Updated architecture rule in AGENTS and separate H4.1 roadmap checkbox.

## Automated evidence
- Final full `bunx vitest run`: **151 tests, 18 files passed**, including H1/H2/H3/H4 and H4.1.
- Full isolated PGlite migration journal applied in accountHubSql tests. All nine module keys assert A/B counts; distinct read/unread inquiry and application counts, organizer/employer flags; staff-role fixture with no content returns empty caller counts; anon/signed-out/invalid rejection, old aggregate denied, grants/STABLE/SECURITY DEFINER/search_path/index assertions.
- Broken TV fixture demonstrates Directory still succeeds. Client rejects null/wrong version/wrong module/missing or non-object counts/negative/fractional/NaN/Infinity/string counts and malformed capabilities. My Posts component test proves eight successful neighbor cards survive Events failure, with local Retry and no invented setup. Hook test demonstrates account-switch isolation and cancellation of stale pending reads.
- `tsgo -b --noEmit`: exit 0, no diagnostics.
- Targeted eslint over all nine changed TS/TSX files: exit 0, no errors or warnings.
- Latest observed harness entry: **build OK** at 2026-11-06T00:23:57Z. No manual build invoked.
- Existing regression-suite React Router future-flag warnings remain; unrelated full-repository lint was not run.

## Authenticated browser evidence
- Playwright against http://localhost:8080, restored requesting user's injected session; no save/content mutations and no other account selected.
- Signed-out /dashboard redirects to /auth?redirect=%2Fdashboard.
- Real authenticated Dashboard reads all nine module envelopes with zero Retry buttons.
- Read-only response interception makes Events fail: Dashboard keeps neighbors available and labels Needs Action partial/unavailable; My Posts retains eight usable Manage neighbors and Events Retry, without organizer setup assumption. Removing interception and clicking Retry recovers Events.
- Dashboard, My Posts and Notifications checked at 1280x1800 and 390x1800: no horizontal overflow. Public desktop account dropdown preserves My Posts link; fully opened 390px Sheet preserves account links and has aria-describedby. Screenshots inspected, including partial Dashboard, My Posts and completed Sheet animation.
- No missing-description warning remains. **Not a globally warning-free browser run:** existing preview-wide function-component ref warnings affect App/providers/layout, React Router future warnings remain, and an unrelated existing Home image returns HTTP 400 (`Aboutusheader-min.jpg`). No new module read error outside deliberate fault injection. No global warning suppression or unrelated fixes performed.
- Browser evidence/scripts under /tmp/browser/h41 are temporary, not durable deliverables. External shareable preview/production was not tested or published.
- SQL cross-user/staff security verified with isolated fixtures, not by switching live accounts. Hooks exercise client cache switching in fixtures. Live browser uses the requesting user's session only.

## Data preservation
Before and after direct connected-database SELECTs:

| Source | Before | After |
|---|---:|---:|
| saved_jobs | 3 | 3 |
| saved_listings | 2 | 2 |
| reel_saves | 19 | 19 |
| deal_saves | 0 | 0 |
| content_saves_v1 | 0 | 0 |

Migration is DDL plus read-only function definitions. Changed account clients contain no INSERT/UPDATE/DELETE/upsert/save calls. Browser observed zero direct table write requests; other POST RPCs were existing public discovery/search, launch-status reads and saved_state_v1 reads. All SQL fixture writes were isolated PGlite, never the connected database. Inventory row counts were not independently snapshotted; no inventory write path was run.

## Deferred unchanged
DashboardDeals sample replacement, central notifications/producers, personalization, payments, saved totals, tickets/vouchers and Marketplace activation remain outside scope. No additional user choice or credential blocker.
