# DesiHerald — step-by-step Lovable implementation prompts

Prepared November 14, 2026. These prompts implement [MASTER_PLAN_V3.md](MASTER_PLAN_V3.md), based on the reviewed Personal, Business and Events Studio mockup. They replace the five prompts in README.md and eight prompts in MASTER_PLAN_V2.md.

## How to use

1. Open the existing DesiHerald Lovable project. The historical project identifier is `b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68`; confirm the active project and current source before editing.
2. Attach/upload the updated master plan to that project chat. The dashboard screenshot and revised mockup are visual references only; the master plan contains the complete required behavior, so an inaccessible local mockup must not block the work.
3. Copy **one numbered prompt at a time**, beginning with Prompt 1. Let Lovable finish, verify and report before moving on. Each block is ready to paste.
4. Keep the master plan and implementation contract in the application repository as requested by Prompt 1, so later steps can reload them.
5. Steps 1–13 form the core implementation. Steps 14–16 are separate optional releases. Prompt 13 produces a release package; it does not authorize production deployment.

Do not paste all prompts as one build request. A screen with hidden buttons is not proof that direct API access is blocked.

## Prompt 1 — Baseline, operating contract and isolated environment

Expected result: current architecture inventory, confirmed test target and implementation ledger. No live mutation.

```text
Act as the IAM/CIAM architect and lead engineer for the existing DesiHerald application.

Read the attached MASTER_PLAN_V3.md and the actual repository instructions. Save the plan as docs/identity/MASTER_PLAN_V3.md and create docs/identity/implementation-contract.md plus implementation-status.md. Do not replace existing application code from a historical source snapshot.

This is a READ-ONLY baseline for application/backend state. Confirm the project, current source revision, pending changes, auth provider, schema/migration journal, Auth configuration, storage, Edge Functions and frontend deployment targets. The old source commit and counts in the plan are historical, so recheck them. Reconcile pending central-admin work.

Inventory routes, components, canonical tables, ownership columns, RPCs, grants, policies, storage and notification paths for all eight modules: Business Directory, Marketplace, News, Reels, Videos/TV, Events, Jobs and Deals. Include personal profile/posts/needs/saves/messages/applications, own-job applicants, receipts and account settings.

Prove whether an isolated disposable local/staging database, Auth, storage and function target is available. A Lovable draft, unpublished frontend or Git branch is not isolation. Do not assume retired Test/Live functionality exists. If only a live backend is connected, prepare implementation files/migrations for later application and state the exact environment requirement; do not execute them there.

Record this operating contract:
- Follow MASTER_PLAN_V3.md, not the superseded V1/V2 prototypes.
- Preserve one human Auth account, three workspace experiences, current records/IDs and native moderation/billing workflows.
- Use live scoped capabilities and record ownership; never trust client roles or a workspace selector as authorization.
- No role-preview UI, simulated verification, fake production data, second AuthProvider or hardcoded sample accounts.
- No production migration/deployment, real invitations/messages/charges or new telemetry activation from these prompts.
- Apply mutations only to an explicitly verified isolated target. Continue preparing safe code when environment application is unavailable; never call unapplied work deployed.
- After each stage, report changed files/migrations, environment, tests actually run, results, skipped checks, remaining configuration and rollback.

Produce a module ownership/access inventory, dependency list and baseline test plan. Update the status ledger and stop after this baseline.
```

## Prompt 2 — Close existing Events access gaps

Prerequisite: Prompt 1. Expected result: M0 hardening and tested private-data boundaries.

```text
Read docs/identity/MASTER_PLAN_V3.md, implementation-contract.md and the Prompt 1 baseline. Implement only the M0 hardening stage on the verified isolated target; otherwise prepare the code and unapplied migrations.

Revalidate the historical ticketing and organizer findings before changing them. Inventory both table/column grants and all overlapping RLS policies, RPCs, triggers and service callers.

Close anonymous and ordinary authenticated direct writes to dormant ticket tiers, orders and tickets. Do not rely on auth.uid() being non-null to block writes. Remove/replace obsolete guest-write policies and permissive paths while retaining explicitly authorized service workflows. Protect private organizer verification notes and review evidence through narrow projections/column privileges.

Gate legacy attendee, check-in, ticket-confirmation and financial reports while native admissions/payments are disabled. Do not fetch hidden private data and merely hide its rendering. Preserve public event discovery, approved organizer details and external registration links.

Keep canonical moderation, claims, business billing and central-admin authorization intact. Do not install the superseded business-only SQL package.

Verify through actual database/API calls in isolation that anonymous and ordinary authenticated clients cannot fabricate orders/admissions, read private notes or reach gated data through alternate RPCs. Confirm public browsing and valid external registration still work. Use synthetic fixtures; no live exploit attempts.

Record the policy/grant diff, actual results, untested paths and a rollback that does not reopen the vulnerable write paths. Finish this stage only.
```

