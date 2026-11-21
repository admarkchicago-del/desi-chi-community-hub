-- Prompt 5 (staging): permission engine, capability manifest, V3 role templates and delegation ceilings,
-- scoped invitations, actors (profile/entity exclusive arc), caller-scoped bootstrap and read-only My access.
-- Professional activation stays OFF (launch flag false). No native module adapters read this yet (Prompts 6/7).

CREATE TABLE private.identity_capabilities(
  capability text PRIMARY KEY CHECK (capability ~ '^[a-z_]+(\.[a-z_]+)+$'),
  family text NOT NULL, scope_kinds text[] NOT NULL,
  requires_assurance boolean NOT NULL DEFAULT false, requires_entitlement boolean NOT NULL DEFAULT false,
  description text NOT NULL);
CREATE TABLE private.identity_role_template_caps(
  role_template text NOT NULL, scope_kind text NOT NULL CHECK (scope_kind IN ('business','organizer','event')),
  capability text NOT NULL REFERENCES private.identity_capabilities(capability),
  PRIMARY KEY (role_template,scope_kind,capability));
CREATE TABLE private.identity_delegation(
  assigner_template text NOT NULL, scope_kind text NOT NULL CHECK (scope_kind IN ('business','organizer')),
  assignable_template text NOT NULL, PRIMARY KEY (assigner_template,scope_kind,assignable_template));
CREATE TABLE private.identity_launch_flags(flag text PRIMARY KEY, enabled boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());
-- STAGING-ONLY test mail sink: synthetic recipients only; never promoted.
CREATE TABLE private.identity_invite_test_sink(id bigserial PRIMARY KEY, invitation_id uuid NOT NULL, recipient_email text NOT NULL, token text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
INSERT INTO private.identity_launch_flags(flag,enabled) VALUES('professional_workspaces',false);

INSERT INTO private.identity_capabilities(capability,family,scope_kinds,requires_assurance,requires_entitlement,description) VALUES
 ('identity.act_as_entity','identity','{business,organizer}',false,false,'Publish as the entity actor; grants no module management'),
 ('business.profile.edit','business','{business}',false,false,'Edit canonical business profile'),
 ('organizer.profile.edit','organizer','{organizer}',false,false,'Edit canonical organizer profile'),
 ('marketplace.manage','commerce','{business}',false,false,'Manage business-owned marketplace listings'),
 ('jobs.manage','commerce','{business}',false,false,'Manage business-owned job posts'),
 ('jobs.applicants.read','commerce','{business}',false,false,'Read applicants to business-owned jobs'),
 ('deals.manage','commerce','{business}',false,false,'Manage business-owned deals'),
 ('content.create','content','{business,organizer}',false,false,'Create entity content (native moderation applies)'),
 ('content.edit','content','{business,organizer}',false,false,'Edit entity content'),
 ('content.submit','content','{business,organizer}',false,false,'Submit entity content for review'),
 ('messages.read','inbox','{business,organizer,event}',false,false,'Read scoped conversations'),
 ('messages.reply','inbox','{business,organizer,event}',false,false,'Reply in scoped conversations'),
 ('promotions.manage','campaigns','{business,organizer}',false,false,'Manage eligible campaigns'),
 ('promotions.spend_authorized','campaigns','{business,organizer}',true,true,'Spend against a server-approved budget'),
 ('analytics.read_aggregate','analytics','{business,organizer}',false,false,'Aggregate reporting only'),
 ('billing.read','finance','{business,organizer}',false,false,'Read billing'),
 ('billing.manage','finance','{business,organizer}',true,true,'Delegated finance actions'),
 ('refund.issue','finance','{organizer}',true,true,'Issue refunds (separate later grant)'),
 ('payout.manage','finance','{organizer}',true,true,'Manage payouts (separate later grant)'),
 ('events.create','events','{organizer}',false,false,'Create organizer events'),
 ('events.read','events','{organizer,event}',false,false,'Read organizer/assigned events'),
 ('events.edit','events','{organizer,event}',false,false,'Edit organizer/assigned events'),
 ('events.submit','events','{organizer,event}',false,false,'Submit events for review'),
 ('events.cancel','events','{organizer}',false,false,'Cancel organizer events'),
 ('attendees.read_limited','attendees','{organizer,event}',false,false,'Purpose-limited attendee projection'),
 ('attendees.contact','attendees','{organizer,event}',false,false,'Contact attendees'),
 ('attendees.export','attendees','{organizer}',true,false,'Bulk attendee export (step-up)'),
 ('checkin.redeem','admissions','{event}',false,false,'Admission check in an explicit window'),
 ('checkin.undo','admissions','{event}',true,false,'Supervisor undo (separate grant)'),
 ('cohosts.manage','partnerships','{organizer}',false,false,'Manage co-hosts (distribution only)'),
 ('team.invite','administration','{business,organizer}',true,false,'Invite within delegation ceiling'),
 ('team.change_lower_roles','administration','{business,organizer}',true,false,'Change lower roles within ceiling'),
 ('team.revoke','administration','{business,organizer}',true,false,'Revoke lower roles/invitations within ceiling'),
 ('settings.manage','administration','{business,organizer}',false,false,'Manage scoped settings'),
 ('audit.read','administration','{business,organizer}',false,false,'Read scoped audit trail'),
 ('ownership.transfer','administration','{business,organizer}',true,false,'Canonical transfer workflow only');

INSERT INTO private.identity_role_template_caps(role_template,scope_kind,capability)
SELECT t.r,t.k,unnest(t.caps) FROM (VALUES
 ('owner','business',ARRAY['identity.act_as_entity','business.profile.edit','marketplace.manage','jobs.manage','jobs.applicants.read','deals.manage','content.create','content.edit','content.submit','messages.read','messages.reply','promotions.manage','promotions.spend_authorized','analytics.read_aggregate','billing.read','billing.manage','team.invite','team.change_lower_roles','team.revoke','settings.manage','audit.read','ownership.transfer']),
 ('admin','business',ARRAY['identity.act_as_entity','business.profile.edit','marketplace.manage','jobs.manage','jobs.applicants.read','deals.manage','content.create','content.edit','content.submit','messages.read','messages.reply','promotions.manage','analytics.read_aggregate','team.invite','team.change_lower_roles','team.revoke','settings.manage','audit.read']),
 ('content_editor','business',ARRAY['identity.act_as_entity','business.profile.edit','marketplace.manage','jobs.manage','deals.manage','content.create','content.edit','content.submit']),
 ('analyst','business',ARRAY['analytics.read_aggregate']),
 ('ad_manager','business',ARRAY['promotions.manage','analytics.read_aggregate']),
 ('billing_manager','business',ARRAY['billing.read','billing.manage']),
 ('owner','organizer',ARRAY['identity.act_as_entity','organizer.profile.edit','events.create','events.read','events.edit','events.submit','events.cancel','attendees.read_limited','attendees.contact','attendees.export','cohosts.manage','content.create','content.edit','content.submit','messages.read','messages.reply','promotions.manage','promotions.spend_authorized','analytics.read_aggregate','billing.read','billing.manage','team.invite','team.change_lower_roles','team.revoke','settings.manage','audit.read','ownership.transfer']),
 ('admin','organizer',ARRAY['identity.act_as_entity','organizer.profile.edit','events.create','events.read','events.edit','events.submit','events.cancel','attendees.read_limited','attendees.contact','cohosts.manage','content.create','content.edit','content.submit','messages.read','messages.reply','promotions.manage','analytics.read_aggregate','team.invite','team.change_lower_roles','team.revoke','settings.manage','audit.read']),
 ('content_editor','organizer',ARRAY['identity.act_as_entity','organizer.profile.edit','content.create','content.edit','content.submit']),
 ('analyst','organizer',ARRAY['analytics.read_aggregate']),
 ('ad_manager','organizer',ARRAY['promotions.manage','analytics.read_aggregate']),
 ('billing_manager','organizer',ARRAY['billing.read','billing.manage']),
 ('event_coordinator','event',ARRAY['events.read','events.edit','events.submit','attendees.read_limited','messages.read','messages.reply']),
 ('door_staff','event',ARRAY['checkin.redeem'])) AS t(r,k,caps);

INSERT INTO private.identity_delegation(assigner_template,scope_kind,assignable_template) VALUES
 ('owner','business','admin'),
 ('owner','business','content_editor'),
 ('owner','business','analyst'),
 ('owner','business','ad_manager'),
 ('owner','business','billing_manager'),
 ('admin','business','content_editor'),
 ('admin','business','analyst'),
 ('admin','business','ad_manager'),
 ('owner','organizer','admin'),
 ('owner','organizer','content_editor'),
 ('owner','organizer','analyst'),
 ('owner','organizer','ad_manager'),
 ('owner','organizer','billing_manager'),
 ('owner','organizer','event_coordinator'),
 ('owner','organizer','door_staff'),
 ('admin','organizer','content_editor'),
 ('admin','organizer','analyst'),
 ('admin','organizer','ad_manager'),
 ('admin','organizer','event_coordinator'),
 ('admin','organizer','door_staff');

-- ===== Actors: checked exclusive arc; writes only via private functions =====
CREATE TABLE public.actors(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('profile','entity')),
  profile_user_id uuid UNIQUE REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  entity_id uuid UNIQUE REFERENCES public.entities(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind='profile' AND profile_user_id IS NOT NULL AND entity_id IS NULL) OR (kind='entity' AND entity_id IS NOT NULL AND profile_user_id IS NULL)));
