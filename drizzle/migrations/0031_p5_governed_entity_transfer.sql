-- Prompt 5 (staging): governed staff transfer of a shared business+organizer entity.
-- Additive. Adds ownership versioning, binding provenance, invitation shape (used by Prompt 5 team
-- lifecycle) and an identity audit trail. Exact-action Prompt 3 assurance is consumed first.

ALTER TABLE public.entities ADD COLUMN ownership_version bigint NOT NULL DEFAULT 0;
ALTER TABLE public.entity_member_role_bindings ADD COLUMN granted_by uuid;
ALTER TABLE public.event_assignments ADD COLUMN invitation_id uuid;

CREATE OR REPLACE FUNCTION private.entity_binding_facet_check() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
  IF TG_OP='INSERT' AND NEW.facet_kind='business' AND NOT EXISTS (SELECT 1 FROM public.businesses b WHERE b.id=NEW.facet_id AND b.entity_id=NEW.entity_id) THEN
    RAISE EXCEPTION 'Binding facet is not a facet of this entity' USING ERRCODE='23514'; END IF;
  IF TG_OP='INSERT' AND NEW.facet_kind='organizer' AND NOT EXISTS (SELECT 1 FROM public.event_organizers o WHERE o.id=NEW.facet_id AND o.entity_id=NEW.entity_id) THEN
    RAISE EXCEPTION 'Binding facet is not a facet of this entity' USING ERRCODE='23514'; END IF;
  IF TG_OP='INSERT' AND NEW.state<>'active' THEN RAISE EXCEPTION 'Bindings are created active' USING ERRCODE='23514'; END IF;
  IF TG_OP='UPDATE' AND (NEW.id,NEW.member_id,NEW.entity_id,NEW.facet_kind,NEW.facet_id,NEW.role_template,NEW.source_kind,NEW.granted_by,NEW.created_at)
     IS DISTINCT FROM (OLD.id,OLD.member_id,OLD.entity_id,OLD.facet_kind,OLD.facet_id,OLD.role_template,OLD.source_kind,OLD.granted_by,OLD.created_at) THEN
    RAISE EXCEPTION 'Bindings are immutable except revocation' USING ERRCODE='42501'; END IF;
  IF TG_OP='UPDATE' AND OLD.state='revoked' AND (NEW.state<>'revoked' OR NEW.revoked_at IS DISTINCT FROM OLD.revoked_at) THEN
    RAISE EXCEPTION 'Revoked bindings cannot be reactivated or edited' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END $f$;

CREATE TABLE public.entity_invitations(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id uuid NOT NULL REFERENCES public.entities(id) ON DELETE RESTRICT,
  facet_kind text NOT NULL CHECK (facet_kind IN ('business','organizer')),
  facet_id uuid NOT NULL,
  role_template text NOT NULL CHECK (role_template IN ('admin','content_editor','analyst','ad_manager','billing_manager','event_coordinator','door_staff')),
  event_id uuid REFERENCES public.events(id) ON DELETE CASCADE,
  assignment_starts_at timestamptz, assignment_ends_at timestamptz,
  recipient_email text NOT NULL CHECK (recipient_email = lower(btrim(recipient_email)) AND length(recipient_email) BETWEEN 3 AND 320),
  token_hash bytea NOT NULL UNIQUE CHECK (length(token_hash)=32),
  issuer_user_id uuid NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','accepted','revoked','expired')),
  expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days',
  accepted_by uuid, accepted_at timestamptz, revoked_at timestamptz, revoked_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((role_template IN ('event_coordinator','door_staff')) = (event_id IS NOT NULL)),
  CHECK (event_id IS NULL OR (facet_kind='organizer' AND assignment_starts_at IS NOT NULL AND assignment_ends_at > assignment_starts_at)),
  CHECK ((state='accepted') = (accepted_by IS NOT NULL AND accepted_at IS NOT NULL)));
CREATE UNIQUE INDEX entity_invitations_one_pending ON public.entity_invitations(facet_kind,facet_id,recipient_email,coalesce(event_id,'00000000-0000-0000-0000-000000000000'::uuid)) WHERE state='pending';
CREATE INDEX entity_invitations_entity_idx ON public.entity_invitations(entity_id,state);

CREATE TABLE public.identity_audit_log(
  id bigserial PRIMARY KEY,
  actor_id uuid, action text NOT NULL, entity_id uuid, facet_kind text, facet_id uuid,
  target_user_id uuid, detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  transaction_id bigint NOT NULL DEFAULT txid_current(), created_at timestamptz NOT NULL DEFAULT now());