## Prompt 3 — Human authentication, recovery and real step-up verification

Prerequisite: Prompt 2. Expected result: shared authentication/security foundation.

```text
Follow the saved V3 master plan and operating contract. Implement the CIAM foundation before exposing privileged workspace controls.

Preserve the existing password/Google integration, profile trigger, profiles.id versus profiles.user_id mapping and one AuthProvider/client. Verify signup, email confirmation, safe return URLs, OAuth cancellation/errors, recovery/reset, refresh, logout, suspended accounts and enumeration-resistant resend/recovery responses. Use exact trusted callback origins; do not add a competing OAuth client.

Implement shared Account & security behavior for the actual human: supported email/password/sign-in-method changes, MFA enrollment/challenge, supported recovery, session review/revocation, preferences and private-data/account-closure entry points. Record provider limitations and distinguish functional controls from unavailable ones. Never fake backup codes, devices or successful deletion.

Create a reusable server-enforced step-up contract. Use verified session/assurance and recent authentication-method evidence, with the proposed 10-minute sensitive-action window from V3. Token refresh alone is not fresh authentication. Require MFA for the defined privileged operations and maintain a narrow enrollment path. Recheck live permission, exact target and action after verification; a client boolean must never authorize a write.

Ensure restrictive database/API checks cannot be bypassed through permissive RLS, alternate routes, provider endpoints or service-role handlers. Account linking, factor removal and recovery must not create a weaker bypass. Preserve existing stricter platform-admin MFA.

Audit installed SDK/backend support before considering passkeys. Keep experimental passkeys separately disabled until provider/origin/recovery readiness is proven; they do not block core dashboards. Document actual session-token revocation behavior rather than claiming immediate invalidation without evidence.

Test with synthetic accounts, including low assurance, stale/replayed verification, wrong session/action, cancelled recovery, safe redirects and privilege revocation during verification. No production provider settings or real account credentials are changed by this stage. Update evidence and status.
```

## Prompt 4 — Shared entities and facet-specific membership

Prerequisite: Prompt 3. Expected result: M1–M2 identity/ownership foundation.

```text
Apply the V3 master plan and operating contract. Implement the shared identity registry and governed ownership mapping.

Preserve profiles.id and profiles.user_id, businesses, event_organizers, events, existing IDs/slugs, billing plans, verification and claim workflows. Add entities and nullable unique entity links to existing business/organizer facets. Do not replace the native domain tables or add a second signup trigger.

Create protected entity memberships and facet-scoped role bindings/grants. One unscoped membership role is insufficient: demonstrate a user who is business owner and organizer analyst on two facets of the same entity. Use a normalized role-binding structure or equivalent checked design from V3. Event-limited staff assignments remain separate.

Backfill only from verified canonical ownership. Merge a business and organizer identity only when the explicit link and canonical owner mapping agree. Quarantine unresolved/unmapped/conflicting rows; do not infer ownership from a name, slug or unverified email. Respect the existing organizer-count constraints unless an intentional migration changes them.

Synchronize transfers, claims, suspension and revocation through governed native workflows. State which facets a transfer covers; check authority for all affected facets before transferring a shared identity. Reconcile owners, role bindings, grants, pending invites and event assignments transactionally. Do not remove unrelated valid grants or let old submitter/owner shortcuts survive a migrated transfer.

Keep consumer_only/pro_enabled a server-derived navigation hint only. Create/claim/join clicks grant no authority. Clients cannot write owners, role bindings, grants, verification or tier hints directly.

Verify additive/idempotent migrations, exact backfill mapping, concurrent ownership changes, shared-facet separation, preserved URLs and negative escalation tests. Regenerate types, record exceptions and keep professional activation flags disabled until native module authorization passes.
```

## Prompt 5 — Permission engine, invitations, actors and bootstrap

