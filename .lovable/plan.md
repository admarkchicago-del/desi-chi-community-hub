# Prompt 4 staging plan: shared entities and facet-specific membership

Scope: staging project cd5a7799 / backend aixgvkpakcwjudcrofxb from baseline 18cf42c. Follows MASTER_PLAN_V3 M1–M2 and Prompt 4 of LOVABLE_IMPLEMENTATION_PROMPTS (not the superseded V2 navigation prompt). This plan authorizes nothing; implementation requires a separate approval.

## Verified current state (read-only, this turn)
- No `entities`, `entity_members` or `actors` tables exist.
- Staging has 0 businesses, 0 organizers, 0 linked organizers, 0 open claims, 0 events without organizer. Backfill can only be proven with rollback-only synthetic fixtures here; real-data mapping evidence must be repeated on a source snapshot before any promotion.
- Organizer constraints present: one organizer per business, unique (user_id, business_id), one personal (unlinked) organizer per user, unique slug.
- Governed workflows present: `admin_claim_approve`, `admin_transfer_business_ownership`, `events_upsert_organizer`, plus Prompt 3 guarded write layer (migrations 0004–0026).

## Additive schema (M1, new migration after 0026)
- `entities`: id, slug `b-<uuid>`/`o-<uuid>` unique, display name, lifecycle (active/suspended/merged/retired), timestamps. No owner, billing or verification columns.
- `businesses.entity_id`, `event_organizers.entity_id`: nullable, unique, FK. Existing IDs, slugs, owner_id, user_id, billing and verification untouched.
- `entity_members`: id, entity_id, user_id references `profiles.user_id` (never `profiles.id`), state active/suspended/revoked, audit columns, unique (entity_id, user_id).
- `entity_member_role_bindings`: member_id, facet_kind (business|organizer), facet_id, role_template, state, source; unique (member_id, facet_kind); trigger verifies facet_id is the actual facet of the member's entity.
- `entity_member_grants`: member_id, capability, facet scope, source_kind + source_id; unique per source; effective = union of valid sources.
- `event_assignments` table shape only, empty and unused until Prompt 7.
- `entity_mapping_journal` and `entity_mapping_exceptions` (quarantine) with reason codes.
- Server-derived `consumer_only/pro_enabled` hint function (navigation only, never authority).
- All tables: RLS on, SELECT-own for authenticated where needed, no browser INSERT/UPDATE/DELETE/TRUNCATE/TRIGGER/REFERENCES, service_role full; private helpers in `private` schema, fixed search_path, PUBLIC execute revoked. No auth.users triggers.

## Backfill and quarantine (M2)
- Single transaction with table locks on businesses/organizers.
- Each business with non-null owner -> one entity + owner member + business owner binding.
- Each unlinked organizer -> own entity + owner binding on organizer facet.
- Linked organizer shares the business entity only when `organizer.business_id` exists and `organizer.user_id = business.owner_id`.
- Quarantine (no entity link, legacy rules remain): null owner, missing profile row, linked owner mismatch, suspended/deleted owner, duplicate mapping. Never infer from name, slug, email or city. Staff never become members.
- Idempotent: rerun produces zero diffs; reconciliation report compares owner sets exactly.

## Governed workflow integration
- Owner sync triggers (same transaction) on businesses.owner_id and event_organizers.user_id/business_id, allowed only from listed governed RPCs (exact-RPC guard pattern from Prompt 3).
- `admin_transfer_business_ownership` and claim approval: declare covered facets; linked organizer transfers only when explicitly included and authority checked for every facet; reconcile owner binding, sourced grants, pending invites and assignments; old owner loses only grants sourced from ownership.
- Suspension/revocation: membership state change disables all its bindings/grants; independent sources untouched.
- Per-entity `migration_state`: legacy rules only for unmigrated records; no permanent union. Event helpers stay unchanged until Prompt 7.

## Migration order
1. M1a tables, constraints, indexes, grants, RLS (empty).
2. M1b private helpers and guard triggers.
3. M2a backfill + journal/quarantine (synthetic in staging).
4. M2b owner-sync triggers and workflow RPC updates.
5. Regenerate types; no UI activation.
Rollback: drop sync triggers, null entity links, keep additive tables inert; never revert M0/Prompt 3 guards.

## Negative test matrix (rollback-only SQL, real roles)
- anon/authenticated direct writes to every new table and entity_id columns denied.
- Same user business owner + organizer analyst on one entity: bindings distinct, no cross-facet leak.
- Binding to a facet of another entity rejected; second binding same facet rejected.
- Backfill: name/slug/email match does not merge; owner mismatch quarantined; rerun idempotent; IDs/slugs/billing unchanged.
- Concurrent transfer vs backfill serialized; transfer without authority over linked facet denied; old owner loses ownership-sourced grants but keeps independent ones.
- Revoked/suspended member: no effective grants; stale JWT metadata ignored.
- Clicking create/claim/join creates no binding; pro hint never authorizes.
- Assurance: governed RPCs keep Prompt 3 step-up; low/stale/NULL denied.

## Readiness
- Isolated foundation (M1/M2 tables, synthetic backfill, sync triggers, tests) CAN proceed in staging with professional activation flags off and all provider-sensitive operations unchanged.
- Blockers to promotion: Item 5 provider-direct freshness boundary remains unresolved and unaccepted (not waived); real-data backfill evidence impossible here (empty staging); Prompt 5–7 required before any membership authority is honored by native modules. No production readiness claimed.
