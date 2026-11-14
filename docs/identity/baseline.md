# Prompt 1 current baseline

## Identity, source and targets
- Project: DESIHERALD USA; Lovable project b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.
- Source inspected: `4ab19d925971494ffb3cc7102cc0595cbea1038e`; working tree initially clean. No pending central-admin files or unrelated generated edits were present. No replacement of historical source.
- Root AGENTS.md was read and preserved byte-for-byte. Current platform admin matrix lives in src/lib/admin/permissions.ts; its own comments distinguish UI exposure from server RLS. Existing role/route/DB helpers differ (not one new capability engine). No MFA/assurance implementation was found in inspected staff/auth paths; do not assume stronger central-admin protection exists.
- Preview: https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app
- Published/primary: https://desiheraldusa.lovable.app
- www.desiherald.com remains initiated, not live. These are target addresses, not proof the published artifact matches repository head; published commit and deployed Edge digests are unavailable.
- Managed Lovable Cloud backend confirmed active/reachable, with tooling and client bound to the same instance. No second runtime target identified. Backend endpoint/keys deliberately omitted from evidence.

## Authentication: current evidence versus gaps
Hosted public `GET /auth/v1/settings` returned HTTP 200 using the existing public configuration; only nonsecret fields retained. Email=true, Google=true, phone=false, anonymous_users=false, disable_signup=false, mailer_autoconfirm=true, phone_autoconfirm=false. SMS provider field says twilio, but phone is disabled; this does not establish configured SMS delivery. Other listed external providers=false. Auto-confirm is an observed existing setting, not a change made here; signup UI still tells people to confirm email.

One AuthProvider in src/hooks/useAuth.tsx wraps application routes; the shared generated client is preserved. Profiles use independent UUID PK and unique nonnull user_id FK to auth.users. Existing on_auth_user_created calls public.handle_new_user, inserts profiles by user_id, and does not add the V3 membership model.

Auth.tsx uses password signup/sign-in and Google via the existing Lovable integration. Staff default routing and requested redirect handling are not V3's centralized safe intent resolver; callback/confirmation destinations concatenate the requested path. Recovery/reset, MFA enrollment/challenge, real step-up, selective session revocation, verified linking and passkeys are not certified. DashboardSettings currently contains sample account/session fields and a local twoFA toggle without provider calls; these are existing placeholders, not real security controls. No change permitted in this baseline.

Hosted admin settings (exact redirect allowlist/site URL, SMTP, rate limits, HIBP, current-password requirement, MFA/passkey enablement/recovery, selective revocation APIs) could not be enumerated by available read-only tools. Public settings do not prove them. No sign-in/signup/recovery/invite challenge was attempted.

## Schema and journal
- 190 public tables, 767 public functions from connected catalog.
- Repository drizzle journal: 35 entries, idx 0–34, latest 0034_reel_poster_submission_guard; matching connected drizzle history count 35 and latest created_at 1794625524843. Count/timestamp alignment is not a complete migration hash reconciliation.
- Older supabase/migrations directory: 265 files; connected supabase_migrations history: 265, earliest 20260602200711, latest 20260822083623. These historical files are separate from the forward drizzle chain; do not restart numbering at zero.
- V3 entities/entity_members/facet role bindings/member grants/actors/posts/interactions/event_rsvps/event_cohosts/actor_follows/event_assignments are absent. No V1 package installed based on these catalog checks.
- Current counts: businesses 18, organizers 10, linked organizers 3, events 1, missing ends_at 1, events with neither organizer nor business 0; ticket tiers/orders/tickets each 0; Reels 39, media_assets 88. Total records, not public supply. Earlier plan (3 organizers/10 events) and earlier Reel/media counts are stale.
- Safe aggregate checks: linked organizer/business owner conflicts 0; events with both links disagreeing 0. Empty tickets do not prove future integrity or orphan safety.
- Existing unique organizer indexes retain one organizer per business and one unlinked organizer per human.
- Effective poster submit/approve flags false; analytics ingest false. No flags or rows written.

## Revalidated historical Events issues (catalog/source, not exploit tests)
1. events_ticketing_dormant_guard returns for auth.uid() NULL; it blocks signed-in nonstaff only. It is attached to orders and tiers, not tickets in the queried trigger set. Anon and authenticated have table-level INSERT/UPDATE/DELETE on tiers/orders/tickets; orders insert guest policy persists. No real order/ticket issued. M0 remains necessary.
2. can_manage_event and is_event_organizer still accept submitter_id alongside business/organizer owner. events_my_events calls can_manage_event. Later scoped access must refactor all sibling paths together rather than retaining permanent former-submitter authority.
3. Organizer SELECT is column-granted rather than full-table granted. Independently rechecked on 2026-11-14 during documentation closeout: `pg_policies` reports `organizers public read` on `public.event_organizers`, roles `{public}`, command SELECT, USING `(is_active = true)`. This is an active-row predicate, not an unconditional policy. `has_column_privilege` confirms verification_note SELECT=true for both anon and authenticated, while email/phone SELECT=false for both. Private verification notes remain exposed on rows admitted by the public active-row policy; that column exposure remains a current catalog gap. The unconditional-policy statement in the intact imported MASTER_PLAN_V3.md is historical evidence, not the current baseline. This recheck used read-only catalog/privilege queries, not data retrieval or an exploit test.
4. Tiers/orders have PK only; tickets PK and ticket_code unique only in inspected constraints. Event/order/tier cross-event FKs are absent. OrganizerCheckin selects all ticket columns and directly updates browser timestamp without checked_in_by or atomic QR redemption.

## Storage, functions and notification environment
Seven connected buckets: resumes, media, business-media, claim-evidence, marketplace-media, deal-media, reels. All public=false; bucket size/mime limits null. Privacy also depends on object policies, signed URLs and eligibility; private bucket alone is not certification.

Storage object policies include owner/staff business media, claimant-only evidence, Marketplace listing scopes, Deals scopes, resumes ownership/recruitment and Reels storage helpers. Shared contract-v1 restrictive rules prevent browser original mutation; approved current-version variants require media_public_eligible_v1. Public originals are not a new identity surface.

Repository has 25 Edge entry folders (listed in inventory); config JWT settings are source evidence only. Available tools exposed no read-only management enumeration of deployed Edge versions. No deployed function was invoked/probed to infer inventory, no email queue was processed, no QA/cleanup/payment/telemetry endpoint called. Preserve previously documented retired canary endpoints; do not recreate them.

## Isolation verdict
No verified disposable database + Auth + storage + function environment. docker and supabase CLIs absent; no alternate local stack configuration identified. Local Vite is frontend only. PGlite dependency and synthetic SQL fixtures exist, but mocked auth/storage/helper schemas are not a real Auth, object storage or Edge stack. The credential-stripping runner can still allow Vite .env loading and is not a network firewall.

Required setup before application: independently provisioned disposable same-provider-compatible stack, independently identified DB/Auth/storage/function endpoints and credentials; synthetic-only users/objects, sandbox email/payment sinks, local/staging callback allowlist, reset/teardown procedure, and egress blocks preventing shared-live access. Verify each plane separately and document endpoint separation with secret-free evidence. Do not rely on retired Test/Live labels. No setup is provisioned in Prompt 1.