Prerequisite: Prompt 4. Expected result: real scoped authorization and team lifecycle, ready for native adapters.

```text
Read and implement V3 Sections 3.1–3.4 under the operating contract.

Build private current-caller capability helpers and a machine-readable permission manifest. Bind decisions to the canonical resource owner, entity/facet/module/event, live active grants, expiry, lifecycle, entitlement and required assurance. Deny by default. Use fixed search paths, qualified references, narrow execution grants and RLS. Audit elevated server paths explicitly; never return service credentials or broad Auth directories.

Implement the V3 templates: owner, admin, content editor, analyst, ad_manager, billing manager, event coordinator and door staff. Personal ownership remains its own baseline. Admin cannot grant owner/admin/billing/export/transfer or permissions they lack. Owner assigns supported non-owner roles only in authorized facets. Event assignments need explicit event IDs and validity windows. Platform roles remain separate.

Implement invitation creation, verified-recipient acceptance, expiry, replay prevention, role changes, revocation and safe roster access. Hash tokens, recheck issuer authority on acceptance, preserve the owner and audit the actual human. Use only synthetic recipients and a test mail sink; no real invitations.

Implement the M4 foundation now: actors with a checked profile/entity exclusive arc and deliberately safe public projection, plus one private bootstrap returning current-user data, authorized workspaces, scope-specific capability hints, public actors and task assignments. Public actor visibility is not module eligibility. Refresh live memberships even if a cached consumer hint is stale.

Add a read-only My access contract. Do not ship a role-preview control or self-service grant editor. Do not expose new team operations through unrefactored native APIs yet.

Test cross-entity/facet access, forged actor IDs, escalation/delegation ceilings, stale JWT role metadata, revoked/expired membership, forwarded/replayed invites, shared-entity role differences and least-privilege projections. Record actual SQL/API results and complete this foundation before UI work.
```

## Prompt 6 — Personal and Business authorization across native modules

Prerequisite: Prompt 5. Expected result: working native read/write boundaries for every visible feature.

```text
Follow V3 and the operating contract. Refactor the existing Personal and Business module authorization before building the dashboards.

Use the Prompt 1 ownership inventory to map native reads/writes, RPCs, storage, uploads, signed URLs, realtime, notifications and exports. Preserve legitimate personal workflows in Directory, Marketplace, News, Reels, Videos/TV, Events proposals, Jobs and Deals. Add organization-owned operations only through explicit native adapters and constrained FKs; do not blindly migrate every record into a new generic content table.

For every operation verify the human, canonical owner, module-specific grant and lifecycle. Keep creator/submitter attribution distinct from current authority on organization-owned records. Never retain an OR branch that lets a removed creator manage a migrated organization record.

Enforce the important splits:
- Personal job applications are private to the applicant.
- Applicants to personal job posts require job-owner authority.
- Business applicants require jobs.applicants.read; editing a job does not grant it.
- Personal versus organization inboxes, notifications, receipts and activity totals remain separate.
- Business admin/editor do not automatically gain billing; analyst sees aggregates only.
- Ad manager does not gain organic brand posting, payment-method access or unrestricted spend.
- Article/story submission does not confer platform editorial publication rights.

Protect private columns and storage objects even if a public parent record is readable. Generate upload authorization only after current permission checks. Do not perform a broad RLS relaxation for convenience. Native event-management authorization is completed in Prompt 7; keep that new access gated meanwhile.

Build positive and denial tests using two people and two businesses, including guessed IDs, forged owner changes, revoked former creators, applicant/inbox/media leaks and alternate endpoint paths. Record any feature still unavailable because its native API is not safely adapted; the UI must not display a working action for it.
```

## Prompt 7 — Event authorization and event-only assignments

Prerequisite: Prompt 6. Expected result: M3 event operations governed by current scope.