REVOKE ALL ON public.actors FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.actors TO service_role;
ALTER TABLE public.actors ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER a0_entity_registry_guard BEFORE INSERT OR UPDATE OR DELETE ON public.actors FOR EACH ROW EXECUTE FUNCTION private.entity_registry_write_guard();
CREATE TRIGGER a0_entity_registry_truncate_guard BEFORE TRUNCATE ON public.actors FOR EACH STATEMENT EXECUTE FUNCTION private.entity_registry_write_guard();
CREATE FUNCTION private.actor_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$ BEGIN
  RAISE EXCEPTION 'Actors are immutable' USING ERRCODE='42501'; END $f$;
CREATE TRIGGER b0_actor_immutable BEFORE UPDATE ON public.actors FOR EACH ROW EXECUTE FUNCTION private.actor_immutable();

CREATE FUNCTION private.entity_actor_on_insert() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  INSERT INTO public.actors(kind,entity_id) VALUES('entity',NEW.id) ON CONFLICT (entity_id) DO NOTHING;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  RETURN NULL; END $f$;
CREATE TRIGGER zz_entity_actor AFTER INSERT ON public.entities FOR EACH ROW EXECUTE FUNCTION private.entity_actor_on_insert();

CREATE FUNCTION private.actor_ensure_profile(_user uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); aid uuid; BEGIN
  SELECT id INTO aid FROM public.actors WHERE profile_user_id=_user;
  IF aid IS NULL AND EXISTS (SELECT 1 FROM public.profiles WHERE user_id=_user) THEN
    PERFORM pg_catalog.set_config('app.entity_sync','on',true);
    INSERT INTO public.actors(kind,profile_user_id) VALUES('profile',_user) ON CONFLICT (profile_user_id) DO NOTHING;
    PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
    SELECT id INTO aid FROM public.actors WHERE profile_user_id=_user;
  END IF;
  RETURN aid; END $f$;