REVOKE ALL ON public.entity_invitations, public.identity_audit_log FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.entity_invitations, public.identity_audit_log TO service_role;
GRANT USAGE ON SEQUENCE public.identity_audit_log_id_seq TO service_role;
ALTER TABLE public.entity_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.identity_audit_log ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER a0_entity_registry_guard BEFORE INSERT OR UPDATE OR DELETE ON public.entity_invitations FOR EACH ROW EXECUTE FUNCTION private.entity_registry_write_guard();
CREATE TRIGGER a0_entity_registry_truncate_guard BEFORE TRUNCATE ON public.entity_invitations FOR EACH STATEMENT EXECUTE FUNCTION private.entity_registry_write_guard();
CREATE TRIGGER a0_entity_registry_guard BEFORE INSERT OR UPDATE OR DELETE ON public.identity_audit_log FOR EACH ROW EXECUTE FUNCTION private.entity_registry_write_guard();
CREATE TRIGGER a0_entity_registry_truncate_guard BEFORE TRUNCATE ON public.identity_audit_log FOR EACH STATEMENT EXECUTE FUNCTION private.entity_registry_write_guard();

-- Every canonical owner change (native or governed) bumps the entity ownership version.
CREATE FUNCTION private.entity_journal_version_bump() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  UPDATE public.entities SET ownership_version=ownership_version+1, updated_at=now() WHERE id=NEW.entity_id;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  RETURN NULL;
END $f$;
CREATE TRIGGER zz_entity_version_bump AFTER INSERT ON public.entity_mapping_journal FOR EACH ROW
  WHEN (NEW.action='owner_synced' AND NEW.entity_id IS NOT NULL) EXECUTE FUNCTION private.entity_journal_version_bump();

-- Core (no assurance): exact scope, consistent lock order entity -> business -> organizer, recheck under locks.
CREATE FUNCTION private.entity_transfer_core(_actor uuid,_entity_id uuid,_business_id uuid,_organizer_id uuid,_expected_owner_id uuid,_expected_version bigint,_new_owner_id uuid,_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE en public.entities%ROWTYPE; b public.businesses%ROWTYPE; o public.event_organizers%ROWTYPE;
  pb text:=current_setting('app.bypass_business_guard',true); pf text:=current_setting('app.entity_transfer_facets',true);
  ps text:=current_setting('app.entity_sync',true); n_inv int; n_asg int; v bigint;
BEGIN
  IF _entity_id IS NULL OR _business_id IS NULL OR _organizer_id IS NULL OR _expected_owner_id IS NULL OR _expected_version IS NULL OR _new_owner_id IS NULL THEN
    RAISE EXCEPTION 'Exact entity, both facets, expected owner/version and new owner are required' USING ERRCODE='22023'; END IF;
  IF length(btrim(coalesce(_reason,'')))<5 OR length(_reason)>500 THEN RAISE EXCEPTION 'A transfer reason is required' USING ERRCODE='22023'; END IF;
  IF _new_owner_id=_expected_owner_id THEN RAISE EXCEPTION 'New owner already owns this entity' USING ERRCODE='22023'; END IF;
  IF _actor IS NOT NULL AND _new_owner_id=_actor THEN RAISE EXCEPTION 'Staff cannot transfer ownership to themselves' USING ERRCODE='42501'; END IF;
  SELECT * INTO en FROM public.entities WHERE id=_entity_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Stale or unknown transfer scope' USING ERRCODE='P0409'; END IF;
  SELECT * INTO b FROM public.businesses WHERE id=_business_id FOR UPDATE;
  SELECT * INTO o FROM public.event_organizers WHERE id=_organizer_id FOR UPDATE;
  IF b.id IS NULL OR o.id IS NULL OR b.entity_id IS DISTINCT FROM _entity_id OR o.entity_id IS DISTINCT FROM _entity_id OR o.business_id IS DISTINCT FROM _business_id THEN
    RAISE EXCEPTION 'Stale or unknown transfer scope' USING ERRCODE='P0409'; END IF;
  IF en.lifecycle<>'active' OR en.migration_state<>'migrated' OR EXISTS (SELECT 1 FROM public.entity_mapping_exceptions x WHERE x.resolved_at IS NULL
       AND ((x.facet_kind='business' AND x.facet_id=_business_id) OR (x.facet_kind='organizer' AND x.facet_id=_organizer_id))) THEN
    RAISE EXCEPTION 'Entity is not eligible for transfer (inactive or quarantined)' USING ERRCODE='P0409'; END IF;
  IF en.ownership_version<>_expected_version OR b.owner_id IS DISTINCT FROM _expected_owner_id OR o.user_id IS DISTINCT FROM _expected_owner_id THEN
    RAISE EXCEPTION 'Stale ownership: expected owner or version no longer current' USING ERRCODE='P0409'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=_new_owner_id)
     OR NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=_new_owner_id AND (u.banned_until IS NULL OR u.banned_until<=now())) THEN
    RAISE EXCEPTION 'New owner must be an active member profile' USING ERRCODE='22023'; END IF;

  PERFORM pg_catalog.set_config('app.bypass_business_guard','on',true);
  PERFORM pg_catalog.set_config('app.entity_transfer_facets','business,organizer',true);
  UPDATE public.businesses SET owner_id=_new_owner_id WHERE id=_business_id;
  UPDATE public.event_organizers SET user_id=_new_owner_id WHERE id=_organizer_id;
  PERFORM pg_catalog.set_config('app.entity_transfer_facets',coalesce(pf,''),true);
  PERFORM pg_catalog.set_config('app.bypass_business_guard',coalesce(pb,''),true);

  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  -- Provenance: pending invitations issued by the former owner end; others are rechecked on acceptance.
  UPDATE public.entity_invitations SET state='revoked',revoked_at=now(),revoked_reason='ownership_transferred'
    WHERE entity_id=_entity_id AND state='pending' AND issuer_user_id=_expected_owner_id;
  GET DIAGNOSTICS n_inv = ROW_COUNT;
  UPDATE public.event_assignments a SET revoked_at=now() FROM public.events e
    WHERE a.event_id=e.id AND e.organizer_id=_organizer_id AND a.revoked_at IS NULL AND a.created_by=_expected_owner_id;
  GET DIAGNOSTICS n_asg = ROW_COUNT;
  SELECT ownership_version INTO v FROM public.entities WHERE id=_entity_id;
  INSERT INTO public.identity_audit_log(actor_id,action,entity_id,target_user_id,detail)
    VALUES(_actor,'entity_ownership_transferred',_entity_id,_new_owner_id,jsonb_build_object('business_id',_business_id,'organizer_id',_organizer_id,
      'previous_owner_id',_expected_owner_id,'new_owner_id',_new_owner_id,'reason',_reason,'revoked_invitations',n_inv,'revoked_assignments',n_asg,'ownership_version',v));
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(ps,''),true);
  INSERT INTO public.business_ownership_events(business_id,action,previous_owner_id,new_owner_id,reason,actor_id)
    VALUES(_business_id,'transferred',_expected_owner_id,_new_owner_id,_reason,_actor);
  INSERT INTO public.admin_audit_log(actor_id,action,module,record_table,record_id,diff)
    VALUES(_actor,'entity_ownership_transferred','identity','entities',_entity_id::text,jsonb_build_object('business_id',_business_id,'organizer_id',_organizer_id,
      'previous_owner',_expected_owner_id,'new_owner',_new_owner_id,'reason',_reason));
  RETURN jsonb_build_object('entity_id',_entity_id,'previous_owner_id',_expected_owner_id,'new_owner_id',_new_owner_id,'ownership_version',v,
    'revoked_invitations',n_inv,'revoked_assignments',n_asg);