```text
Implement V3's event authorization stage under the operating contract, preserving existing event acquisition, moderation and external registration behavior.

Add/backfill organizer_entity_id from validated mappings while preserving organizer_id, business_id, venue_id, lifecycle fields and public URLs. Enforce facet/entity consistency on writes. Leave ambiguous imports outside delegated Studio and document them.

Refactor can_manage_event, is_event_organizer, events_guard_privileged, events_my_organizers, events_my_events, events_upsert_organizer and their actual current equivalents together with policies and workflow RPCs. On migrated organization-owned events, submitter_id is audit metadata and must not authorize a removed member. Keep explicit migration routing for unresolved legacy personal drafts rather than a permanent union of old and new authority.

Implement exact operation grants. Owner/admin may operate authorized organizer events subject to moderation. Coordinators receive read/edit/submit and limited attendee/message operations for explicitly assigned events, not organizer-wide creation, cancellation, brand posting, exports or billing. Check-in requires its own assignment; the admission function remains disabled until Prompt 14. Cancellation needs events.cancel and the appropriate confirmation/step-up policy.

Validate event ID, organizer/entity, occurrence where applicable, assignment window, current membership and event state on every operation. Venue/co-host/sponsor relationships never imply management access. Expose only allowed fields; protect ownership, review state, private notes and attendee contact data from mass assignment.

Test another-event ID substitution, another organizer, expired staff access, creator revocation, owner transfer, suspended organizers, stale direct URLs and unauthorized cancellation/export. Keep native ticketing and dormant attendee/scan routes gated. Update evidence and status.
```

## Prompt 8 — Shared dashboard shell and safe switching

Prerequisite: Prompts 3–7 passed. Expected result: one consistent shell with independent workspace and author context.

```text
Use the V3 dashboard specification and reviewed screenshot/mockup as the design reference. Apply the operating contract.

Refactor DashboardSidebar/Layout, header/mobile menus and relevant providers using the project's existing components, colors and responsive conventions. Do not transplant the standalone mockup code.

Keep three independent values: signed-in human, active workspace/resource and public posting actor. A workspace switch must not silently change an authorized public actor. The signed-in human never changes. Show actual available businesses/organizers/event assignments from bootstrap, including multiple memberships; a new personal-only user sees no fabricated professional workspace.

Build shared All modules, Notifications, Account & security, My access and Support. My access is read-only. Omit Preview role, simulated verification, sample names, sample counts and preview-only actions.

Use scoped capabilities to show tools, with real server authorization already in place. An invalid deep link must fail before private data loads. Keep public browsing usable during private bootstrap failure. Distinguish loading, empty, no-access, pending, revoked, suspended and error states.

Key caches/drafts by session, person, owner, module and event. Cancel/discard late responses when context changes, clean up realtime subscriptions and clear private state on logout/account change/revocation. Protect unsaved drafts. Revalidate restored workspace/actor IDs; local storage grants no permission. Default sign-in to a safe requested path or Personal.

In native composers, display record owner and public author; require explicit alignment or the correct workspace before submission. RSVP, ticket purchase and job applications always use the human. Scanner has no actor picker/composer.

Verify switching, refresh/back links, multiple memberships, role revocation, expired assignments, delayed queries, disabled storage, two tabs, different signed-in accounts, keyboard use and mobile layouts. Do not implement placeholder business/event functionality just to make the shell look complete.
```

## Prompt 9 — Personal dashboard and complete personal workflows

Prerequisite: Prompt 8. Expected result: the existing member hub retains all legitimate personal features.

```text
Implement the Personal dashboard from V3 Section 4.2 under the operating contract. Keep /dashboard as the personal hub and reuse native routes/forms.

Match the current DesiHerald welcome/profile-completion pattern using actual data. Include My profile, Post your need, My posts, Saved items, following when implemented, Notifications, Messages, My job applications, applicants to my own job posts, My workspaces, Account & security and Support.

Retain quick actions for Add/claim business, Post marketplace, Submit event, Upload reel, Submit video, Post job, Create deal and Submit news tip. These actions open the correct existing workflow. Add/claim/join/event submission must not automatically grant ownership or organizer publishing rights.

My posts organizes the user's own marketplace, news/article/tip, reel, video, job, deal and event-proposal records with native draft/review/publication states. Separate applicants to jobs this user owns from applications this user submitted. Personal activity totals must exclude organization records and restricted data.

Keep personal messages/inquiries, preferences and saves private. Personal receipts/promotions show only real supported transactions. My RSVPs/tickets show actual available functionality; use external registration baseline and truthful unavailable/empty states until native admission phases are implemented. Never show the mockup's fake confirmed ticket or QR.

Provide an All modules view covering all eight modules. A user without a business/organizer must retain legitimate personal submissions and public discovery. Pending/declined claims or invites show status without creating access.

Connect every enabled action to the authorized native implementation. New generic community-post publishing is gated until Prompt 12, while existing module submission flows keep working. Test zero-state/new account, existing personal content, job privacy, context switching, auth-return intent and supported mobile/keyboard behavior. Update evidence and status.
```

