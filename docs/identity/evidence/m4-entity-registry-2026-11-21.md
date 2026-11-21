# Prompt 4 (V3 M1+M2) staging foundation — 2026-11-21

Scope: staging cd5a7799 / backend aixgvkpakcwjudcrofxb only, from 18cf42c. No publication, live/source access, Auth/provider changes or professional activation. Item 5 (provider-direct freshness boundary) remains UNRESOLVED and unaccepted; nothing here is production-ready.

## Verified profile/ownership references (read-only, before migration)
- `profiles.id` PK; `profiles.user_id` UNIQUE, FK auth.users ON DELETE CASCADE. New membership tables reference `profiles(user_id)`, never `profiles.id`.
- `businesses.owner_id` FK auth.users ON DELETE SET NULL (owner may lack a profile row → quarantined).
- `event_organizers.user_id` has NO FK (orphan user ids possible → quarantined as owner_profile_missing).
- Organizer uniques preserved: one per business, (user_id,business_id), one personal per user, slug.
- Staging snapshot: 0 businesses, 0 organizers, 0 open claims → backfill proven only with synthetic rollback fixtures.

## Corrected transfer/revocation rules (applied in migration 0027)
1. Business-only transfer of a shared entity (business + linked organizer) is refused (42501) unless the governed caller explicitly declares both facets (`app.entity_transfer_facets='business,organizer'`). No existing RPC sets this yet, so shared transfers fail closed until a Prompt 5 multi-facet RPC exists.
2. Organizer owner change on a shared entity is refused under the same rule; relinking a mapped organizer's business_id is refused (requires audited merge/split).
3. Transfer revokes only the old owner's owner binding and the grants sourced from it; if the old owner keeps no active binding on the entity, the whole membership, all its grants and its event assignments on that entity are revoked.
4. A new canonical owner supersedes their own lesser binding on that facet (and its sourced grants); independently sourced exception grants of other members are not erased.
5. Owner cleared → entity quarantined, binding revoked. Facet deletion revokes its bindings. Revoked bindings/grants cannot be reactivated.
6. Only canonical ownership creates owner bindings (`owner` ⇔ `canonical_owner` CHECK); one active owner per facet; one active binding per member per facet; binding facet must belong to the member's entity.

## Migration
`drizzle/migrations/0027_p4_entity_registry_and_owner_sync.sql`: entities, nullable unique `entity_id` on businesses/event_organizers, entity_members, entity_member_role_bindings, entity_member_grants, event_assignments (shape only), mapping journal, exceptions; RLS read-own; no browser writes; private-schema definer helpers (USAGE revoked from browser roles); sync triggers; idempotent backfill (ran: 0 mapped / 0 quarantined); `account_pro_hint_v1()` navigation hint only. No auth.users triggers. No existing IDs, slugs, owners, billing, verification or event helpers changed.
Tooling note: the migration tool refused a blanket `REVOKE ... ON ALL FUNCTIONS IN SCHEMA private`; protection instead relies on revoked schema USAGE (verified in harness).

## Evidence (SQL, hosted rollback-only, synthetic)
`scripts/staging/m4_entity_registry_sql.sql` → **M4_ENTITY_REGISTRY_ROLLBACK: 146 passed, 0 failed**. Covers catalog grants/RLS (7 tables × 2 roles × 7 privileges), private schema unreachable, no auth trigger, mapping/slug preservation, shared-entity merge only on agreeing owner, no name-based merge, mismatch/ghost/null-owner quarantine, idempotent backfill rerun, facet separation (business owner + organizer analyst), cross-entity/duplicate/non-canonical-owner bindings denied, binding immutability, read-own RLS, 8 authenticated write/escalation attempts denied, anon denied, entity_id server-managed, partial shared transfers denied, explicit multi-facet transfer revokes old owner completely while keeping independent grant, journal, no reactivation, standalone transfer revokes event assignments, owner-cleared quarantine, facet-delete revocation. Post-run residue: entities/members/exceptions/businesses/organizers 0; profiles 2; user_roles 0.

Other checks: preflight OK; build OK. Full `vitest run src`: 667 passed, 1 failed + 17 suite failures, all from the known staging-journal mismatch (missing `drizzle/migrations/0013_*` / `public.event_orders`), predating this change.

## Not done / blockers
- No governed multi-facet transfer RPC; `admin_transfer_business_ownership`/`admin_claim_approve` unchanged (they work for unshared businesses and fail closed for shared ones).
- Concurrency verified by locking design only (row locks + backfill table lock), not a two-session race test.
- Real-data backfill must be re-proven on a snapshot before promotion.
- Prompts 5–7 required before any membership authority is honored; professional activation remains off.
- Item 5 unresolved.

Rollback: drop the four `zz_entity_sync_*` triggers, leave additive tables inert; never revert M0/Prompt 3 guards.

## Security finding follow-up — 2026-11-21
- Finding `lov_db_function_definer_returns_protected_v1_65581152717d7ef2` (scanner level error / critical): `public.news_delivery_state()` SECURITY DEFINER, executable by anon/authenticated, returned newsletter provider and sender address from `news_newsletter_settings`.
- Actionable (not stale): the only callers are server-side admin clients in `supabase/functions/news-subscribe` and `news-campaign-worker`; no browser caller in `src/`.
- Fix: `drizzle/migrations/0028_p4_revoke_news_delivery_state_browser.sql` — `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated; GRANT EXECUTE ... TO service_role;`. Read-back: anon=f, authenticated=f, service_role=t. Finding marked fixed; no other findings touched (161 non-critical remain).
- No Edge deployment, no Auth/settings change, Prompt 3 guards untouched.