END $f$;

-- Public staff entry: Prompt 3 single-use exact-action approval (fresh AAL2/TOTP, same session) first,
-- then verified active human, then authority over BOTH facets (directory ownership + events staff).
CREATE FUNCTION public.entity_transfer_v1(_entity_id uuid,_business_id uuid,_organizer_id uuid,_expected_owner_id uuid,_expected_version bigint,_new_owner_id uuid,_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE uid uuid:=auth.uid(); BEGIN
  PERFORM public.account_security_consume_v1('entity_transfer_v1',jsonb_build_object('_entity_id',_entity_id,'_business_id',_business_id,'_organizer_id',_organizer_id,
    '_expected_owner_id',_expected_owner_id,'_expected_version',_expected_version,'_new_owner_id',_new_owner_id,'_reason',_reason));
  IF uid IS NULL OR public.account_security_session_valid_v1() IS DISTINCT FROM TRUE OR public.account_security_actor_active_v1() IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Active verified session required' USING ERRCODE='42501'; END IF;
  IF public.has_claim_permission(uid,'revoke_business_ownership') IS DISTINCT FROM TRUE OR public.is_events_staff(uid) IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Not authorized for both facets' USING ERRCODE='42501'; END IF;
  RETURN private.entity_transfer_core(uid,_entity_id,_business_id,_organizer_id,_expected_owner_id,_expected_version,_new_owner_id,_reason);
END $f$;

-- Register the exact action with the Prompt 3 write guard (tables it may write under governance).
DO $r$ DECLARE d text; BEGIN
  d:=pg_get_functiondef('public.account_security_action_tables_v1(text)'::regprocedure);
  IF position('entity_transfer_v1' IN d)=0 THEN
    IF position('SELECT CASE _action' IN d)=0 THEN RAISE EXCEPTION 'Unexpected action table shape'; END IF;
    d:=replace(d,'SELECT CASE _action',E'SELECT CASE _action\n WHEN ''entity_transfer_v1'' THEN ARRAY[''admin_audit_log'',''business_ownership_events'',''businesses'',''event_organizers'']::text[]');
    EXECUTE d;
  END IF;
END $r$;

REVOKE ALL ON FUNCTION private.entity_journal_version_bump(), private.entity_transfer_core(uuid,uuid,uuid,uuid,uuid,bigint,uuid,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.entity_transfer_v1(uuid,uuid,uuid,uuid,bigint,uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.entity_transfer_v1(uuid,uuid,uuid,uuid,bigint,uuid,text) TO authenticated, service_role;