DO $b$ BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  INSERT INTO public.actors(kind,entity_id) SELECT 'entity',id FROM public.entities ON CONFLICT DO NOTHING;
  INSERT INTO public.actors(kind,profile_user_id) SELECT 'profile',user_id FROM public.profiles ON CONFLICT DO NOTHING;
  PERFORM pg_catalog.set_config('app.entity_sync','',true);
END $b$;

-- ===== Decision engine (authority-only and full decision) =====
CREATE FUNCTION private.identity_flag(_flag text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT coalesce((SELECT enabled FROM private.identity_launch_flags WHERE flag=_flag),false) $f$;

CREATE FUNCTION private.identity_user_active(_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT _user IS NOT NULL AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id=_user AND (u.banned_until IS NULL OR u.banned_until<=now())) $f$;

CREATE FUNCTION private.identity_facet_entity(_kind text,_facet uuid) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT CASE _kind WHEN 'business' THEN (SELECT entity_id FROM public.businesses WHERE id=_facet)
                    WHEN 'organizer' THEN (SELECT entity_id FROM public.event_organizers WHERE id=_facet) END $f$;

CREATE FUNCTION private.identity_entity_eligible(_entity uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT EXISTS (SELECT 1 FROM public.entities e WHERE e.id=_entity AND e.lifecycle='active' AND e.migration_state='migrated') $f$;

-- Active template on a facet for a user (live rows only).
CREATE FUNCTION private.identity_facet_template(_user uuid,_kind text,_facet uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT r.role_template FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id
  WHERE m.user_id=_user AND m.state='active' AND r.state='active' AND r.facet_kind=_kind AND r.facet_id=_facet LIMIT 1 $f$;

-- Authority only: live membership + (binding template OR unexpired exception grant). No flag/assurance/entitlement.
CREATE FUNCTION private.identity_holds(_user uuid,_cap text,_kind text,_facet uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT EXISTS (SELECT 1 FROM public.entity_members m JOIN public.entity_member_role_bindings r ON r.member_id=m.id
                 JOIN private.identity_role_template_caps t ON t.role_template=r.role_template AND t.scope_kind=_kind AND t.capability=_cap
                 WHERE m.user_id=_user AND m.state='active' AND r.state='active' AND r.facet_kind=_kind AND r.facet_id=_facet
                   AND m.entity_id=private.identity_facet_entity(_kind,_facet))
      OR EXISTS (SELECT 1 FROM public.entity_members m JOIN public.entity_member_grants g ON g.member_id=m.id
                 JOIN private.identity_capabilities c ON c.capability=g.capability AND _kind=ANY(c.scope_kinds)
                 WHERE m.user_id=_user AND m.state='active' AND g.state='active' AND g.source_kind='exception' AND g.capability=_cap
                   AND g.facet_kind=_kind AND g.facet_id=_facet AND (g.valid_until IS NULL OR g.valid_until>now())
                   AND m.entity_id=private.identity_facet_entity(_kind,_facet)) $f$;

-- Full decision. Returns 'allow' or a stable denial reason. Never reads JWT role metadata or platform roles.
CREATE FUNCTION private.identity_decide(_user uuid,_cap text,_kind text,_scope uuid) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE c private.identity_capabilities%ROWTYPE; ent uuid; org uuid; ok boolean:=false; BEGIN
  IF _user IS NULL THEN RETURN 'unauthenticated'; END IF;
  IF private.identity_user_active(_user) IS DISTINCT FROM TRUE THEN RETURN 'account_inactive'; END IF;
  SELECT * INTO c FROM private.identity_capabilities WHERE capability=_cap;
  IF NOT FOUND OR _kind IS NULL OR NOT (_kind=ANY(c.scope_kinds)) OR _scope IS NULL THEN RETURN 'unknown_capability_or_scope'; END IF;
  IF private.identity_flag('professional_workspaces') IS DISTINCT FROM TRUE THEN RETURN 'launch_disabled'; END IF;
  IF _kind='event' THEN
    SELECT e.organizer_id INTO org FROM public.events e WHERE e.id=_scope;
    ent:=private.identity_facet_entity('organizer',org);
    IF ent IS NULL OR NOT private.identity_entity_eligible(ent) THEN RETURN 'scope_ineligible'; END IF;
    ok:=EXISTS (SELECT 1 FROM public.event_assignments a WHERE a.event_id=_scope AND a.user_id=_user AND a.capability=_cap
                 AND a.revoked_at IS NULL AND a.valid_from<=now() AND a.expires_at>now())
        OR ('organizer'=ANY(c.scope_kinds) AND private.identity_holds(_user,_cap,'organizer',org));
  ELSE
    ent:=private.identity_facet_entity(_kind,_scope);
    IF ent IS NULL OR NOT private.identity_entity_eligible(ent) THEN RETURN 'scope_ineligible'; END IF;
    ok:=private.identity_holds(_user,_cap,_kind,_scope);
  END IF;
  IF NOT ok THEN RETURN 'no_grant'; END IF;
  IF c.requires_entitlement THEN RETURN 'entitlement_unverified'; END IF;
  IF c.requires_assurance THEN
    IF _user IS DISTINCT FROM auth.uid() THEN RETURN 'assurance_unavailable'; END IF;
    IF public.account_security_fresh_v1() IS DISTINCT FROM TRUE THEN RETURN 'assurance_required'; END IF;
  END IF;
  RETURN 'allow';
END $f$;

-- Delegation ceiling: template table + assigner must hold every capability it delegates (authority-only).
CREATE FUNCTION private.identity_can_assign(_user uuid,_kind text,_facet uuid,_template text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT EXISTS (SELECT 1 FROM private.identity_delegation d WHERE d.assigner_template=private.identity_facet_template(_user,_kind,_facet)
                   AND d.scope_kind=_kind AND d.assignable_template=_template)
     AND CASE WHEN _template IN ('event_coordinator','door_staff') THEN _kind='organizer' AND private.identity_holds(_user,'events.edit','organizer',_facet)
              ELSE NOT EXISTS (SELECT 1 FROM private.identity_role_template_caps t WHERE t.role_template=_template AND t.scope_kind=_kind
                                 AND NOT private.identity_holds(_user,t.capability,_kind,_facet)) END $f$;

-- Current-caller gate: verified, unrevoked session and active account.
CREATE FUNCTION private.identity_gate() RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE uid uuid:=auth.uid(); BEGIN
  IF uid IS NULL OR public.account_security_session_valid_v1() IS DISTINCT FROM TRUE OR public.account_security_actor_active_v1() IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Active verified session required' USING ERRCODE='42501'; END IF;
  RETURN uid; END $f$;

CREATE FUNCTION private.identity_require(_user uuid,_cap text,_kind text,_scope uuid) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE r text:=private.identity_decide(_user,_cap,_kind,_scope); BEGIN
  IF r<>'allow' THEN RAISE EXCEPTION 'Not permitted: %',r USING ERRCODE='42501'; END IF; END $f$;

CREATE FUNCTION private.identity_audit(_actor uuid,_action text,_kind text,_facet uuid,_target uuid,_detail jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  INSERT INTO public.identity_audit_log(actor_id,action,entity_id,facet_kind,facet_id,target_user_id,detail)
    VALUES(_actor,_action,private.identity_facet_entity(_kind,_facet),_kind,_facet,_target,coalesce(_detail,'{}'::jsonb));
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true); END $f$;

CREATE FUNCTION private.identity_lock_entity(_kind text,_facet uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE ent uuid:=private.identity_facet_entity(_kind,_facet); BEGIN
  IF ent IS NULL THEN RAISE EXCEPTION 'Not permitted: scope_ineligible' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM public.entities WHERE id=ent FOR SHARE;
  RETURN ent; END $f$;

-- ===== Invitations =====
CREATE FUNCTION private.identity_invite_create(_uid uuid,_facet_kind text,_facet_id uuid,_role_template text,_recipient_email text,_event_id uuid,_starts timestamptz,_ends timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE ent uuid; em text:=lower(btrim(coalesce(_recipient_email,''))); tok text; iid uuid; prior text:=current_setting('app.entity_sync',true); BEGIN
  ent:=private.identity_lock_entity(_facet_kind,_facet_id);
  PERFORM private.identity_require(_uid,'team.invite',_facet_kind,_facet_id);
  IF _role_template IS NULL OR private.identity_can_assign(_uid,_facet_kind,_facet_id,_role_template) IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Not permitted: delegation_ceiling' USING ERRCODE='42501'; END IF;
  IF em !~ '^[a-z0-9._%+-]+@(example\.(test|com|org|net)|[a-z0-9-]+\.invalid)$' THEN
    RAISE EXCEPTION 'Invitation delivery unavailable: staging accepts synthetic recipients only' USING ERRCODE='22023'; END IF;
  IF EXISTS (SELECT 1 FROM auth.users u WHERE u.id=_uid AND lower(u.email)=em) THEN RAISE EXCEPTION 'Cannot invite yourself' USING ERRCODE='22023'; END IF;
  IF _role_template IN ('event_coordinator','door_staff') THEN
    IF _event_id IS NULL OR _starts IS NULL OR _ends IS NULL OR _ends<=_starts OR _ends<=now() OR _ends>_starts+interval '90 days'
       OR NOT EXISTS (SELECT 1 FROM public.events e WHERE e.id=_event_id AND e.organizer_id=_facet_id) THEN
      RAISE EXCEPTION 'Event assignments need an organizer event and explicit validity window' USING ERRCODE='22023'; END IF;
  ELSIF _event_id IS NOT NULL OR _starts IS NOT NULL OR _ends IS NOT NULL THEN
    RAISE EXCEPTION 'Event fields only apply to event assignments' USING ERRCODE='22023'; END IF;
  tok:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  INSERT INTO public.entity_invitations(entity_id,facet_kind,facet_id,role_template,event_id,assignment_starts_at,assignment_ends_at,recipient_email,token_hash,issuer_user_id)
    VALUES(ent,_facet_kind,_facet_id,_role_template,_event_id,_starts,_ends,em,pg_catalog.sha256(convert_to(tok,'UTF8')),_uid) RETURNING id INTO iid;
  INSERT INTO private.identity_invite_test_sink(invitation_id,recipient_email,token) VALUES(iid,em,tok);
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  PERFORM private.identity_audit(_uid,'invitation_created',_facet_kind,_facet_id,NULL,jsonb_build_object('invitation_id',iid,'role_template',_role_template,'event_id',_event_id));
  RETURN iid; END $f$;

CREATE FUNCTION private.identity_invite_accept(_uid uuid,_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE h bytea; ent uuid; inv public.entity_invitations%ROWTYPE; mid uuid; bid uuid; prior text:=current_setting('app.entity_sync',true); n int; BEGIN
  IF _token IS NULL OR _token !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501'; END IF;
  h:=pg_catalog.sha256(convert_to(_token,'UTF8'));
  SELECT entity_id INTO ent FROM public.entity_invitations WHERE token_hash=h;
  IF ent IS NULL THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM public.entities WHERE id=ent FOR SHARE;
  SELECT * INTO inv FROM public.entity_invitations WHERE token_hash=h FOR UPDATE;
  IF inv.state<>'pending' THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=_uid AND lower(u.email)=inv.recipient_email AND u.email_confirmed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501'; END IF;
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  IF inv.expires_at<=now() THEN
    UPDATE public.entity_invitations SET state='expired' WHERE id=inv.id;
    PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
    RETURN jsonb_build_object('accepted',false,'reason','expired');
  END IF;
  -- Issuer authority rechecked live (authority-only; issuer is not the current session).
  IF _uid=inv.issuer_user_id OR private.identity_user_active(inv.issuer_user_id) IS DISTINCT FROM TRUE
     OR private.identity_flag('professional_workspaces') IS DISTINCT FROM TRUE
     OR NOT private.identity_entity_eligible(inv.entity_id)
     OR private.identity_facet_entity(inv.facet_kind,inv.facet_id) IS DISTINCT FROM inv.entity_id
     OR NOT private.identity_holds(inv.issuer_user_id,'team.invite',inv.facet_kind,inv.facet_id)
     OR NOT private.identity_can_assign(inv.issuer_user_id,inv.facet_kind,inv.facet_id,inv.role_template)
     OR (inv.event_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.events e WHERE e.id=inv.event_id AND e.organizer_id=inv.facet_id)) THEN
    RAISE EXCEPTION 'Invitation unavailable: issuer authority no longer valid' USING ERRCODE='42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id=_uid) THEN RAISE EXCEPTION 'Profile required' USING ERRCODE='42501'; END IF;
  IF inv.event_id IS NULL THEN
    IF private.identity_facet_template(_uid,inv.facet_kind,inv.facet_id) IS NOT NULL THEN
      RAISE EXCEPTION 'Already holds a role on this facet; use a governed role change' USING ERRCODE='42501'; END IF;
    INSERT INTO public.entity_members(entity_id,user_id) VALUES(inv.entity_id,_uid)
      ON CONFLICT (entity_id,user_id) DO UPDATE SET state='active',revoked_at=NULL,revoked_reason=NULL RETURNING id INTO mid;
    INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind,granted_by)
      VALUES(mid,inv.entity_id,inv.facet_kind,inv.facet_id,inv.role_template,'governed_assignment',inv.issuer_user_id) RETURNING id INTO bid;
  ELSE
    INSERT INTO public.event_assignments(event_id,user_id,capability,valid_from,expires_at,created_by,invitation_id)
      SELECT inv.event_id,_uid,t.capability,inv.assignment_starts_at,inv.assignment_ends_at,inv.issuer_user_id,inv.id
      FROM private.identity_role_template_caps t WHERE t.role_template=inv.role_template AND t.scope_kind='event';
    GET DIAGNOSTICS n = ROW_COUNT;
  END IF;
  UPDATE public.entity_invitations SET state='accepted',accepted_by=_uid,accepted_at=now() WHERE id=inv.id;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  PERFORM private.identity_audit(_uid,'invitation_accepted',inv.facet_kind,inv.facet_id,_uid,jsonb_build_object('invitation_id',inv.id,'role_template',inv.role_template,'issuer_user_id',inv.issuer_user_id,'binding_id',bid,'event_id',inv.event_id));
  RETURN jsonb_build_object('accepted',true,'facet_kind',inv.facet_kind,'facet_id',inv.facet_id,'role_template',inv.role_template,'event_id',inv.event_id);
END $f$;

CREATE FUNCTION private.identity_invite_revoke(_uid uuid,_invitation_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE inv public.entity_invitations%ROWTYPE; prior text:=current_setting('app.entity_sync',true); BEGIN
  SELECT * INTO inv FROM public.entity_invitations WHERE id=_invitation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM public.entities WHERE id=inv.entity_id FOR SHARE;
  SELECT * INTO inv FROM public.entity_invitations WHERE id=_invitation_id FOR UPDATE;
  IF private.identity_decide(_uid,'team.revoke',inv.facet_kind,inv.facet_id)<>'allow'
     OR (inv.issuer_user_id<>_uid AND NOT private.identity_can_assign(_uid,inv.facet_kind,inv.facet_id,inv.role_template)) THEN
    RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  IF inv.state<>'pending' THEN RAISE EXCEPTION 'Invitation is no longer pending' USING ERRCODE='P0409'; END IF;
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  UPDATE public.entity_invitations SET state='revoked',revoked_at=now(),revoked_reason='revoked_by_member' WHERE id=inv.id;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  PERFORM private.identity_audit(_uid,'invitation_revoked',inv.facet_kind,inv.facet_id,NULL,jsonb_build_object('invitation_id',inv.id));
END $f$;

CREATE FUNCTION private.identity_invites_expire() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE n int; prior text:=current_setting('app.entity_sync',true); BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  UPDATE public.entity_invitations SET state='expired' WHERE state='pending' AND expires_at<=now();
  GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  RETURN n; END $f$;

-- ===== Role change / revocation (lower roles only, never owner, never self) =====
CREATE FUNCTION private.identity_member_role_change(_uid uuid,_member_id uuid,_facet_kind text,_facet_id uuid,_new_template text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE ent uuid; r public.entity_member_role_bindings%ROWTYPE; target uuid; bid uuid; prior text:=current_setting('app.entity_sync',true); BEGIN
  ent:=private.identity_lock_entity(_facet_kind,_facet_id);
  PERFORM private.identity_require(_uid,'team.change_lower_roles',_facet_kind,_facet_id);
  SELECT b.* INTO r FROM public.entity_member_role_bindings b JOIN public.entity_members m ON m.id=b.member_id
    WHERE b.member_id=_member_id AND b.entity_id=ent AND b.facet_kind=_facet_kind AND b.facet_id=_facet_id AND b.state='active' AND m.state='active' FOR UPDATE OF b;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  SELECT user_id INTO target FROM public.entity_members WHERE id=_member_id;
  IF target=_uid OR r.role_template='owner' OR _new_template IN ('owner','event_coordinator','door_staff') OR _new_template=r.role_template
     OR NOT private.identity_can_assign(_uid,_facet_kind,_facet_id,r.role_template)
     OR NOT private.identity_can_assign(_uid,_facet_kind,_facet_id,_new_template) THEN
    RAISE EXCEPTION 'Not permitted: delegation_ceiling' USING ERRCODE='42501'; END IF;
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  UPDATE public.entity_member_grants SET state='revoked',revoked_at=now() WHERE binding_id=r.id AND state='active';
  UPDATE public.entity_member_role_bindings SET state='revoked',revoked_at=now(),revoked_reason='role_changed' WHERE id=r.id;
  INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind,granted_by)
    VALUES(_member_id,ent,_facet_kind,_facet_id,_new_template,'governed_assignment',_uid) RETURNING id INTO bid;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  PERFORM private.identity_audit(_uid,'role_changed',_facet_kind,_facet_id,target,jsonb_build_object('from',r.role_template,'to',_new_template,'binding_id',bid));
  RETURN bid; END $f$;

CREATE FUNCTION private.identity_member_revoke(_uid uuid,_member_id uuid,_facet_kind text,_facet_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE ent uuid; r public.entity_member_role_bindings%ROWTYPE; target uuid; prior text:=current_setting('app.entity_sync',true); BEGIN
  ent:=private.identity_lock_entity(_facet_kind,_facet_id);
  PERFORM private.identity_require(_uid,'team.revoke',_facet_kind,_facet_id);
  SELECT b.* INTO r FROM public.entity_member_role_bindings b WHERE b.member_id=_member_id AND b.entity_id=ent AND b.facet_kind=_facet_kind AND b.facet_id=_facet_id AND b.state='active' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  SELECT user_id INTO target FROM public.entity_members WHERE id=_member_id;
  IF target=_uid OR r.role_template='owner' OR NOT private.identity_can_assign(_uid,_facet_kind,_facet_id,r.role_template) THEN
    RAISE EXCEPTION 'Not permitted: delegation_ceiling' USING ERRCODE='42501'; END IF;
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  UPDATE public.entity_member_grants SET state='revoked',revoked_at=now() WHERE binding_id=r.id AND state='active';
  UPDATE public.entity_member_role_bindings SET state='revoked',revoked_at=now(),revoked_reason='revoked_by_member' WHERE id=r.id;
  PERFORM private.entity_member_settle(_member_id,'revoked_by_member');
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  PERFORM private.identity_audit(_uid,'role_revoked',_facet_kind,_facet_id,target,jsonb_build_object('role_template',r.role_template,'binding_id',r.id));
END $f$;

CREATE FUNCTION private.identity_assignment_revoke(_uid uuid,_event_id uuid,_user_member uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE org uuid; n int; prior text:=current_setting('app.entity_sync',true); BEGIN
  SELECT organizer_id INTO org FROM public.events WHERE id=_event_id;
  PERFORM private.identity_lock_entity('organizer',org);
  PERFORM private.identity_require(_uid,'team.revoke','organizer',org);
  IF _user_member=_uid OR NOT private.identity_holds(_uid,'events.edit','organizer',org) THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  UPDATE public.event_assignments SET revoked_at=now() WHERE event_id=_event_id AND user_id=_user_member AND revoked_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  PERFORM private.identity_audit(_uid,'assignment_revoked','organizer',org,_user_member,jsonb_build_object('event_id',_event_id,'rows',n));
  RETURN n; END $f$;

-- Safe roster: team managers of this facet only; no emails/user ids; masked pending recipients.
CREATE FUNCTION private.identity_roster(_uid uuid,_facet_kind text,_facet_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE ent uuid:=private.identity_facet_entity(_facet_kind,_facet_id); BEGIN
  IF private.identity_flag('professional_workspaces') IS DISTINCT FROM TRUE OR ent IS NULL OR NOT private.identity_entity_eligible(ent)
     OR private.identity_user_active(_uid) IS DISTINCT FROM TRUE
     OR NOT (private.identity_holds(_uid,'team.invite',_facet_kind,_facet_id) OR private.identity_holds(_uid,'team.revoke',_facet_kind,_facet_id)) THEN
    RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object(
    'members',coalesce((SELECT jsonb_agg(jsonb_build_object('member_id',m.id,'display_name',coalesce(p.display_name,'Member'),'role_template',r.role_template,'since',r.created_at,'is_you',m.user_id=_uid) ORDER BY r.created_at)
       FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id LEFT JOIN public.profiles p ON p.user_id=m.user_id
       WHERE r.facet_kind=_facet_kind AND r.facet_id=_facet_id AND r.state='active' AND m.state='active'),'[]'::jsonb),
    'pending_invitations',coalesce((SELECT jsonb_agg(jsonb_build_object('invitation_id',i.id,'role_template',i.role_template,'event_id',i.event_id,
         'recipient',left(i.recipient_email,1)||'***@'||split_part(i.recipient_email,'@',2),'expires_at',i.expires_at) ORDER BY i.created_at)
       FROM public.entity_invitations i WHERE i.facet_kind=_facet_kind AND i.facet_id=_facet_id AND i.state='pending' AND i.expires_at>now()),'[]'::jsonb));
END $f$;

-- ===== Bootstrap, My access, public actor projection, manifest =====
CREATE FUNCTION private.identity_caps_for(_user uuid,_kind text,_facet uuid) RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT coalesce(array_agg(DISTINCT c.capability ORDER BY c.capability),'{}') FROM private.identity_capabilities c
  WHERE _kind=ANY(c.scope_kinds) AND private.identity_holds(_user,c.capability,_kind,_facet) $f$;

CREATE FUNCTION private.identity_bootstrap(_uid uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE enabled boolean:=private.identity_flag('professional_workspaces'); pa uuid; BEGIN
  pa:=private.actor_ensure_profile(_uid);
  RETURN jsonb_build_object(
   'user',jsonb_build_object('display_name',(SELECT coalesce(display_name,'Member') FROM public.profiles WHERE user_id=_uid),'has_profile',pa IS NOT NULL),
   'professional_enabled',enabled,
   'workspaces',jsonb_build_array(jsonb_build_object('kind','personal'))||CASE WHEN enabled THEN coalesce((
      SELECT jsonb_agg(jsonb_build_object('kind',r.facet_kind,'facet_id',r.facet_id,'entity_id',r.entity_id,'display_name',e.display_name,
               'role_template',r.role_template,'capability_hints',to_jsonb(private.identity_caps_for(_uid,r.facet_kind,r.facet_id))) ORDER BY e.display_name,r.facet_kind)
      FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id JOIN public.entities e ON e.id=r.entity_id
      WHERE m.user_id=_uid AND m.state='active' AND r.state='active' AND e.lifecycle='active' AND e.migration_state='migrated'
        AND private.identity_facet_entity(r.facet_kind,r.facet_id)=r.entity_id),'[]'::jsonb) ELSE '[]'::jsonb END,
   'actors',CASE WHEN pa IS NULL THEN '[]'::jsonb ELSE jsonb_build_array(jsonb_build_object('actor_id',pa,'kind','profile')) END
      ||CASE WHEN enabled THEN coalesce((SELECT jsonb_agg(jsonb_build_object('actor_id',a.id,'kind','entity','display_name',e.display_name) ORDER BY e.display_name)
      FROM public.actors a JOIN public.entities e ON e.id=a.entity_id
      WHERE e.lifecycle='active' AND e.migration_state='migrated' AND (
        EXISTS (SELECT 1 FROM public.businesses b WHERE b.entity_id=e.id AND private.identity_holds(_uid,'identity.act_as_entity','business',b.id))
        OR EXISTS (SELECT 1 FROM public.event_organizers o WHERE o.entity_id=e.id AND private.identity_holds(_uid,'identity.act_as_entity','organizer',o.id)))),'[]'::jsonb) ELSE '[]'::jsonb END,
   'assignments',CASE WHEN enabled THEN coalesce((SELECT jsonb_agg(jsonb_build_object('event_id',x.event_id,'title',x.title,'capabilities',x.caps,'valid_from',x.vf,'expires_at',x.ve) ORDER BY x.vf)
      FROM (SELECT a.event_id,ev.title,array_agg(a.capability ORDER BY a.capability) caps,min(a.valid_from) vf,max(a.expires_at) ve
            FROM public.event_assignments a JOIN public.events ev ON ev.id=a.event_id
            WHERE a.user_id=_uid AND a.revoked_at IS NULL AND a.expires_at>now()
              AND private.identity_entity_eligible(private.identity_facet_entity('organizer',ev.organizer_id))
            GROUP BY a.event_id,ev.title) x),'[]'::jsonb) ELSE '[]'::jsonb END);
END $f$;

CREATE FUNCTION private.identity_my_access(_uid uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT jsonb_build_object('professional_enabled',private.identity_flag('professional_workspaces'),
   'roles',coalesce((SELECT jsonb_agg(jsonb_build_object('facet_kind',r.facet_kind,'facet_id',r.facet_id,'entity',e.display_name,'role_template',r.role_template,
        'source',r.source_kind,'since',r.created_at,'capabilities',to_jsonb(private.identity_caps_for(_uid,r.facet_kind,r.facet_id)),
        'effective',private.identity_flag('professional_workspaces') AND e.lifecycle='active' AND e.migration_state='migrated',
        'status',CASE WHEN NOT private.identity_flag('professional_workspaces') THEN 'launch_disabled' WHEN e.lifecycle<>'active' OR e.migration_state<>'migrated' THEN 'scope_ineligible' ELSE 'active' END))
      FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id JOIN public.entities e ON e.id=r.entity_id
      WHERE m.user_id=_uid AND m.state='active' AND r.state='active'),'[]'::jsonb),
   'exceptions',coalesce((SELECT jsonb_agg(jsonb_build_object('capability',g.capability,'facet_kind',g.facet_kind,'facet_id',g.facet_id,'valid_until',g.valid_until,
        'status',CASE WHEN g.valid_until IS NOT NULL AND g.valid_until<=now() THEN 'expired' WHEN NOT private.identity_flag('professional_workspaces') THEN 'launch_disabled' ELSE 'active' END))
      FROM public.entity_member_grants g JOIN public.entity_members m ON m.id=g.member_id
      WHERE m.user_id=_uid AND m.state='active' AND g.state='active' AND g.source_kind='exception'),'[]'::jsonb),
   'assignments',coalesce((SELECT jsonb_agg(jsonb_build_object('event_id',a.event_id,'capability',a.capability,'valid_from',a.valid_from,'expires_at',a.expires_at,
        'status',CASE WHEN a.expires_at<=now() THEN 'expired' WHEN a.valid_from>now() THEN 'not_started' WHEN NOT private.identity_flag('professional_workspaces') THEN 'launch_disabled' ELSE 'active' END))
      FROM public.event_assignments a WHERE a.user_id=_uid AND a.revoked_at IS NULL),'[]'::jsonb)) $f$;

CREATE FUNCTION public.actor_public_v1(_actor_ids uuid[]) RETURNS TABLE(actor_id uuid,kind text,display_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT a.id,a.kind,CASE a.kind WHEN 'profile' THEN coalesce(p.display_name,'Member') ELSE e.display_name END
  FROM public.actors a LEFT JOIN public.profiles p ON p.user_id=a.profile_user_id LEFT JOIN public.entities e ON e.id=a.entity_id
  WHERE a.id=ANY(_actor_ids[1:100]) AND (a.kind='profile' OR (e.lifecycle='active' AND e.migration_state='migrated')) $f$;

CREATE FUNCTION public.identity_capability_manifest_v1() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT jsonb_build_object('version',1,
   'capabilities',(SELECT jsonb_agg(jsonb_build_object('capability',capability,'family',family,'scope_kinds',to_jsonb(scope_kinds),'requires_assurance',requires_assurance,'requires_entitlement',requires_entitlement,'description',description) ORDER BY capability) FROM private.identity_capabilities),
   'templates',(SELECT jsonb_object_agg(k,v) FROM (SELECT role_template||':'||scope_kind k,jsonb_agg(capability ORDER BY capability) v FROM private.identity_role_template_caps GROUP BY 1) s),
   'delegation',(SELECT jsonb_object_agg(k,v) FROM (SELECT assigner_template||':'||scope_kind k,jsonb_agg(assignable_template ORDER BY assignable_template) v FROM private.identity_delegation GROUP BY 1) s)) $f$;

-- ===== Public current-caller entry points (gate first; no caller-supplied user ids) =====
CREATE FUNCTION public.identity_decision_v1(_capability text,_scope_kind text,_scope_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE uid uuid:=private.identity_gate(); r text:=private.identity_decide(uid,_capability,_scope_kind,_scope_id); BEGIN
  RETURN jsonb_build_object('allowed',r='allow','reason',r); END $f$;
CREATE FUNCTION public.identity_bootstrap_v1() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN RETURN private.identity_bootstrap(private.identity_gate()); END $f$;
CREATE FUNCTION public.identity_my_access_v1() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN RETURN private.identity_my_access(private.identity_gate()); END $f$;
CREATE FUNCTION public.identity_invite_create_v1(_facet_kind text,_facet_id uuid,_role_template text,_recipient_email text,_event_id uuid DEFAULT NULL,_assignment_starts_at timestamptz DEFAULT NULL,_assignment_ends_at timestamptz DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN RETURN private.identity_invite_create(private.identity_gate(),_facet_kind,_facet_id,_role_template,_recipient_email,_event_id,_assignment_starts_at,_assignment_ends_at); END $f$;
CREATE FUNCTION public.identity_invite_accept_v1(_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN RETURN private.identity_invite_accept(private.identity_gate(),_token); END $f$;
CREATE FUNCTION public.identity_invite_revoke_v1(_invitation_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN PERFORM private.identity_invite_revoke(private.identity_gate(),_invitation_id); END $f$;
CREATE FUNCTION public.identity_member_role_change_v1(_member_id uuid,_facet_kind text,_facet_id uuid,_new_template text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN RETURN private.identity_member_role_change(private.identity_gate(),_member_id,_facet_kind,_facet_id,_new_template); END $f$;
CREATE FUNCTION public.identity_member_revoke_v1(_member_id uuid,_facet_kind text,_facet_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN PERFORM private.identity_member_revoke(private.identity_gate(),_member_id,_facet_kind,_facet_id); END $f$;
CREATE FUNCTION public.identity_assignment_revoke_v1(_event_id uuid,_assignee_member_id uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE target uuid; BEGIN
  SELECT m.user_id INTO target FROM public.entity_members m WHERE m.id=_assignee_member_id;
  IF target IS NULL THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  RETURN private.identity_assignment_revoke(private.identity_gate(),_event_id,target); END $f$;
CREATE FUNCTION public.identity_roster_v1(_facet_kind text,_facet_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN RETURN private.identity_roster(private.identity_gate(),_facet_kind,_facet_id); END $f$;
CREATE FUNCTION public.identity_invites_expire_v1() RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path='' AS $f$ SELECT private.identity_invites_expire() $f$;

-- ===== Execution grants =====
DO $g$ DECLARE f regprocedure; BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
           WHERE n.nspname='private' AND (p.proname LIKE 'identity\_%' OR p.proname IN ('actor_ensure_profile','actor_immutable','entity_actor_on_insert')) LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated',f);
  END LOOP;
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
           WHERE n.nspname='public' AND p.proname IN ('identity_decision_v1','identity_bootstrap_v1','identity_my_access_v1','identity_invite_create_v1','identity_invite_accept_v1',
             'identity_invite_revoke_v1','identity_member_role_change_v1','identity_member_revoke_v1','identity_assignment_revoke_v1','identity_roster_v1','identity_capability_manifest_v1','identity_invites_expire_v1','actor_public_v1') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated',f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f);
  END LOOP;
END $g$;
GRANT EXECUTE ON FUNCTION public.identity_decision_v1(text,text,uuid), public.identity_bootstrap_v1(), public.identity_my_access_v1(),
  public.identity_invite_create_v1(text,uuid,text,text,uuid,timestamptz,timestamptz), public.identity_invite_accept_v1(text), public.identity_invite_revoke_v1(uuid),
  public.identity_member_role_change_v1(uuid,text,uuid,text), public.identity_member_revoke_v1(uuid,text,uuid), public.identity_assignment_revoke_v1(uuid,uuid),
  public.identity_roster_v1(text,uuid), public.identity_capability_manifest_v1() TO authenticated;
GRANT EXECUTE ON FUNCTION public.actor_public_v1(uuid[]) TO anon, authenticated;
