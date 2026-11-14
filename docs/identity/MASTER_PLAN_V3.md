# DesiHerald Personal, Business and Events Studio master plan

Revision 3 — November 14, 2026, America/Chicago.

**One human login, three workspace experiences, and permissions scoped to the actual organization, module and record.** Keep every existing module available for public discovery and preserve legitimate personal submissions. Add professional tools through verified membership and explicit capabilities.

This is the current planning authority. It supersedes [MASTER_PLAN_V2.md](MASTER_PLAN_V2.md), its eight implementation prompts, and the business-only prototype in [README.md](README.md). Use the numbered, copy-ready prompts in [LOVABLE_IMPLEMENTATION_PROMPTS.md](LOVABLE_IMPLEMENTATION_PROMPTS.md). No application, database, provider configuration or production deployment was changed by this documentation revision.

## How this revision uses the mockup

The current dashboard screenshot supplied by the user and the revised `desiherald-access-dashboards.html` concept inform the layout and feature coverage. Syed Mahmood, Lakeside Chai, South Asian Collective, role choices and all activity values in the concept are illustrative. They are not seed users, evidence of deployed access, or production records.

Preserve the current DesiHerald branding, sidebar conventions, responsive components and native module workflows. The mockup is a navigation and access reference, not production code to transplant. The data model and permission requirements below govern any ambiguous mockup interaction.

Changes from revision 2:

- Specify the Personal dashboard, Business dashboard and Events Studio independently, with a complete eight-module mapping.
- Define role templates, per-action permissions, team delegation ceilings, personal applicants versus personal job applications, billing separation and event-only assignments.
- Separate shared entity membership from facet-specific roles so one person can have different permissions in a business and its linked organizer.
- Add account/security requirements, real step-up verification, privacy/session handling and provider-dependent feature gates.
- Replace the eight large prompts with sixteen bounded steps, including a core dashboard release checkpoint before optional admissions, payments and ranking.
- Exclude role simulation, simulated verification, fabricated statistics and preview-only actions from production.

The screenshot cannot establish backend security. The historical findings below remain items to revalidate, not claims about today's deployed system.

## 1. Gap & Conflict Analysis

### Historical project baseline — refresh before implementation

The earlier source/catalog review inspected commit `86f5e873595952b5bfc2e6ba70d917d9ee86e4e6`. Catalog evidence is saved in [proposal-v2-review.json](evidence/proposal-v2-review.json). This is historical evidence from the November 8 review, not a fresh verification of the current database or deployed frontend/Edge version. Prompt 1 must refresh it.

| Area | Observed state | Consequence for this proposal |
| --- | --- | --- |
| Human accounts | `profiles.id` is its own UUID; `profiles.user_id` uniquely links to Auth | Preserve this mapping. Do not change the primary key to match `auth.users.id`. |
| Business identity | `businesses.owner_id`, claims, commercial plans, media and moderation already exist | Extend with entity linkage; retain canonical ownership and commercial controls. |
| Organizer identity | `event_organizers` already has `user_id`, nullable `business_id`, public identity fields, verification and active state | The proposal extends an existing organizer system. It does not need a second organizer signup. |
| Organizer-to-business relationship | Existing unique partial indexes allow one organizer per business and one unlinked organizer per human | Reuse those mappings; do not infer identity from matching names/slugs. Relax the standalone-organizer limit only through an intentional later change. |
| Events | Existing `events` has organizer/business/venue references, `starts_at`, nullable `ends_at`, timezone, moderation, cancellation, scheduling, recurrence, capacity and external URL | Preserve IDs and paths; add missing behavior instead of replacing the table. |
| Events UI | `/events`, `/events/submit`, `/events/invite/:token`, `/dashboard/events`, `/dashboard/events/organizer`, and organizer check-in/attendee/report routes exist | Adapt current routes and components; avoid parallel Studios with duplicated business logic. |
| Account navigation | `DashboardSidebar.tsx` renders all eight module links plus Billing & Promotions unconditionally | Capability-based navigation is a real refactor. Current layout has no shared identity switcher. |
| Ticketing | `event_ticket_tiers`, `event_orders`, `event_tickets`, attendee responses, promo codes and revenue splits exist | Existing tables are dormant scaffolding, not a ready payment system. |
| Public ticket page | `EventTickets.tsx` explicitly disables native purchases and links to the organizer's external registration | Preserve this default until a separate admission/payment phase passes. |
| Check-in page | `OrganizerCheckin.tsx` loads all ticket columns and directly updates check-in status using browser time | This is a manual attendee-list scaffold, not a secure QR scanning implementation. Replace its write path and narrow reads. |
| New architecture | `entities`, `entity_members`, `actors`, `posts`, `interactions`, `event_rsvps`, `event_cohosts`, `actor_follows` are absent | These are additions. The previous local identity package has not been installed. |

Snapshot counts: **3 organizer records, 10 events, zero business-linked organizers, zero ticket tiers, orders or tickets.** These are total records, not verified public supply or active-user counts. No existing ticket inventory needs migration at this snapshot; recheck at execution time.

The read-only relationship/count checks additionally found **5 events without ends_at and 1 event with neither organizer_id nor business_id**. No owner/link conflicts or ticket orphans were counted; the ticket results concern currently empty tables and do not validate their future integrity. The unmapped event needs explicit review before delegated access, and the five missing end times need resolution before urgency eligibility. Results are saved in [v2-preflight-counts.json](evidence/v2-preflight-counts.json).

### Decisions on the research proposal

