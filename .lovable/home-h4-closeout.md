# H4 — Account Hub Real Data & Trust Hardening (closeout)

Frontend not published. No inventory, save rows, gates or accounts modified. No ML/personalization.

## Shipped
- Removed `src/data/dashboardMock.ts`; no imports remain.
- Header: My Posts -> `/dashboard/my-posts` (desktop menu + new mobile sheet entry); fake unread badges removed. Staff routing/redirects untouched.
- Dashboard shell: inert "Search your dashboard" input and mock bell dot removed.
- DashboardHome: real profile (profiles row + email confirmation, "N of 3 steps"), location shown only as "Browsing: X" from shared picker, exact owner counts per module, unread Marketplace inquiries, own job applications, pending total; error banner + Retry; unknown never shown as 0 (Saved tile is an "Open" link — no total contract).
- My Posts: module hub (9 cards) with status breakdown, Manage + Create using existing routes; organizer CTA when not an organizer.
- Notifications: honest "not available yet" with links to module inboxes.
- Migration `0007_account_hub_summary_v1`: SECURITY DEFINER, pinned search_path, auth.uid() only, anon revoked.
- Fixed regen-induced TS2589 in discovery/saves/deals RPC wrappers via shared `src/lib/rpcCall.ts` type.

## Validation
- `bunx vitest run src/test`: 15 files, 101 tests passed (new: accountHub, accountHubSql — own vs other user, no staff bypass, anon denied).
- `tsgo -p tsconfig.app.json --noEmit`: clean.
- Lint on changed files: existing Header `any` (line 65) remains; MyPosts fast-refresh warning.
- Browser (dev preview, injected session): signed-out `/dashboard` -> `/auth?redirect=/dashboard`; dashboard, my-posts, notifications at 1280 and 390 with no horizontal overflow; real counts rendered.

## Deferred
Central notification inbox/producers; attendee tickets and claimed-voucher widgets; recent activity; saved total; profile location; DashboardDeals Phase 2 sample data (owned by Deals); dashboard search.
