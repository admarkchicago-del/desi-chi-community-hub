# Phase H4 — Account Hub Real Data & Trust Hardening (plan)

Checkpoint: c5d8db28. Frontend stays unpublished. No inventory, save-row, gate or account mutation.

## Audit findings (verified this turn)

- `src/data/dashboardMock.ts` is imported by 4 files: `Header.tsx` (mockNotifications unread badge), `DashboardLayout.tsx` (unread badge), `DashboardHome.tsx` (mockItems, mockSaved, mockNotifications, mockUpcomingEvents, mockExpiringDeals), `MyPosts.tsx` (mockItems), `Notifications.tsx` (mockNotifications, local state only).
- `src/data/dashboardPhase2Mock.ts` is imported only by `DashboardDeals.tsx` (mockDeals).
- `SavedItems.tsx` is already the H3 real implementation (no mock import).
- `Header.tsx:169` links `/dashboard/posts`; real route is `/dashboard/my-posts`.
- `DashboardLayout.tsx:42` renders an inert "Search your dashboard…" input.
- `DashboardHome` hardcodes `completion = 60` and "Chicago, IL · Community member"; only the Directory count is real (`useOwnerBusinesses`).
- `profiles` has only `display_name`, `avatar_url` (owner-read RLS). No location column.
- Private notification rows exist only per module: `job_notifications` and `marketplace_inquiry_notifications` / `marketplace_listing_notifications` have `recipient_user_id` + `read_at`, but their SELECT policies also allow staff (`OR *_is_staff`). `event_notifications` is staff-only (email outbox, not a user inbox). No producers for Directory, News, Reels, TV, Deals user notices.

## Mock inventory classification

| Use | Class |
|---|---|
| Header / DashboardLayout unread badge | a. H4 |
| DashboardHome counts, completion, location, messages, pending, upcoming events, expiring deals, recent activity | a. H4 |
| MyPosts list | a. H4 |
| Notifications page | a. H4 (honest state) |
| Saved count / Saved page | b. replaced by H3 (Home must switch to H3 count) |
| DashboardDeals `mockDeals` (Phase2 mock) | c. owned by Deals module page — flag only; fixing it is deferred to a Deals pass unless you choose to include it |
| mockUpcomingEvents (attendee tickets) / mockExpiringDeals (claimed vouchers) | d. deferred — shown as CTA, not data |

## Recommended H4 boundary

Account shell + DashboardHome + MyPosts + Notifications honesty + Header fixes. No unified row facade: My Posts becomes a **module summary/handoff hub** built on existing owner contracts. Rationale: each module already has auth.uid()-scoped owner reads with module-specific lifecycle; a cross-module row view would duplicate eight lifecycle rules and widen projections. A single new additive read (`account_hub_summary_v1`) is used only for exact counts where client-side counting would need multiple broad reads.

## Source-of-truth matrix

| Widget | Source | If not producible |
|---|---|---|
| Directory | `useOwnerBusinesses` (existing) | — |
| Marketplace | owner listings hook used by `DashboardMarketplace` | gate does not hide owner's own rows; show count |
| News | contributor articles (DashboardNews) + own `news_story_submissions` | count split: articles / submissions |
| Reels | creator list API from `DashboardReels` | — |
| TV | `videos_workspace` owner rows (DTV) | — |
| Events | organizer-owned events via existing organizer contract | "Not an organizer" CTA |
| Jobs | employer-owned jobs + own applications | separate employer/candidate rows |
| Deals | owner business deals via existing merchant contract | "No business linked" CTA |
| Saves | H3 `src/lib/saves/service.ts` total | — |
| Messages/inquiries | `marketplace_inquiries` where seller_user_id = auth.uid() and seller_read_at is null; job `employer_messages` for own applications | label per module, no combined fake number |
| Pending / needs changes | sum of module statuses from summary RPC | per-module "unavailable" |
| Profile name/avatar | `profiles` owner row + auth email | — |
| Profile completion | computed from real fields only: display name, avatar, email confirmed (3 checks, shown as "2 of 3 done") | — |
| Location | shared `UserLocationProvider` selection labelled "Browsing: X" (not a profile claim); omit if none | omitted |
| Upcoming tickets / expiring vouchers | deferred | CTA to Events / Deals |
| Recent activity | removed in H4 | — |