| Proposal | Evaluation | Revised decision |
| --- | --- | --- |
| Guest-first news/video/events discovery | Adopt | Public routes stay public. Use anonymous database access, not automatic creation of Auth accounts for every guest. Community posts become public once implemented. |
| Login only for write actions | Adopt with exceptions | Private reads such as My Tickets and staff workspaces also require login. Copy-link/native sharing and external registration links may remain guest-accessible; authenticated reposts, likes, saves, comments, RSVP and checkout require identity. |
| One email/phone equals one human | Correct the guarantee | One root Auth account supports verified sign-in identities. Email and phone are credentials, not proof that two accounts belong to the same human. Link through a verified account flow; never auto-merge by name or an unverified phone/email. [Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking) |
| Three archetypes | Use as journeys, not exclusive user types | The same person may manage several businesses, organize events, buy tickets, and scan at an unrelated event. Model capabilities and assignments. |
| `consumer_only` / `pro_enabled` | Adopt as a derived UX hint | It means access to at least one active workspace/task, not paid subscription, verified business, or authorization to publish. Grant it from real membership/assignment, not the Host button. |
| One giant `entities` replacement table | Reject the destructive replacement | Add `entities` as a shared brand/organization identity registry. Keep businesses and organizers as domain-specific facets with their current IDs, billing, verification and workflows. |
| Exclusive `entity_type` including `hybrid_venue` | Replace with facets/capabilities | A brand can have business and organizer facets; a venue is a place and relationship, not necessarily another login identity. Preserve `event_venues`. |
| `can_host_events` boolean | Derive it | Active organizer capability + current user permission + event lifecycle/launch controls determine actions. A client-editable boolean must not authorize publishing. |
| Exclusive-arc authors on posts | Valid, but not the preferred change | Retain the earlier unified `actors` decision. Put the profile/entity exclusive arc in actors once, and use `author_actor_id` throughout content. Foreign keys make both approaches compatible with PostgREST. [Supabase joins](https://supabase.com/docs/guides/database/joins-and-nesting) |
| Event coordinator can impersonate everywhere | Narrow the default | Coordinator can edit/submit assigned events and manage permitted admissions. General public brand posting needs a separate explicit `act_as_entity` grant. Event workflow permission alone is insufficient. |
| Check-in staff is a full entity member | Narrow the scope | Prefer event-specific, expiring scan assignments. No brand impersonation, finance, arbitrary attendee export, or access to another event. |
| New role list drops `ad_manager` | Retain it | Preserve dashboard-only promotions access from v1. Role names are templates for operation permissions, not permission checks by themselves. |
| RSVP `checked_in` state | Separate domains | `interested` is an expression of interest; a confirmed RSVP/admission consumes capacity; a check-in is an audited admission transition. One RSVP enum must not carry all three meanings. |
| Native paid tickets in the first rollout | Defer | Free RSVP + secure check-in can launch first. Payments need inventory, orders, verified provider events, refunds, reconciliation and operational readiness. |
| Co-host graph multiplication | Use bounded candidate expansion | Acceptance lets an eligible event become a candidate for both follower groups. It grants neither event-management rights nor guaranteed delivery to everyone. |
| Urgency boost | Adopt as a capped, testable ranking feature | Apply after eligibility and locality, with explicit start/end/cancellation/sold-out handling. It must never override moderation, paid disclosure or exposure limits. |

### Immediate issues to address before expansion

1. **Dormant ticketing has an anonymous-path gap.** `events_ticketing_dormant_guard()` rejects signed-in non-staff but returns for `auth.uid() IS NULL`. The catalog still grants anon INSERT on orders/tickets, and the guest-order policy permits an order for an existing visible event. This means the intended dormancy is not enforced consistently by the inspected rules. Close browser ticket writes at the privilege and policy layers, and test authenticated, anonymous and staff behavior in staging. This is a source/catalog finding, not proof of an executed production insertion. Do not issue real ticket rows to test it.
2. **Revocation cannot work if `submitter_id` remains permanent authority.** `can_manage_event`, `is_event_organizer` and event policies currently accept the original submitter as a manager. For entity-owned events, historical submitter is audit metadata; current scope grants must decide access. Otherwise a removed coordinator could retain authority. Preserve an explicit legacy rule only for unmapped personal drafts until their ownership is migrated.
3. **Organizer grants need a narrow projection review.** Email/phone SELECT privileges are withheld from browser roles, which is useful. However, anon can SELECT `verification_note` and the organizer public-read policy is unconditional. Revoke internal review fields and inventory all remaining column grants; do not claim that the whole organizer row is already safe to expose.
4. **Ticket integrity and scanner authority are incomplete.** Catalog constraints show no foreign keys on ticket tiers/orders/tickets linking their event/order/tier IDs. Add validated cross-event relationships before enabling admission. The current scanner directly toggles tickets without writing `checked_in_by`; it has no atomic QR redemption path. Existing owner/staff RLS is not a scoped door-staff permission model.

These findings move security hardening ahead of the identity switcher in the execution order. They also correct the earlier plan's assumption that preserving existing Events helpers unchanged would be sufficient.

## 2. Database Migration Strategy

### Target structure

```mermaid
flowchart LR
  U[Auth user] --> P[Existing profile]
  U --> M[Entity memberships and scoped grants]
  M --> E[Shared entity identity]
  E --> B[Existing business facet]
  E --> O[Existing organizer facet]
  P --> A[Public actors]
  E --> A
  A --> F[Posts and actor signals]
  O --> V[Existing events]
  V --> T[RSVPs admissions and check-ins]
  U --> S[Event scan assignments]
  S --> T
```

`entities` is the identity registry, `actors` is the public author abstraction, and the existing Business/Events tables remain domain records. This introduces a small amount of structure to avoid migrating every billing, claim, moderation and discovery reference at once.

| Object | Exact target contract |
| --- | --- |
| `profiles` | Preserve PK and unique Auth `user_id`. Add handle, onboarding state, explicit interests and server-maintained `consumer_only/pro_enabled` access hint. No rewrite of existing profile IDs. |
| `entities` | New UUID PK, unique new public identity slug, reviewed public name/avatar, identity lifecycle state, timestamps. No duplicated business subscription/verification authority or browser-editable owner. |
| Existing domain facets | Add nullable `businesses.entity_id` and `event_organizers.entity_id`, each a unique FK to entities. A single entity can have one of each. Keep existing domain slugs and URLs. |
| `entity_members` | UUID PK; `entity_id` FK; `user_id` FK to **profiles.user_id**; active/revoked state; audit fields; unique `(entity_id,user_id)`. Membership is the relationship, not an unscoped role granting every facet. |
| Facet role bindings | `entity_member_role_bindings(member_id, facet_kind, role_template)` or an equivalent normalized checked structure; one binding per member/facet, constrained to an actual facet of that entity. See Section 3.1. |
| Scoped grants | `entity_member_grants` associates member, capability, module/facet scope and grant-source provenance. Uniqueness is within the granting source; effective permission is the union of still-valid sources. Governed RPCs alone assign/revoke templates and exceptional grants. Revoking one binding cannot leave its grants active or erase another independently valid grant. Event-limited grants belong in `event_assignments(event_id,user_id,capability,valid_from,expires_at,revoked_at)`. |
| `actors` | UUID PK; exactly one unique `profile_id` or `entity_id` FK; kind; deliberately safe public identity projection. Public visibility of an actor does not confer eligibility to every linked module record. |
| `events` | Keep existing `organizer_id`, `business_id`, `venue_id`, `starts_at`, `ends_at`, `timezone`, moderation and cancellation. Add nullable `organizer_entity_id` FK for canonical tenant scope and `ticket_mode` with explicit `none`, `external_url`, `free_rsvp`, `paid_native`. |
| `posts` | New `author_actor_id` FK plus optional `attached_event_id` FK. Recheck event public eligibility on attachment reads. No duplicate event inventory in a generic content table. |
| `event_cohosts` | Event FK; partner entity FK; role `co_host/venue/sponsor`; pending/accepted/declined/revoked state; inviter/acceptor and timestamps; unique `(event_id,partner_entity_id,role)`. Prevent self-invites. Venue-role acceptance may optionally identify the existing venue record; it does not imply place ownership. |
| `actor_follows` | Follower actor FK, followed actor FK, unique pair, non-self constraint, privacy-aware access. Current project has no such table; follower distribution requires this dependency. |
| `event_rsvps` | Event + human Auth user, unique `(event_id,user_id)`, interest/RSVP response, quantity and cancellation state as needed. A personal intent record, even when the UI currently shows a brand. |
| Admissions | Add/extend a server-owned admission model with one redeemable token per attendee/admission, admission validity, event and owner linkage. Confirmed free RSVP or paid entitlement issues admissions transactionally; “interested” never does. |
| Ticket tables | Reuse existing tiers/orders/tickets where suitable, adding FK integrity, inventory reservations, immutable price/currency snapshots, payment idempotency and ticket validity. Do not reuse mutable `quantity_sold` as the sole oversell control. |
| Check-ins | Private token hash indexed uniquely, event-scoped assignment checks, append-only check-in/undo audit, and an atomic single-use redemption RPC. Never make `ticket_code` the public bearer secret. |
| Signals | One actor FK for feed activity. Separate `entity_interest_profiles` from personal preferences; keep operational workspace/scanner activity outside the recommendation stream. |

Business and organizer facets can share an entity only when the existing `business_id` mapping and canonical owner agree. Conflicts become migration exceptions; no inference from names, email similarity, or same city. At this snapshot there are no linked organizers to merge. Seed separate entities for each unlinked organizer and each business. Use deterministic migration slugs such as `b-<business_uuid>` or `o-<organizer_uuid>` to avoid collisions across previously independent slug namespaces; preserve current public URLs and review any later friendly-identity slug change separately. A later entity merge must be an audited operation with both ownership authorities verified.

### Migration units and dependencies

The following are proposed migration units, not SQL already installed. Their IDs are reference labels; use the dependency-aware prompt sequence in Section 6. In particular, build the actor registry/bootstrap portion of M4 before the shared shell, then finish its publishing/feed portion later. Allocate their numeric sequence after the current repository journal. Apply to a verified staging clone first; a Lovable preview is not evidence of an isolated database. [sql/000_v2_preflight_readonly.sql](sql/000_v2_preflight_readonly.sql) supplies read-only baseline/orphan/access checks to repeat before implementation; it changes no permissions or data.

| Unit | Changes in execution order | Required exit evidence |
| --- | --- | --- |
| M0 `events_access_hardening` | Snapshot grants/policies/triggers. Revoke browser INSERT/UPDATE/DELETE on dormant order/ticket/tier tables, including column grants. Remove obsolete guest issuance policies. Keep only deliberate service workflows. Revoke internal organizer review-column SELECT. Guard legacy scanner/confirmation routes behind disabled admission capability. Preserve public external registration. | Anon and ordinary authenticated direct writes rejected; no fabricated confirmations; public events/external links still work. |
| M1 `entity_identity_registry` | Create entities, memberships, facet role bindings, sourced scoped grants and private helpers with RLS and no default browser writes. Add nullable unique entity links to businesses/organizers. Add protected profile UX state and mapping/audit journal. Do not add new auth.users signup triggers. | Exact schema diff; no changes to existing business/event IDs, owners, billing or public slugs; different facet roles can coexist. |
| M2 `entity_backfill_and_owner_sync` | In a consistent snapshot, map businesses; map unlinked organizers; reconcile linked organizer/business ownership; seed canonical owners only. Add same-transaction owner/link synchronization triggers. Replay reconciliation before enabling reads. Never infer staff as members. Recompute access hints. | Every mapped facet has one registry entry; expected owner set matches source; exceptions explicitly listed; new writes during backfill captured or maintenance window used. |
| M3 `event_tenant_binding_and_authorization` | Add organizer_entity_id. Choose organizer-linked entity when organizer exists; use business entity only when organizer absent; require both to agree when both links exist. Keep historical unmapped/imported events nullable and outside delegated Studio until reviewed. Add consistency enforcement for subsequent edits. Refactor event helpers, RLS, workflow RPCs and ownership transfer paths together. Separate submitter audit from authority. | Revoked editor cannot edit old submissions; mismatched organizer/business entity cannot be saved; existing moderation/claims/media tests pass. |
| M4 `actor_feed_and_bootstrap` | Build actors as profile/entity, posts with event attachment, unified private memberships response, server-owned mutations and safe public projections. Replace the uninstalled v1 business-only candidate rather than stacking it underneath. Add entity-scoped signals but leave collection off. | One PostgREST author join; no membership lookup in public feed SELECT path; private subtype/notes excluded; no business-only bootstrap omissions. |
| M5 `cohosts_and_follows` | Add both graph tables, acceptance/revocation RPCs and unique constraints. Validate invite issuer and acceptor live authority; prevent stale replay and access escalation. Implement deduplicated follower candidate expansion. | Sponsor acceptance creates no attendee/billing privilege; revocation removes distribution edge; shared followers see one candidate. |
| M6 `free_rsvp_and_admission` | Add RSVP/interest and capacity reservation rules. Add missing event/order/tier/ticket/attendee-response FKs after orphan audit, initially NOT VALID where appropriate then VALIDATE. Add admission issuance, private token hashes, scoped staff assignments and atomic redemption/undo audit. Reopen no direct browser ticket writes. | Capacity-one race issues one admission; cancelled/foreign-event/duplicate QR rejected; door user gets minimum attendee details; private My RSVPs works. |
| M7 `paid_admission` | Add held inventory with expiry, server-priced orders, provider session/payment unique keys, signed webhook ingestion, idempotent ledger/ticket issuance, refund/dispute/cancellation lifecycle and reconciliation. Bind tickets to valid entitlements; preserve M0 restrictions. | Duplicate/out-of-order/delayed provider events handled, no oversell, payment failure creates no valid ticket, refund invalidates admission, settlement reconciles. |
| M8 `ranking_and_retention` | Activate consented event signals separately from operational metrics, capped urgency/co-host effects, model versioning and model rebuild on takedown. Add privacy-preserving deletion/retention and scheduled expiry/invalidation only after launch decisions. | Threshold/timezone/cancellation tests; no tenant-to-person signal leakage; monitored rollbacks and retention outcomes. |

**Compatibility details:** backfill `ticket_mode='external_url'` only where a valid external URL exists, otherwise `none`. `is_free=true` does not prove native RSVP is enabled. Keep external URLs available during later mode changes. Keep new FKs nullable until every legacy exception is reviewed. Do not silently manufacture an organizer for imported events. Regenerate Supabase types after each schema stage and update the native workflow RPCs before changing their UI callers.

For ticket integrity, use composite keys to prevent cross-event joins: unique `(id,event_id)` on tiers/orders; tickets reference `(tier_id,event_id)` and `(order_id,event_id)`, as well as the canonical event. Add attendee response -> ticket and appropriate nullable buyer Auth references. Financial records must not cascade away merely because a user deletes their profile. An admission contract may allow free RSVP linkage without a paid order; define that explicit exclusive relationship rather than inventing successful orders.

Owner synchronization includes canonical owner records, memberships and their grant sources. Determine the exact facets covered by a transfer using Section 3.1. When the authorized transfer includes a linked organizer, reconcile its user_id, affected ownership/grants, unaccepted invites and event assignments transactionally; do not silently transfer an independently governed facet. Old owner/submitter policies must not continue to authorize the removed account. Do not keep a union of legacy-owner and new-member authority indefinitely. During cutover, use explicit per-entity migration state: legacy rules apply only to unmigrated records; new scoped authority applies to migrated records. Fail closed on drift and retain an audit trail.

### RLS and permission contracts

Use private helpers such as `private.current_entity_ids(capability,module_scope)` and `private.can_use_event(event_id,capability)` deriving the caller from Auth. Keep definer search paths fixed to trusted schemas, schema-qualify references, revoke PUBLIC execution, and expose only narrow public RPC wrappers. The helper must check active membership, scope, expiry and current entity/domain lifecycle. Do not use editable user metadata or stale JWT role lists as authority.

Row-independent actor/user lookups can use `(SELECT auth.uid())` and a once-per-statement set of allowed entity IDs. An event-specific helper still performs event-specific work; `SELECT helper(event_id)` cannot magically cache it globally. Benchmark actual plans. Public content policies should check canonical eligibility and safe public identity only, with no professional membership branch. [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security)

Required indexes: membership `(user_id,entity_id)` and `(entity_id,user_id)` including state; grants `(member_id,capability,module_scope)`; event assignments `(user_id,event_id,capability)` plus `(event_id,user_id)`; co-hosts `(partner_entity_id,status,event_id)` and event/partner uniqueness; follows `(followed_actor_id,follower_actor_id)` and reverse uniqueness; RSVP `(event_id,user_id)` and `(user_id,created_at)`; admission unique token hash and `(event_id,status)`; public event `(starts_at,id)` with a static eligibility predicate. Keep `now()` in queries, not a time-dependent partial-index predicate. Bound membership set sizes and paginate workspaces for large accounts.

A scanner receives a token and event ID, verifies an unexpired assignment and a valid admission, then atomically changes unused -> checked-in while writing server time and `auth.uid()`. Concurrent redemption returns already-used for the second caller. Reject revoked, refunded, wrong-event and out-of-window tokens. Use high-entropy opaque tokens and store only hashes; deliver/reissue through an authenticated ticket flow with old-token invalidation. Check-in staff cannot undo admission unless separately authorized; supervisors use an audited undo RPC. Offline scanning is deferred because cross-device double-entry requires a separate synchronization design.

Paid issuance is an independent release gate. A success URL cannot mark an order paid. If Stripe is selected, verify webhook signatures and tolerate duplicate and out-of-order events; those are explicit provider behaviors. Match amount, currency, event/order and provider account before issuing admissions. [Stripe webhook documentation](https://docs.stripe.com/webhooks)

Rollback by disabling the new UI/read flags and retaining additive records. Once scoped team access is live, do not “roll back” authorization to historical submitter access. M0 hardening remains in place. Destructive table consolidation is outside this roadmap.

## 3. Identity, ownership and permission contract

### 3.1 Four distinct pieces of context

| Context | Meaning | Authority |
| --- | --- | --- |
| Signed-in human | The actual Auth user and linked profile | Validated authentication session; never changed by workspace switching |
| Workspace | Personal, a particular business, a particular organizer, or an assigned event scanner | Current membership/assignment plus the requested operation |
| Public identity | Personal actor or an explicitly permitted entity actor | Live `identity.act_as_entity` grant; does not grant module management |
| Record ownership | The person or organization that owns the listing, post, job, event or conversation | Canonical module record; fixed independently of the current menu selection |

Use one AuthProvider, one Supabase client and one authorization bootstrap. The bootstrap returns a safe current-user profile, available workspace descriptors, scoped capability hints, permitted actors and task assignments. Public browsing must work if private bootstrap fails. Never skip a fresh membership resolution solely because a cached `consumer_only` hint is present.

Store workspace, selected event and public identity separately. Workspace navigation preserves the public actor when still authorized. If a grant is revoked, reset an invalid actor to Personal and move an inaccessible workspace to a permitted state. A user with no professional membership sees Personal plus create/claim/join entry points; do not manufacture Business or Studio options.

A linked business and organizer may share one entity identity while retaining separate permissions. Extend M1 with a role-binding structure such as `entity_member_role_bindings(member_id, facet_kind, role_template)`, unique per member/facet; validate that the facet exists on that entity. A single unscoped `entity_members.role` cannot represent business owner plus organizer analyst. Keep live grants scoped to the appropriate facet/module. Existing role columns may remain migration metadata, never a second authority.

Role bindings are templates for explicit grants. Custom exceptions are governed, audited grants with scope and, where appropriate, expiry. Public `act_as_entity` can be satisfied by a valid identity grant from either facet of the same entity; it still authorizes no business or event operation. Revoking one binding removes only grants sourced by that binding unless the relationship/ownership workflow explicitly removes the whole entity membership.

Transfers must state exactly which canonical business/organizer facets are being transferred. If one operation transfers a shared identity and both facets, verify the authority for both, reconcile all owner records and revoke affected grants/invites/assignments atomically. Business-only permission cannot silently transfer an independently governed organizer facet. Quarantine ambiguous linked ownership instead of widening authority.

### 3.2 One decision for every protected operation

Authorize the validated human against the resource's canonical personal/entity/event owner, live membership/assignment, operation capability, lifecycle, applicable product entitlement and launch flag. Add required authentication assurance/freshness for sensitive actions. Deny when any required condition fails. UI visibility is a reflection of this decision, not enforcement. Recheck at server entry and database/storage boundaries; audit service-role paths explicitly. This follows [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

Create a machine-readable permission manifest covering routes, native queries/RPCs, reads, writes, storage objects, signed URLs, realtime subscriptions, notifications and exports. Test it against actual database/HTTP behavior. A public listing can be readable while its contacts, inquiries, applicants, internal notes and ownership evidence remain private.

For each native module, document its exact ownership columns and legacy rules before editing. Preserve personal ownership where it already exists. Add organization ownership only where required, with real FKs and a checked personal/entity ownership rule. Do not blindly introduce a generic content table or duplicate ownership columns everywhere. On organization-owned migrated rows, historical `created_by`/`submitter_id` is attribution; it must not grant an ex-member permanent access. Clients cannot reassign record ownership by switching actor, editing JSON metadata or changing a URL.

### 3.3 Role templates and delegation limits

There are **three customer workspace experiences**, not three mutually exclusive account types. The templates below describe access within a particular scope; the same person may hold several.

| Template | Default scope and tools | Public entity posting | Finance / team / sensitive data |
| --- | --- | --- | --- |
| Personal member | Own profile, needs, posts/listings/jobs/deals, saves, messages, applications and attendance | Personal identity; additional entity actors only through separate live grants | Own receipts and applicants to own job posts; no organization authority |
| Business owner | This business's profile, listings, jobs, deals, content, inbox, campaigns, aggregate insights and settings | Yes, explicit identity grant | Business billing; applicant access; governed team changes and canonical ownership transfer |
| Business admin | This business's operations, content, inbox, applicant access, campaigns, insights and settings | Yes | No billing by default; manage permitted lower roles only; no owner/admin promotion or ownership transfer |
| Business editor | Public business details, marketplace listings, job posts, deals and content | Yes | No applicant records, private inbox, finance, team or analytics by default |
| Organizer owner | This organizer's profile, events/lifecycle, permitted attendee operations, co-hosts, messages, content, campaigns and insights | Yes | Organizer finance when launched; governed team/transfer; separately named attendee-export capability with step-up |
| Organizer admin | Organizer operations, event lifecycle, attendee operations, messages, co-hosts, content, campaigns, insights and settings | Yes | No finance, bulk attendee export or ownership transfer by default; permitted lower-role management only |
| Organizer editor | Organizer public profile and content | Yes | No event operations, attendee records, finance or team by default |
| Analyst | Aggregate reporting for the granted business or organizer facet | No from this template | No row-level contacts, applications, orders, roster, finance or team |
| Ad manager | Eligible campaigns and aggregate campaign results for the granted facet | No organic posting from this template | No payment methods or unrestricted spend authority; approved budget/entitlement required |
| Billing manager | Billing reads and specifically delegated finance actions for the granted facet | No | No content, campaigns, attendees, recruitment, team or ownership; refunds/payout changes require separate capabilities |
| Event coordinator | Named event assignment: read/edit/submit assigned event, limited attendee operations and event messages; check-in only when explicitly assigned | No from event assignment | No new organizer-wide event creation, arbitrary event access, cancellation by default, bulk export, finance, team or ownership |
| Door staff | Named event, explicit active time window, admission-check capability | No from assignment | No roster/contact export, finance, event editing, undo, brand composer or entity-wide team membership required |

A template's “Yes” is still subject to live entity eligibility and the operation's own permissions. Organization editors cannot publish platform news directly: article/story submission follows editorial review. “My access” shows actual resolved grants and scopes, not a promise that a role name always grants the same actions.

Owner may assign supported non-owner roles in their authorized facet, including admin and billing manager. Admin may assign editor, analyst and ad manager only, plus coordinator/door assignments for events they may delegate. Admin cannot assign owner, admin, billing manager, export, finance, transfer or any permission they lack. Only an explicitly authorized operator can grant separate recruitment/export/finance capabilities. Role changes cannot elevate the caller, remove/replace an owner, or cross into another facet. Preserve a valid owner and use the canonical transfer workflow.

Invitations bind the verified recipient, issuer, entity/facet, role/grants, event where applicable and expiry. Proposed default: seven-day single-use invitations; event assignment duration is a separately explicit business window. Store token hashes, check issuer authority again on acceptance, reject replay/revocation/expired or mismatched recipients, and log the accepting human. Never derive membership from a forwarded email or matching display name.

### 3.4 Capability families

These names are the proposed contract; map them to current native APIs instead of creating redundant endpoints.

| Family | Distinct permissions and constraints |
| --- | --- |
| Identity | `identity.act_as_entity`; private bootstrap for current caller only |
| Business profile / commerce | `business.profile.edit`, `marketplace.manage`, `jobs.manage`, `jobs.applicants.read`, `deals.manage`; each scoped to its canonical owner |
| Content | `content.create`, `content.edit`, `content.submit`; generic/entity public posts also require valid actor authority; publication follows native moderation |
| Inbox | `messages.read`, `messages.reply`; verify conversation participant/organization scope; derive reply identity from that scope, separately from the public-post picker |
| Campaigns / analytics | `promotions.manage`, `promotions.spend_authorized`, `analytics.read_aggregate`; spending requires a server-validated approved budget |
| Finance | `billing.read`, `billing.manage`; organizer `refund.issue` and `payout.manage` are separate later grants, not a broad billing bypass |
| Events | `events.create`, `events.read`, `events.edit`, `events.submit`, `events.cancel`; coordinator default omits create/cancel and is event-limited |
| Attendees | `attendees.read_limited`, `attendees.contact`, `attendees.export`; purpose-specific projections, separate export step-up |
| Admissions | `checkin.redeem`, `checkin.undo`; event/time scope, separate supervisor undo |
| Partnerships | `cohosts.manage`; acceptance grants distribution eligibility only, no team or financial rights |
| Administration | `team.invite`, `team.change_lower_roles`, `team.revoke`, `settings.manage`, `audit.read`, `ownership.transfer`; delegation ceiling checked on every mutation |

No permission means deny; “owner” does not bypass feature launch gates, paid entitlements, moderation, other organizations or platform administration. Permissions for personal records are derived from authenticated ownership and the native action, not a professional subscription.

## 4. Dashboard specification based on the reviewed mockup

### 4.1 Shared shell and switching

Keep the current DesiHerald header, logo, accessible navigation and responsive styling. Provide:

- Workspace selector listing only actual active Personal, Business, Organizer and assigned-event contexts. Support more than one business/organizer without hardcoded names; respect existing organizer constraints until intentionally migrated.
- Visible current organization/event and role/access summary; show the actual signed-in human consistently in account controls.
- Separate “Act as” selector containing only authorized public identities. Hide it in the scanner. Do not ship a role selector.
- Shared All modules, permission-filtered Notifications, Account & security, My access and Support. Public discovery is available to guests and from every workspace.
- Real loading, empty, no-access, pending verification, revoked, suspended, error and offline states. Never substitute sample counts on a failed request.
- Scope all summaries to the active owner; count only data the caller may read. Use bounded native queries/summary adapters, not a new cross-module unrestricted row endpoint.

Default login returns to a validated requested route or Personal. Preserve safe intent/drafts through authentication with expiry and path allowlisting; never automatically submit a recovered purchase, invitation acceptance, ownership claim or post. Protect unsaved drafts on navigation; key stored drafts/caches by project, authenticated session, person, owner, module and event as applicable. Clear private data on sign-out/account change and inaccessible scopes on revocation. Discard late responses from the previous context.

A workspace composer states both record owner and public author. If the selected actor conflicts with a native business/organizer or personal draft's ownership, require an explicit matching “Act as” choice or move to the correct composer; never silently relabel or transfer content. Event drafting identifies the owning organizer and human operator without giving the coordinator general brand-posting rights. Personal RSVP, ticket purchase and job application always bind to the human.

### 4.2 Personal dashboard

Preserve the user's current legitimate workflows:

| Area | Required behavior |
| --- | --- |
| Welcome / profile | Name, city and truthful completion state; My profile edits only supported profile fields |
| Quick actions | Add/claim business, Post marketplace, Submit event, Upload reel, Submit video, Post job, Create deal, Submit news tip, Post your need |
| My posts | Own records across marketplace, news/article/tip submissions, reels, videos, event proposals, jobs and deals; native status and draft/review history |
| Recruitment | Separate “Applicants to my job posts” from “My job applications”; the first requires ownership/recruitment permission for the job, the second belongs only to the applicant |
| Saves / following | Existing private save APIs and followed pages when implemented; no replacement of existing saves just for the new shell |
| Attendance | My RSVPs, external registration links and actual admissions only after the relevant phase; no fake confirmed tickets or generated QR before issuance |
| Messages / notifications | Personal conversations and own alerts, including marketplace inquiries; never merge organization inbox contents into personal totals |
| Purchases & receipts | Only real personal purchases or personal promotions already supported; organization invoices remain separate |
| My workspaces | Current memberships, invitations and pending requests; create/claim/join is a workflow, not an automatic permission grant |
| Account / security / support | Personal security, preferences, privacy/export/closure workflow and help |

Every newly created user starts with a Personal experience. Verify email where required by the native protected workflow; do not invent a second signup for a business or organizer.

### 4.3 Business dashboard

For a selected business, show only tools whose native APIs are ready and whose capabilities are granted: business profile/location/hours/contact/media, marketplace listings, job posts, separately gated applicants, deals, content library, inbox/leads, promotions, aggregate insights, billing, team/access, activity history and settings.

Business ownership/verification and directory subscription remain in the canonical existing modules. Public profile edits cannot change ownership, verification notes, billing plans or moderation state. Editors can edit job posts without reading applications. Admin does not receive billing automatically. Ad manager can prepare approved-budget campaigns without gaining organic posting or payment-method access. A linked event organizer is opened only through its separately authorized workspace.

### 4.4 Events Studio

Select the organizer, then the exact event/occurrence for event operations. The selected event must propagate into forms, attendee reads, messages, exports, cancellation, reports and scanner requests; changing a label must never leave a request pointed at the previous event.

Owner/admin tools: organizer profile, create/edit/submit events, reviewed publication lifecycle, explicit start/end/timezone, venue, capacity and registration mode, approved cancellation workflow, attendees when launched, co-host/venue/sponsor relationships, content, messages, promotions, aggregate insights, permitted finance, team/access, activity history and settings.

Coordinator sees only assigned events and allowed fields/operations. They cannot create new events for the organizer, cancel by default, export contacts, grant roles or edit other events through alternate routes. Door staff receives a minimal assigned-event scanner, no public composer and no whole-roster fetch.

Existing external registration remains the baseline. Native free RSVP/check-in, paid orders, refunds and payouts are separate release gates. Co-host acceptance never creates membership or shares attendee/billing data.

### 4.5 All eight modules across workspaces

“Browse” means canonical published public records only. Additional links must not broaden management privileges.

| Module | Personal | Business | Events Studio |
| --- | --- | --- | --- |
| Business Directory | Browse; add/claim request; manage own approved businesses via workspace | Selected business profile and permitted details | Browse; linked business requires separately authorized switch |
| Marketplace | Own listings and inquiries | Business-owned listings; scoped inbox | Browse; switch to permitted Personal/Business creation flow |
| News | Read; own tips/article submissions | Brand story/tip/article submission with review | Organizer story/tip/article submission with review |
| Reels | Own uploads | Business-owned content | Organizer-owned content |
| Videos / TV | Own submissions | Business-owned content | Organizer-owned content |
| Events | Browse, submit proposal, own attendance | Browse, sponsor/co-host workflows when granted; Studio switch only if permitted | Scoped event operations and later admissions |
| Jobs | Own job posts and their applicants; separately own applications | Business job posts; applicant permission separate from editing | Browse/apply personally; recruiting uses a separately permitted owner/workspace |
| Deals | Own supported offer submissions | Business offers and review workflow | Browse; use a separately permitted Personal/Business workflow |

Do not remove a legitimate personal submission flow because a professional workspace exists. Do not enable an unsupported organization operation merely to make every catalog tile have a “Manage” button.

### 4.6 Routes and native integrations

Reuse existing paths and components where possible; the following proposed paths are contracts to reconcile with the live route inventory, not a demand to duplicate routes.

| Route / surface | Behavior |
| --- | --- |
| Public module/detail routes | Preserve discovery, eligibility, SEO and external registration |
| `/dashboard` | Personal hub |
| Existing personal profile/posts/saves/jobs/messages routes | Reuse with personal ownership; add a separate own-applicants view where necessary |
| `/dashboard/workspaces` | Membership/invitation/request picker; reuse existing equivalent |
| `/dashboard/businesses` | Preserve business list/picker |
| `/dashboard/business/:slug` and children | Scoped Business shell; resolve canonical IDs server-side |
| `/dashboard/events`, `/dashboard/events/organizer` | Preserve organizer picker/setup |
| `/dashboard/events/studio/:organizerId` and children | Scoped Studio using native event components |
| `/events/submit`, `/events/invite/:token` | Preserve acquisition workflows; distinguish team invitation tokens |
| `/dashboard/events/:eventId/scan` | Minimal event-assignment scanner after admission release |
| Existing `/organizer/events/:id/...` aliases | Apply identical scopes; gate attendee/check-in/report data until launch |
| `/dashboard/rsvps`, `/dashboard/tickets` | Human-owned records; real phase availability |
| `/dashboard/account/security` | Shared human security settings regardless of workspace |
| `/events/:slug/tickets` | External fallback until explicit registration mode and launch flag permit native issuance |
| `/admin` and staff routes | Existing governed platform roles only |

Refactor `DashboardSidebar`, `DashboardLayout`, `AuthProvider`, header/mobile menus, module summaries, `useOrganizer`, `DashboardEvents`, `OrganizerSetup`, `OrganizerCheckin` and native ownership adapters after refreshing their actual source. Preserve pending central-admin changes.

### 4.7 Clarifications that supersede mockup shortcuts

| Mockup convenience | Production requirement |
| --- | --- |
| Preview role dropdown | Omit entirely from customer UI; authorized fixtures/testing only |
| “Simulate verification” and a boolean | Real verified assurance/freshness at server/database boundaries; no client bypass |
| Sample memberships, counts, invoices, attendees and names | Current authorized data and truthful empty states; never seeded as real customers |
| “Create/edit event” sharing one sample form | Distinct operation grants and exact event ID; coordinator edits only assigned events |
| Generic cancel button for a coordinator | Require separate `events.cancel`; omitted by default |
| One entity-wide role map | Facet-scoped bindings plus event assignments; live grants decide |
| Preview-only compose/save/reply buttons | Working native flows or clearly unavailable features; no fake success |
| Personal composer with a brand still selected | Explicit author/owner alignment before submit; no silent ownership change |
| Shared role label shown on other accounts | Derive from the current authenticated membership, never from local storage |
| Passkey/recovery/session controls | Enable only the provider-supported, implemented and tested flows |
| Paid tickets / payouts roadmap tiles | No live money actions until the dedicated payment release passes |

## 5. CIAM, session and account security

Preserve the existing password/Google login and profile creation integration. Verify signup, email confirmation, OAuth cancellation/callback, password recovery/reset, resend limits, suspended accounts, session refresh and sign-out behavior before changing shared navigation. Use one safe post-auth destination resolver; allow only configured callback origins and safe internal return paths. Never auto-merge people by display name, email similarity or an unverified credential.

Account & security always targets the actual human even when opened from Business or Studio. Include supported sign-in method management, email/password changes, MFA enrollment/challenge/recovery, session review/revocation, preferences, personal data export and governed closure. Never expose credentials, recovery secrets or other people's Auth records through a team screen. Account closure must resolve owned organizations and legally/operationally retained financial records before removal; no cascading destruction of invoices/admissions.

For the proposed initial policy, owners/admins and users invoking team, ownership, financial, attendee-export or other privileged administration require MFA enrollment and appropriate elevated assurance for those privileged scopes. Sensitive actions require recent verified authentication; the proposed freshness window is ten minutes, configurable by risk class. This does not impose a new verification challenge on ordinary public browsing or every personal read. Check verified authentication-method evidence rather than merely a newly refreshed JWT timestamp. Revalidate current permission and target after verification, bind it to the intended operation/session as needed, and require a deliberate final submission. Recovery, factor removal and identity linking cannot become weaker bypasses. [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa) and [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)

Use server/database checks for assurance, including restrictive RLS where appropriate; permissive policies must not accidentally OR around MFA. Enrollment/setup routes need a carefully limited path for users who have not yet completed MFA. Reuse stricter central-admin rules. API handlers using elevated server credentials must perform equivalent caller/scope/assurance validation.

Session revocation is distinct from membership revocation. Record actual provider behavior for access-token validity, refresh revocation, multi-tab logout and sensitive-route session checks. Do not claim immediate cancellation of every already-issued JWT without enforcement evidence. Member/assignment revocation must deny subsequent protected requests through live scope checks even when the browser still holds a token. Signed media links need narrow lifetimes; purge/cancel private caches, in-flight requests and realtime subscriptions on context changes.

Provider-dependent controls:

- Supabase's currently documented passkey integration is experimental. Keep passkeys behind a separate opt-in/provider-readiness gate; confirm installed SDK, backend enablement, relying-party ID, allowed origins and recovery before implementation. It is not a prerequisite for the three dashboards. [Supabase passkeys](https://supabase.com/docs/guides/auth/passkeys)
- Verify which recovery and selective session-revocation APIs are available in the connected backend. Do not invent backup-code/device functionality or store raw MFA secrets in application tables.
- Validate provider-supported identity linking through the existing authenticated session and confirmed ownership; never build a parallel Auth system.
- Configure production email delivery, exact redirect allowlists, provider secrets, rate limits and monitoring through the actual supported service. Keep secrets out of prompts, client bundles, audit output and browser storage.

Audit events record human ID, resource owner, actor when relevant, operation, event/facet scope, outcome and server time. Log role changes, invites/acceptance/revocation, step-up outcomes, exports, sensitive billing actions and admission operations without recording bearer tokens, QR secrets, MFA codes or message bodies unnecessarily. Retention and access rules must be explicit.

## 6. Implementation sequence and release gates

Use [LOVABLE_IMPLEMENTATION_PROMPTS.md](LOVABLE_IMPLEMENTATION_PROMPTS.md), one numbered prompt at a time. This sequence replaces all older prompt sequences. A later step consumes the previous step's evidence; do not run the prompts in parallel or let a broad UI task bypass unfinished authorization.

| Step | Deliverable | Dependency / exit gate |
| --- | --- | --- |
| 1 | Refresh source, route, schema and environment baseline | Read-only review; actual isolated test target identified |
| 2 | Dormant Events and private-field hardening | M0; anonymous/private-data denial tests |
| 3 | Human login, recovery, MFA and step-up foundation | Real auth flows and assurance checks; no simulated verification |
| 4 | Shared entities, facet bindings and ownership synchronization | M1–M2; deterministic mapping and no escalation |
| 5 | Role/grant engine, team lifecycle, actor registry and bootstrap | M4 foundation; governance/delegation tests |
| 6 | Personal and Business native-module authorization | Ownership-aware adapters, RLS/storage/notification coverage |
| 7 | Organizer/event authorization and assignments | M3; event, expiry, legacy-author and revocation tests |
| 8 | Shared shell, available workspaces and public actor switching | Dependencies 3–7; context/cache/draft isolation |
| 9 | Personal dashboard and complete module access | Own records, own applicants versus own applications |
| 10 | Business dashboard and scoped operations | Each button has an authorized native implementation |
| 11 | Events Studio with external registration baseline | Exact event context; permission-limited event tools |
| 12 | Public actor content, attachments and accepted partnerships | Finish M4 + M5; moderation and no partnership privilege escalation |
| 13 | Core dashboard release review and handoff | Real database/API authorization matrix plus browser integration |
| 14 | Optional free RSVP and secure check-in release | M6; rerun relevant Step 13 checks |
| 15 | Optional paid-ticketing/finance release | M7; requires Step 14, provider readiness and separate launch decision |
| 16 | Optional ranking/signals release | M8; consent/eligibility gates and separate launch decision |

Steps 1–13 deliver the core Personal, Business and Events Studio workspaces with existing supported registration/billing behavior. They do not depend on live paid ticketing or recommender rollout. Future controls remain hidden/unavailable with truthful status until their phase is enabled. Repeat the affected release tests after Steps 14–16.

### Environment boundary

Do not equate “preview”, “draft”, a Git branch, or an unpublished frontend with database isolation. Lovable's documentation states that the built-in backend's Test/Live split was retired and that drafts do not supply a second database. Identify this project's actual backend and concrete database/Auth/storage/Edge-function targets. Use a separately verified disposable local/staging backend; if unavailable, prepare code/migrations and list unapplied work without applying them to a live connection. Do not switch backend providers merely to work around a missing environment. [Lovable environment guidance](https://docs.lovable.dev/features/environments)

### Release evidence

At each stage record changed paths, migration IDs, target environment, tests actually run, results, skipped checks, configuration requirements and rollback. Track implementation and verification separately in `docs/identity/implementation-status.md` in the application repository. No passwords, tokens or personal-data dumps in evidence.

Core regression fixtures must cover two unrelated humans, two unrelated organizations, an entity with business and organizer facets, multi-workspace membership, all role templates, active/expired/revoked assignments, pending/replayed invitations, lower-assurance sessions, suspended accounts and unavailable features. Use synthetic fixtures; never impersonate real customers or send real invitations to test.

Required denials include: guessed foreign IDs/direct deep links, forged actor/owner/module scope, private column/storage/realtime leakage, personal job applications in a company view, editors reading applicants, admins changing billing, analysts reading contact data, ad managers organic-posting/changing payment methods, coordinators managing another event/cancelling without a grant, scanners fetching rosters, co-hosts gaining management rights, stale token access after membership removal and replayed/expired step-up evidence.

Validate responsive layout, keyboard access, navigation/back/refresh, signup/recovery, multi-tab/account switching and delayed requests in the real integrated application. Offline mockup checks are not authorization or production tests.

Feature flags may disable a new UI or capability, but disabling a flag must never re-enable vulnerable legacy writes or old submitter authority. Preserve additive records for reconciliation. Prepare a concrete rollout/rollback package after verification; publishing/live migration, real notifications, real charges and activation of optional services remain separate explicit actions.

## 7. Later event ranking and recommendation rules

First apply canonical publication/moderation/non-test/organizer eligibility, cancellation, locality, access restrictions and event time validity. Then score relevance. Event ending is not deletion: cancelled/past pages can remain accessible with notices, but receive no upcoming-event promotion.

Use **one non-stacking urgency band** per event occurrence. Initial experimental multipliers can be 1.0 beyond 7 days, 1.1 within 7 days, 1.2 within 72 hours, and 1.35 within 24 hours before start; these are hypotheses, not validated ranking values. Stop countdown boosting at start. Treat “happening now” separately only if admission remains open. Set promotional weight to zero at effective end or cancellation; use a separate waitlist treatment for sold-out events.

Existing ends_at is nullable. Require an explicit end before an event qualifies for urgency promotion; legacy records without one keep ordinary discovery treatment and an explicit fallback expiry rule. Use UTC instants for comparison and the stored IANA timezone for entry/display. Recurring series need concrete occurrences, each with its own time, capacity, cancellation and admissions, before countdown rules are applied per occurrence.

Co-host acceptance expands candidates, not score by follower-count multiplication. Deduplicate by event/occurrence, apply capped co-host affinity and per-user/event frequency limits, preserve paid sponsor disclosure, and respect unfollows/blocks. Sponsorship is not an organic relevance entitlement. Keep feed pages stable using a ranking snapshot/as-of time, while rechecking cancellation/eligibility and expiring caches at the next threshold/start/end; a stale snapshot cannot keep a cancelled event promoted.




