# DesiHerald News — N7 Editorial Operations, Audience Growth & Contributor Management (Closeout)

## What shipped

### Backend (server-authoritative)
- **Contributor model**: `news_contributors` with lifecycle (`prospect → invited → active → inactive/suspended/archived`), primary editor, activation milestones, and activity tracking.
- **Coverage matrix**: `news_contributor_sections`, `news_contributor_topics`, `news_contributor_locations`.
- **Recruitment**: `news_contributor_invitations` (single-use, expiring tokens), `news_contributor_outreach`, `news_contributor_notes`.
- **Assignments**: `news_assignments` bridging demand signals (search gaps) to published stories, with duplicate protection and conversion to articles.
- **Reporting RPCs**: `news_ops_pipeline`, `news_ops_aging`, `news_ops_coverage`, `news_ops_search_gaps`, `news_ops_editor_workload`, `news_ops_activation_funnel`, `news_ops_throughput`, `news_ops_cadence`.
- **Guardrails**: `news_ops_guard_contributor_write` blocks non-active contributors from creating drafts; all ops functions are staff/admin-gated, `search_path`-pinned, revoked from `PUBLIC`/`anon`, and write to `admin_audit_log`.
- **Configurable thresholds**: `news_ops_settings` (stale drafts 10d, review wait 48h, approved-unscheduled, dormant contributor window, gap minimum searches).

### Frontend
- `src/lib/news/ops.ts` — typed client for every operations RPC plus coverage-health scoring.
- `src/pages/admin/AdminNewsOperations.tsx` — four-tab console: Pipeline (throughput + aging buckets + editor workload + activation funnel), Contributors (search/filter, add prospect, invite, deactivate, invitation ledger), Assignments (filter, create, cancel), Coverage (section/topic/state supply vs demand, plus "reader demand with no story" → one-click assignment).
- `src/pages/AcceptNewsInvitation.tsx` — public `/news/invite/:token` landing; server validates the token and grants the contributor role on acceptance.
- `src/pages/dashboard/DashboardNews.tsx` — contributors now see newsroom assignments in their workspace.
- Route + sidebar entry (`/admin/news-operations`, gated on News view).

## Verification
- Fix migration resolved 6 canary regressions (profile display names, topic labels, city/state joins, News event-type filters, invitation token generation).
- All 12 reporting RPCs re-run green against the live database; invite → invitation ledger → revoke → archive verified end-to-end.
- Browser smoke test of all four tabs passed with no runtime errors; canary records cleaned up afterwards.