## Prompt 10 — Business dashboard with scoped operations

Prerequisite: Prompt 9. Expected result: complete Business experience with correct role boundaries.

```text
Implement V3's Business dashboard using the current native components and Prompt 6 authorization adapters. Follow the operating contract.

Resolve the selected business by canonical ID from its route and verified membership. Preserve /dashboard/businesses as the picker and add/reuse /dashboard/business/:slug for its workspace. Never load another business's data based only on a guessed slug.

Build role-appropriate overview, business page, Marketplace, Jobs & applicants, Deals, Content library, Inbox & leads, Promotions, Insights, Billing, Team & access, Activity log and Workspace settings. Scope all queries, counts, notifications, messages, files and exports to this business.

Honor these defaults: owner has authorized business operations and billing; admin has operations and permitted lower-role delegation but no billing/ownership transfer; editor has content/profile/listing/job/deal editing without applicant/inbox/finance/team/analytics access; analyst has aggregate insights; ad_manager has eligible approved-budget campaigns and aggregate performance; billing manager has explicitly granted finance actions only.

Preserve canonical subscription/verification/claims and editorial moderation. Separate organic brand posting from campaign permissions. Editing public profile information must not change owner, plan, verification evidence or review state. Organization billing does not expose the human's personal receipts.

Use real invite/grant/step-up flows, not a role dropdown. Show truthful access limitations and allow a separately authorized Studio switch when relevant. No linked organizer or other business gains authority implicitly.

Test each template through the UI and direct API calls, including applicant isolation, invoice denial for admin/editor, campaign spending boundaries, private media, ownership changes, revoked authors and stale tabs. All enabled controls must work; otherwise keep their feature unavailable with the actual reason. Record results and stop after this dashboard.
```

## Prompt 11 — Events Studio with the existing registration baseline

Prerequisite: Prompt 10. Expected result: complete organizer workflow without premature ticket activation.

```text
Implement Events Studio from V3 with the Prompt 7 event authorization contract and shared shell. Follow the operating contract.

Reuse /dashboard/events and /dashboard/events/organizer, organizer acquisition, existing event forms/hooks and moderation components. Add/reuse /dashboard/events/studio/:organizerId. Keep public Events discovery and external registration working.

Build organizer overview/profile, My events, create/edit/submit, review/publication status, cancellation workflow, co-host/venue/sponsor entry points, content, scoped messages, promotions, aggregate insights, permitted team/access, activity and settings. Wire partnership actions after Prompt 12 if their backend is not yet ready.

Select the exact event/occurrence for event-specific operations. Propagate and revalidate that ID through forms, venue/time/capacity fields, attendee reads, reports, messages, exports and cancellation. Validate start/end order and timezone. Preserve canonical organizer ownership and native review controls; client changes cannot self-publish or rewrite ownership.

Coordinator sees only assigned events and granted fields/actions. Do not show Create event or Cancel unless the independent required permission exists. Organizer editor is not an event operator. Analyst/ad manager/billing roles see only their scopes. A business role or co-host relationship alone does not grant Studio access.

Registration mode remains none or valid external_url until Prompt 14. Attendee lists, scanner, free QR admissions, paid orders, revenue, refunds and payouts must stay unavailable until their actual release gate passes. Do not load dormant private ticket data for placeholder screens.

Verify organizer switching, multiple events, wrong-event deep links, a shared business/organizer with different facet roles, assignment expiry, revoked submitters, suspension, cancellation permission and external registration. Ensure event labels and network requests refer to the same event. Update evidence and status.
```

## Prompt 12 — Public authorship, native event cards and partnerships

Prerequisite: Prompt 11 and actor foundation from Prompt 5. Expected result: finish M4–M5.

