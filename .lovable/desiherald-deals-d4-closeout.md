# DesiHerald Deals D4 — Supply Activation Closeout

## Shipped
**Database**
- `deals_business_activation` — one row per Directory business, canonical funnel stage (identified → qualified → contacted → invited → accepted → deal_started → deal_submitted → activated), derived server-side by the `deals_sync_activation` trigger on the real deal lifecycle.
- `deals_outreach_log` — staff outreach with channel, outcome, note, follow-up date.
- `deals_business_invitations` — 64-char tokens, expiry, revoke, single use.
- `deals_launch_settings` — pilot targets/thresholds.
- Staff RPCs: `admin_deals_prospects`, `admin_deals_upsert_prospect`, `admin_deals_assign_prospect`, `admin_deals_log_outreach`, `admin_deals_invite_business`, `admin_deals_revoke_invitation`, `admin_deals_activation_overview`, `admin_deals_followups`, `admin_deals_supply_gaps`, `admin_deals_pilot_readiness`.
- Public RPCs: `deals_invitation_preview` (PII-free), `deals_accept_invitation` (requires an approved Directory ownership claim — never grants ownership).

**Frontend**
- `src/lib/deals/activation.ts`, `src/hooks/useDealsActivation.ts`
- `src/pages/admin/AdminDealsActivation.tsx` — Overview funnel, Supply Gaps (city/category), Prospect Pipeline with 0–8 qualification score, Follow-up queue, Pilot Readiness.
- `src/pages/DealsInvite.tsx` — public invitation acceptance.
- Routes registered: `/admin/deals/activation`, `/deals/invite/:token`; sidebar entry "Deals Activation".

## Canary verification (26/26 PASS, data removed)
Prospect create + no duplicate; assignment; non-staff assignee rejected; outreach logged with correct actor and stage advance; invitation issue/accept/reuse/expired/revoked/bad-token; non-staff blocked from prospects and invites; unauthorized accept blocked with a clear "claim the business first" message; draft → submit → approve advancing activation stages; funnel counts; readiness and supply-gap views excluding test data; audit entries written; invitation preview leaks no email or phone.

## Live state after cleanup
Deals: 0 · Activation records: 0 · Invitations: 0 · Outreach: 0. Baseline is clean; supply activation can begin against real Directory businesses (19 eligible).

## Pilot readiness (live)
Not ready — 0 active deals, 0 publishing businesses, 0 categories, 0 cities against targets of 25 / 10 / 5 / 3.