Unknown is never rendered as 0: each tile has loading / value / error+Retry / unavailable+CTA.

## Notifications decision

Real producers exist only for Jobs and Marketplace. Default plan: remove all fake unread badges/dots; Notifications page shows an honest "Central notifications aren't available yet" state with links to Marketplace inquiries and Jobs pages where those module notices already live. No new outbox/producers.

## Files likely changed

- `src/components/layout/Header.tsx` — route fix, remove mock badge, keep desktop/mobile menu parity, keep redirect/staff routing untouched.
- `src/components/dashboard/DashboardLayout.tsx` — remove badge and inert search input.
- `src/pages/dashboard/DashboardHome.tsx` — real tiles, profile checklist, location label, remove activity/mock lists.
- `src/pages/dashboard/MyPosts.tsx` — module hub: per module count, status breakdown, Manage / Create / Open-public links using existing canonical helpers (`/dashboard/businesses`, `/dashboard/marketplace`, `/dashboard/news`, `/dashboard/reels`, `/dashboard/videos`, `/dashboard/events`, `/dashboard/jobs`, `/dashboard/deals`; edit routes such as `/dashboard/marketplace/:id/edit`, `/dashboard/news/:id`, `/dashboard/reels/:id` reused only where they exist).
- `src/pages/dashboard/Notifications.tsx` — honest state.
- New `src/lib/account/summary.ts` + `src/hooks/useAccountSummary.ts` (React Query key includes `user.id`; cleared on sign-out).
- Delete `src/data/dashboardMock.ts` once no imports remain.
- Migration (new, additive): `account_hub_summary_v1()` — SECURITY DEFINER, `search_path` pinned, returns per-module `{owned, pending, needs_changes, published}` counts filtered by `auth.uid()` only, no staff branch, no row data; `REVOKE ALL FROM public, anon; GRANT EXECUTE TO authenticated`.
- Tests: `src/test/accountHub.test.tsx`, SQL contract test running the migration chain.
- `AGENTS.md` (one rule), `roadmap.md`, `.lovable/home-h4-closeout.md`.

## Security / data-flow contract

- No user id passed from browser; RPC uses `auth.uid()`; returns NULL-safe error when unauthenticated.
- Member facade never ORs staff predicates; staff viewing their own hub sees only their own items.
- Counts only, no PII, no titles in the RPC; module pages keep their own projections.
- Own items that are rejected/expired/removed still count and link to the module manage page.
- Query cache keyed by user id and reset on auth change, preventing previous-user flashes.
- No logging of profile fields or counts with identity.

## UX state matrix

| Surface | Loading | Success | Empty | Error | Unavailable |
|---|---|---|---|---|---|
| Home tile | skeleton | exact number + link | "None yet" + create CTA | message + Retry (tile only) | CTA, no number |
| My Posts module card | skeleton | counts by status + Manage | create CTA | Retry per card | role CTA (e.g. organizer setup) |
| Notifications | — | — | honest not-available | — | links to module inboxes |
| Header badge | none | none | none | none | none |

## Validation checklist

- SQL: migration chain in isolation; user A vs user B counts; anon denied; staff user gets only own counts.
- Unit: no file imports `dashboardMock`; Header link is `/dashboard/my-posts`; no search input in layout; unknown renders not "0"; per-tile error+Retry isolation; account switch clears cache.
- H1/H2/H3 regression suites; targeted lint on changed files; preview compile.
- Browser: signed-out `/dashboard` redirect; authenticated desktop 1280 and mobile 390 (menu parity, no overflow, links resolve).
- Before/after aggregate counts of saves and module inventory unchanged.

## Deferred

Central notification inbox and producers, attendee tickets/vouchers widgets, recent activity feed, profile location field, DashboardDeals mock replacement, dashboard search, personalization.

## Pre-existing issues to flag

Existing Header lint error; `DashboardDeals` uses Phase 2 mock; base notification policies include staff access (fine for staff tools, not reused for member views).

## Choice for you

1. Notifications: keep the honest "not available yet" page (recommended), or include a read-only list of your own Jobs + Marketplace notices (needs one more small owner-only read, Directory/News/Reels/TV/Events/Deals would still show none).
2. Include replacing the sample data on the Deals dashboard page in H4, or leave it for a Deals pass (recommended: leave, flagged).