```text
Finish V3's actor-based publishing and accepted partnership features under the operating contract.

Reuse the actor registry from Prompt 5. Implement new community posts with author_actor_id and optional attached_event_id; keep existing native articles/reels/videos/jobs/listings/events in their canonical modules. Do not replace all content tables.

For every post/comment mutation verify current human permission, actor eligibility, record owner, module scope and moderation. Public identity selection does not grant event editing or another module's authority. Audit the real human behind entity content. Public projections must omit membership/private profile/internal review fields.

Complete the explicit author/owner alignment flow in composers and preserve context-scoped drafts. Prevent foreign actor/owner injection and revoked-member posting. Native news/article publication remains an editorial action.

Implement actor_follows and event_cohosts using transactional invitation/acceptance/revocation. Check live issuer/recipient permissions, valid event/partner scope and eligibility. Keep organizer acquisition and team delegation tokens separate. Partner acceptance grants no team, attendee, billing, ownership or public-impersonation rights. Use synthetic partners and no real messages.

Render event attachments from the canonical event lifecycle, including cancellation/end status. Eligible accepted co-hosts can expand candidate reach with deduplication, not guarantee distribution. Preserve sponsor disclosure and unfollow/block behavior.

Keep passive telemetry and urgency/recommendation changes disabled. Test actor forgery, revoked authority, private projection leaks, unpublished/cancelled attachments, duplicate follower reach, pending/expired partnership acceptance and privilege escalation. Preserve native saves. Record readiness for the core dashboard release review.
```

## Prompt 13 — Core dashboard verification and release package

Prerequisite: Prompts 1–12. Expected result: evidence-backed core release candidate; no automatic production rollout.

```text
Review the complete V3 Personal, Business and Events Studio implementation under the operating contract. This is the core release checkpoint. Native free/paid admissions and ranking remain disabled unless their separate later phases have passed.

Reconcile the implementation against every required navigation entry, module and permission in V3. Remove preview-role controls, simulated verification, sample identities/counters and fake successful actions. Identify unimplemented features explicitly.

Run real integration tests using synthetic accounts and the verified isolated backend, not only mocked UI permission tests. Cover two humans/two organizations, all role templates, shared entity facets with different roles, personal-only and multi-workspace users, pending invites, expired/revoked assignments, suspended accounts and lower-assurance sessions.

Test both allowed and denied routes, direct SQL/REST/RPC calls, storage/signing, realtime, messages/notifications, summaries and exports. Include guessed IDs, foreign actor/owner injection, personal application leakage, editor applicant access, admin billing access, analyst PII, ad-manager organic posting/payment access, coordinator wrong-event/cancellation, staff roster access, co-host escalation and stale permissions after revocation. Verify current assurance/freshness and session/target binding for sensitive writes.

Exercise the integrated UI: signup/login/recovery, callback errors, refresh/back navigation, safe return paths, mobile/keyboard, account/workspace switching, delayed requests, drafts, logout across tabs and denied deep links. Confirm existing central-admin workflows and public browsing are preserved.

Produce docs/identity/release-readiness.md with exact revisions/migrations/targets, tests run and failed/skipped, feature flags, configuration/email-provider dependencies, remaining gaps, additive rollback and phased deployment order. Describe real session invalidation limits. Keep security hardening intact during rollback.

Prepare a concrete migration/function/frontend/configuration rollout package and checklist. Do not publish, apply live migrations, send real invitations or enable payments/telemetry. Report READY only for the verified core scope; otherwise report the specific unresolved items without claiming deployment.
```

## Prompt 14 — Optional free RSVP and secure door check-in

Prerequisite: core release checkpoint. Expected result: separately verified M6 admission release.

```text
Implement V3 M6 as a separate free-admission release under the operating contract. Preserve external registration and keep native payments disabled.

Separate interest, reservation/admission, cancellation and check-in audit. Audit orphan/cross-event ticket relationships and add/validate appropriate FKs and uniqueness before issuance. Define free admission linkage explicitly; do not create fake paid orders.

Reserve capacity and issue admissions in a server transaction. Bind RSVP ownership to the actual human, regardless of selected public actor. Use explicit ticket_mode and feature gates; is_free alone must never activate native registration. Validate recurring event occurrence IDs before permitting occurrence-level inventory.

Issue high-entropy admission tokens, store only hashes and expose them only through the authenticated entitled-user flow. Reissue must invalidate the old token. Never expose ticket_code as a public bearer secret or put tokens in logs.

Implement event/time-scoped staff assignments and a minimal scanner using atomic server redemption. Validate event, entitlement, cancellation, prior use and current staff authority; stamp server time and checked_in_by. Return the minimum admission result. No full roster/contact query, public composer, finance or offline multi-device scanning. Supervisor undo needs its own audited grant.

Replace any direct browser check-in update. Test capacity-one concurrency, duplicate scans, wrong-event tokens, cancelled/refunded/reissued admissions, staff expiry/revocation, reservation cancellation and capacity release. Browser roles must still be unable to issue tickets directly.

Connect real My RSVPs/admissions and permitted attendee operations only after those tests pass. Use synthetic attendees and no real notification delivery. Rerun the relevant Prompt 13 checks and prepare this release package separately; do not activate it in production.
```

## Prompt 15 — Optional paid tickets and organizer finance

Prerequisite: Prompt 14 plus a selected, verified payment-provider test environment. Expected result: separately reviewed M7 payment candidate.

```text
Implement V3 M7 only after free admissions pass and payment-provider/test-environment details are established. Follow the operating contract. If the provider or operational requirements are unresolved, prepare the design/disabled interfaces and record the dependency; do not fabricate a checkout, revenue, refund or payout flow.

Reuse appropriate existing orders/tiers/tickets with immutable amounts/currency, server-authoritative prices, bounded inventory holds/expiry, provider-account binding and transaction-safe allocation. No frontend success URL may mark payment complete or issue admission.

Implement signed provider event verification, idempotent ledger/issuance and duplicate/out-of-order handling. Match provider account, event/order, amount and currency. Handle late payment after hold expiry, failure, cancellation, partial/full refunds, disputes and admission invalidation. Prevent oversell and double issuance. Reconcile order totals, payments, refunds and settlements.

Keep business subscriptions/invoices and personal receipts separate from organizer finance. Require explicit billing/refund/payout capabilities and fresh appropriate verification; business ownership, event coordination or a co-host relationship gives no finance access. Organizer owners/admins are not unrestricted payment-provider administrators. Payout changes require their own governed flow.

Test using synthetic customers and the provider's test mode: invalid signatures, duplicates, reordering, wrong account/amount/currency, concurrent final inventory, refund-before-payment ordering, cancelled events and reconciliation. No live charges, real recipient emails or payout-account changes.

Rerun relevant Prompt 13 checks. Produce a separate activation and operational-readiness package, including provider configuration, incident/refund ownership and monitoring. Leave paid_native disabled in production until separately authorized.
```

## Prompt 16 — Optional ranking, signals and retention

Prerequisite: Prompt 12 plus the core release checkpoint. Payment rollout is not required; any admission-derived signals require their own completed phase.

```text
Implement V3 M8 as an independently gated recommendation/measurement release under the operating contract. Preserve existing measurement restrictions and leave collection disabled unless the project's consent/measurement decision explicitly permits it.

Apply canonical publication/moderation/non-test/organizer eligibility, locality, access restrictions, cancellation and time validity before ranking. Use explicit end times for urgency eligibility; retain safe ordinary treatment for incomplete legacy events. Treat recurring occurrences independently only after their occurrence model is valid.

Use one capped non-stacking urgency band per occurrence. The plan's 7-day/72-hour/24-hour weights are experiments, not proven relevance. Stop countdown boosting at start and promotion at effective end/cancellation. Handle sold-out/waitlist/happening-now behavior explicitly.

Accepted co-hosts expand eligible candidates without granting management or guaranteed reach. Deduplicate event/occurrence delivery, cap frequency and co-host affinity, honor blocks/unfollows and disclose paid sponsorship. Stable pagination snapshots must still recheck cancellation/eligibility and expire at lifecycle thresholds.

Separate personal public-actor signals, entity signals and operational workspace/scanner activity. Add model versioning, decay, bounded contributions, retention/deletion and takedown correction. Client telemetry is untrusted; do not equate a share intent with delivery.

Test DST/timezones, start/end/threshold transitions, cancellation, incomplete dates, duplicate followers, consent-disabled collection and personal/entity isolation. Run relevant Prompt 13 regression checks and query-plan review. Prepare an independent activation/rollback package; do not enable production telemetry or ranking automatically.
```

## Completion rule

A stage is complete only for the code, backend application and verification actually evidenced. Distinguish “implemented”, “applied to isolated staging”, “verified”, “ready for release” and “deployed”. An unavailable test environment or provider setting must remain visible in the ledger.

The permission and environment rules are grounded in [OWASP authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa), and [Lovable's environment guidance](https://docs.lovable.dev/features/environments); the detailed roles and product workflows are the DesiHerald design specified in V3.

