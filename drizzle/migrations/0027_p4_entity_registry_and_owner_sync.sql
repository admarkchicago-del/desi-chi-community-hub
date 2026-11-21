-- Prompt 4 / V3 M1+M2: shared entity registry, facet-scoped role bindings, sourced grants,
-- canonical-owner backfill with quarantine, and fail-closed owner synchronization. Staging only.
-- Navigation hint only; no native module authorization reads these tables yet (Prompts 5-7).
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

CREATE TABLE public.entities(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[bo]-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  display_name text NOT NULL,
  lifecycle text NOT NULL DEFAULT 'active' CHECK (lifecycle IN ('active','suspended','retired')),
  migration_state text NOT NULL DEFAULT 'migrated' CHECK (migration_state IN ('migrated','quarantined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now());

ALTER TABLE public.businesses ADD COLUMN entity_id uuid UNIQUE REFERENCES public.entities(id) ON DELETE RESTRICT;
ALTER TABLE public.event_organizers ADD COLUMN entity_id uuid UNIQUE REFERENCES public.entities(id) ON DELETE RESTRICT;

CREATE TABLE public.entity_members(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id uuid NOT NULL REFERENCES public.entities(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','suspended','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz, revoked_reason text,
  UNIQUE (entity_id,user_id),
  UNIQUE (id,entity_id));
CREATE INDEX entity_members_user_idx ON public.entity_members(user_id,entity_id,state);

CREATE TABLE public.entity_member_role_bindings(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL,
  entity_id uuid NOT NULL,
  facet_kind text NOT NULL CHECK (facet_kind IN ('business','organizer')),
  facet_id uuid NOT NULL,
  role_template text NOT NULL CHECK (role_template IN ('owner','admin','content_editor','analyst','ad_manager','billing_manager','event_coordinator')),
  source_kind text NOT NULL CHECK (source_kind IN ('canonical_owner','governed_assignment')),
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz, revoked_reason text,
  FOREIGN KEY (member_id,entity_id) REFERENCES public.entity_members(id,entity_id) ON DELETE CASCADE,
  CHECK ((role_template='owner') = (source_kind='canonical_owner')));
CREATE UNIQUE INDEX entity_bindings_one_active_per_facet ON public.entity_member_role_bindings(member_id,facet_kind) WHERE state='active';
CREATE UNIQUE INDEX entity_bindings_one_active_owner ON public.entity_member_role_bindings(facet_kind,facet_id) WHERE state='active' AND role_template='owner';

CREATE TABLE public.entity_member_grants(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.entity_members(id) ON DELETE CASCADE,
  binding_id uuid REFERENCES public.entity_member_role_bindings(id) ON DELETE CASCADE,
  capability text NOT NULL CHECK (capability ~ '^[a-z_]+(\.[a-z_]+)*$'),
  facet_kind text NOT NULL CHECK (facet_kind IN ('business','organizer')),
  facet_id uuid NOT NULL,
  source_kind text NOT NULL CHECK (source_kind IN ('role_binding','exception')),
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','revoked')),
  valid_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz,
  CHECK ((source_kind='role_binding') = (binding_id IS NOT NULL)));
CREATE UNIQUE INDEX entity_grants_source_uniq ON public.entity_member_grants(member_id,capability,facet_kind,facet_id,source_kind,coalesce(binding_id,'00000000-0000-0000-0000-000000000000'::uuid)) WHERE state='active';
CREATE INDEX entity_grants_member_cap_idx ON public.entity_member_grants(member_id,capability,facet_kind);

-- Shape only; unused until Prompt 7.
CREATE TABLE public.event_assignments(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  capability text NOT NULL,
  valid_from timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
  revoked_at timestamptz, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > valid_from));
CREATE INDEX event_assignments_user_idx ON public.event_assignments(user_id,event_id,capability);
CREATE INDEX event_assignments_event_idx ON public.event_assignments(event_id,user_id);

CREATE TABLE public.entity_mapping_journal(
  id bigserial PRIMARY KEY,
  entity_id uuid, facet_kind text NOT NULL, facet_id uuid NOT NULL,
  action text NOT NULL, previous_user_id uuid, new_user_id uuid, actor_id uuid,
  transaction_id bigint NOT NULL DEFAULT txid_current(), created_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE public.entity_mapping_exceptions(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facet_kind text NOT NULL CHECK (facet_kind IN ('business','organizer')),
  facet_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('null_owner','owner_profile_missing','linked_owner_mismatch','linked_business_unmapped','owner_cleared')),
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz);
CREATE UNIQUE INDEX entity_exceptions_open_uniq ON public.entity_mapping_exceptions(facet_kind,facet_id) WHERE resolved_at IS NULL;

-- Grants: browser read-own only; no browser writes of any kind.
REVOKE ALL ON public.entities, public.entity_members, public.entity_member_role_bindings, public.entity_member_grants,
  public.event_assignments, public.entity_mapping_journal, public.entity_mapping_exceptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.entities, public.entity_members, public.entity_member_role_bindings, public.entity_member_grants TO authenticated;
GRANT ALL ON public.entities, public.entity_members, public.entity_member_role_bindings, public.entity_member_grants,
  public.event_assignments, public.entity_mapping_journal, public.entity_mapping_exceptions TO service_role;
GRANT USAGE ON SEQUENCE public.entity_mapping_journal_id_seq TO service_role;

ALTER TABLE public.entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_member_role_bindings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_member_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_mapping_journal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_mapping_exceptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read own memberships" ON public.entity_members FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND state='active');
CREATE POLICY "Members read own entities" ON public.entities FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.entity_members m WHERE m.entity_id=entities.id AND m.user_id=(SELECT auth.uid()) AND m.state='active'));
CREATE POLICY "Members read own bindings" ON public.entity_member_role_bindings FOR SELECT TO authenticated
  USING (state='active' AND EXISTS (SELECT 1 FROM public.entity_members m WHERE m.id=member_id AND m.user_id=(SELECT auth.uid()) AND m.state='active'));
CREATE POLICY "Members read own grants" ON public.entity_member_grants FOR SELECT TO authenticated
  USING (state='active' AND EXISTS (SELECT 1 FROM public.entity_members m WHERE m.id=member_id AND m.user_id=(SELECT auth.uid()) AND m.state='active'));

-- Write guard: registry rows change only inside private sync functions (app.entity_sync=on).
-- Cascaded deletes from profile removal (trigger depth > 1) are allowed.
CREATE FUNCTION private.entity_registry_write_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
  IF coalesce(current_setting('app.entity_sync',true),'') <> 'on' AND NOT (TG_OP='DELETE' AND pg_catalog.pg_trigger_depth() > 1) THEN
    RAISE EXCEPTION 'Entity registry changes require a governed workflow' USING ERRCODE='42501';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $f$;
DO $g$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['entities','entity_members','entity_member_role_bindings','entity_member_grants','event_assignments','entity_mapping_journal','entity_mapping_exceptions'] LOOP
    EXECUTE format('CREATE TRIGGER a0_entity_registry_guard BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.entity_registry_write_guard()',t);
    EXECUTE format('CREATE TRIGGER a0_entity_registry_truncate_guard BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION private.entity_registry_write_guard()',t);
  END LOOP; END $g$;

-- Binding facet integrity: facet must be the actual facet of the member's entity.
CREATE FUNCTION private.entity_binding_facet_check() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
  IF TG_OP='INSERT' AND NEW.facet_kind='business' AND NOT EXISTS (SELECT 1 FROM public.businesses b WHERE b.id=NEW.facet_id AND b.entity_id=NEW.entity_id) THEN
    RAISE EXCEPTION 'Binding facet is not a facet of this entity' USING ERRCODE='23514'; END IF;
  IF TG_OP='INSERT' AND NEW.facet_kind='organizer' AND NOT EXISTS (SELECT 1 FROM public.event_organizers o WHERE o.id=NEW.facet_id AND o.entity_id=NEW.entity_id) THEN
    RAISE EXCEPTION 'Binding facet is not a facet of this entity' USING ERRCODE='23514'; END IF;
  IF TG_OP='UPDATE' AND (NEW.member_id,NEW.entity_id,NEW.facet_kind,NEW.facet_id,NEW.role_template,NEW.source_kind) IS DISTINCT FROM (OLD.member_id,OLD.entity_id,OLD.facet_kind,OLD.facet_id,OLD.role_template,OLD.source_kind) THEN
    RAISE EXCEPTION 'Bindings are immutable except revocation' USING ERRCODE='42501'; END IF;
  IF TG_OP='UPDATE' AND OLD.state='revoked' AND NEW.state='active' THEN RAISE EXCEPTION 'Revoked bindings cannot be reactivated' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END $f$;
CREATE TRIGGER b0_entity_binding_facet_check BEFORE INSERT OR UPDATE ON public.entity_member_role_bindings FOR EACH ROW EXECUTE FUNCTION private.entity_binding_facet_check();

CREATE FUNCTION private.entity_grant_check() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
  IF TG_OP='INSERT' AND NEW.binding_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.entity_member_role_bindings r WHERE r.id=NEW.binding_id AND r.member_id=NEW.member_id AND r.facet_kind=NEW.facet_kind AND r.facet_id=NEW.facet_id) THEN
    RAISE EXCEPTION 'Grant source does not match member/facet' USING ERRCODE='23514'; END IF;
  IF TG_OP='UPDATE' AND OLD.state='revoked' AND NEW.state='active' THEN RAISE EXCEPTION 'Revoked grants cannot be reactivated' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END $f$;
CREATE TRIGGER b0_entity_grant_check BEFORE INSERT OR UPDATE ON public.entity_member_grants FOR EACH ROW EXECUTE FUNCTION private.entity_grant_check();

CREATE FUNCTION private.entity_record_exception(_kind text,_facet uuid,_reason text,_detail jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  UPDATE public.entity_mapping_exceptions SET detail=_detail||jsonb_build_object('reason_updated',_reason) WHERE facet_kind=_kind AND facet_id=_facet AND resolved_at IS NULL;
  IF NOT FOUND THEN INSERT INTO public.entity_mapping_exceptions(facet_kind,facet_id,reason,detail) VALUES(_kind,_facet,_reason,_detail); END IF;
  INSERT INTO public.entity_mapping_journal(facet_kind,facet_id,action,actor_id) VALUES(_kind,_facet,'quarantined:'||_reason,auth.uid());
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
END $f$;

CREATE FUNCTION private.entity_ensure_owner(_entity uuid,_kind text,_facet uuid,_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); mid uuid; bid uuid; BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=_user) THEN
    UPDATE public.entities SET migration_state='quarantined', updated_at=now() WHERE id=_entity;
    PERFORM private.entity_record_exception(_kind,_facet,'owner_profile_missing',jsonb_build_object('entity_id',_entity));
  ELSE
    INSERT INTO public.entity_members(entity_id,user_id) VALUES(_entity,_user)
      ON CONFLICT (entity_id,user_id) DO UPDATE SET state='active', revoked_at=NULL, revoked_reason=NULL
      RETURNING id INTO mid;
    UPDATE public.entity_member_role_bindings SET state='revoked',revoked_at=now(),revoked_reason='superseded_by_owner' WHERE member_id=mid AND facet_kind=_kind AND state='active' AND role_template<>'owner';
    UPDATE public.entity_member_grants g SET state='revoked',revoked_at=now() FROM public.entity_member_role_bindings r WHERE g.binding_id=r.id AND r.member_id=mid AND r.facet_kind=_kind AND r.revoked_reason='superseded_by_owner' AND g.state='active';
    SELECT id INTO bid FROM public.entity_member_role_bindings WHERE member_id=mid AND facet_kind=_kind AND state='active' AND role_template='owner';
    IF bid IS NULL THEN
      INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind) VALUES(mid,_entity,_kind,_facet,'owner','canonical_owner') RETURNING id INTO bid;
      INSERT INTO public.entity_member_grants(member_id,binding_id,capability,facet_kind,facet_id,source_kind) VALUES(mid,bid,'facet.owner',_kind,_facet,'role_binding');
    END IF;
    UPDATE public.entity_mapping_exceptions SET resolved_at=now() WHERE facet_kind=_kind AND facet_id=_facet AND resolved_at IS NULL;
    UPDATE public.entities SET migration_state='migrated', updated_at=now() WHERE id=_entity AND migration_state='quarantined'
      AND NOT EXISTS (SELECT 1 FROM public.entity_mapping_exceptions x WHERE x.resolved_at IS NULL AND ((x.facet_kind='business' AND x.facet_id IN (SELECT b.id FROM public.businesses b WHERE b.entity_id=_entity)) OR (x.facet_kind='organizer' AND x.facet_id IN (SELECT o.id FROM public.event_organizers o WHERE o.entity_id=_entity))));
  END IF;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
END $f$;

CREATE FUNCTION private.entity_revoke_member(_member uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); m public.entity_members%ROWTYPE; BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  SELECT * INTO m FROM public.entity_members WHERE id=_member FOR UPDATE;
  IF FOUND THEN
    UPDATE public.entity_member_grants SET state='revoked',revoked_at=now() WHERE member_id=_member AND state='active';
    UPDATE public.entity_member_role_bindings SET state='revoked',revoked_at=now(),revoked_reason=_reason WHERE member_id=_member AND state='active';
    UPDATE public.entity_members SET state='revoked',revoked_at=now(),revoked_reason=_reason WHERE id=_member AND state<>'revoked';
    UPDATE public.event_assignments a SET revoked_at=now() FROM public.events e JOIN public.event_organizers o ON o.id=e.organizer_id
      WHERE a.event_id=e.id AND o.entity_id=m.entity_id AND a.user_id=m.user_id AND a.revoked_at IS NULL;
  END IF;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
END $f$;

CREATE FUNCTION private.entity_revoke_facet_owner(_entity uuid,_kind text,_facet uuid,_user uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); mid uuid; BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  SELECT id INTO mid FROM public.entity_members WHERE entity_id=_entity AND user_id=_user FOR UPDATE;
  IF mid IS NOT NULL THEN
    UPDATE public.entity_member_grants g SET state='revoked',revoked_at=now() FROM public.entity_member_role_bindings r
      WHERE g.binding_id=r.id AND r.member_id=mid AND r.facet_kind=_kind AND r.facet_id=_facet AND r.role_template='owner' AND r.state='active' AND g.state='active';
    UPDATE public.entity_member_role_bindings SET state='revoked',revoked_at=now(),revoked_reason=_reason
      WHERE member_id=mid AND facet_kind=_kind AND facet_id=_facet AND role_template='owner' AND state='active';
    IF NOT EXISTS (SELECT 1 FROM public.entity_member_role_bindings WHERE member_id=mid AND state='active') THEN
      PERFORM private.entity_revoke_member(mid,_reason);
    END IF;
  END IF;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
END $f$;

CREATE FUNCTION private.businesses_entity_before() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); eid uuid; BEGIN
  IF TG_OP='UPDATE' AND NEW.entity_id IS DISTINCT FROM OLD.entity_id AND coalesce(prior,'')<>'on' THEN
    RAISE EXCEPTION 'entity_id is server-managed' USING ERRCODE='42501'; END IF;
  IF TG_OP='INSERT' THEN
    IF NEW.entity_id IS NOT NULL AND coalesce(prior,'')<>'on' THEN RAISE EXCEPTION 'entity_id is server-managed' USING ERRCODE='42501'; END IF;
    IF NEW.entity_id IS NULL AND NEW.owner_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=NEW.owner_id) THEN
      PERFORM pg_catalog.set_config('app.entity_sync','on',true);
      INSERT INTO public.entities(slug,display_name) VALUES('b-'||NEW.id::text,NEW.name) RETURNING id INTO eid;
      NEW.entity_id:=eid;
      PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
    END IF;
  END IF;
  RETURN NEW;
END $f$;

CREATE FUNCTION private.businesses_entity_after() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); BEGIN
  IF TG_OP='INSERT' THEN
    IF NEW.entity_id IS NOT NULL THEN PERFORM private.entity_ensure_owner(NEW.entity_id,'business',NEW.id,NEW.owner_id);
    ELSE PERFORM private.entity_record_exception('business',NEW.id,CASE WHEN NEW.owner_id IS NULL THEN 'null_owner' ELSE 'owner_profile_missing' END,'{}'::jsonb); END IF;
    RETURN NULL;
  END IF;
  IF TG_OP='DELETE' THEN
    IF OLD.entity_id IS NOT NULL AND OLD.owner_id IS NOT NULL THEN PERFORM private.entity_revoke_facet_owner(OLD.entity_id,'business',OLD.id,OLD.owner_id,'facet_deleted'); END IF;
    RETURN NULL;
  END IF;
  IF NEW.owner_id IS NOT DISTINCT FROM OLD.owner_id THEN RETURN NULL; END IF;
  IF NEW.entity_id IS NULL THEN
    PERFORM private.entity_record_exception('business',NEW.id,CASE WHEN NEW.owner_id IS NULL THEN 'null_owner' ELSE 'owner_profile_missing' END,jsonb_build_object('owner_changed',true));
    RETURN NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM public.event_organizers o WHERE o.entity_id=NEW.entity_id) AND coalesce(current_setting('app.entity_transfer_facets',true),'')<>'business,organizer' THEN
    RAISE EXCEPTION 'Linked organizer facet requires an explicit multi-facet transfer' USING ERRCODE='42501';
  END IF;
  IF OLD.owner_id IS NOT NULL THEN PERFORM private.entity_revoke_facet_owner(NEW.entity_id,'business',NEW.id,OLD.owner_id,'ownership_transferred'); END IF;
  IF NEW.owner_id IS NOT NULL THEN PERFORM private.entity_ensure_owner(NEW.entity_id,'business',NEW.id,NEW.owner_id);
  ELSE
    PERFORM pg_catalog.set_config('app.entity_sync','on',true);
    UPDATE public.entities SET migration_state='quarantined',updated_at=now() WHERE id=NEW.entity_id;
    PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
    PERFORM private.entity_record_exception('business',NEW.id,'owner_cleared','{}'::jsonb);
  END IF;
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  INSERT INTO public.entity_mapping_journal(entity_id,facet_kind,facet_id,action,previous_user_id,new_user_id,actor_id) VALUES(NEW.entity_id,'business',NEW.id,'owner_synced',OLD.owner_id,NEW.owner_id,auth.uid());
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  RETURN NULL;
END $f$;

CREATE FUNCTION private.organizers_entity_before() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); eid uuid; bowner uuid; beid uuid; BEGIN
  IF TG_OP='UPDATE' THEN
    IF NEW.entity_id IS DISTINCT FROM OLD.entity_id AND coalesce(prior,'')<>'on' THEN RAISE EXCEPTION 'entity_id is server-managed' USING ERRCODE='42501'; END IF;
    IF OLD.entity_id IS NOT NULL AND NEW.business_id IS DISTINCT FROM OLD.business_id THEN
      RAISE EXCEPTION 'Relinking a mapped organizer requires an audited entity merge/split' USING ERRCODE='42501'; END IF;
    IF OLD.entity_id IS NOT NULL AND NEW.user_id IS DISTINCT FROM OLD.user_id AND EXISTS (SELECT 1 FROM public.businesses b WHERE b.entity_id=OLD.entity_id)
       AND coalesce(current_setting('app.entity_transfer_facets',true),'')<>'business,organizer' THEN
      RAISE EXCEPTION 'Shared entity organizer requires an explicit multi-facet transfer' USING ERRCODE='42501'; END IF;
    RETURN NEW;
  END IF;
  IF NEW.entity_id IS NOT NULL AND coalesce(prior,'')<>'on' THEN RAISE EXCEPTION 'entity_id is server-managed' USING ERRCODE='42501'; END IF;
  IF NEW.entity_id IS NULL AND NEW.user_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=NEW.user_id) THEN
    IF NEW.business_id IS NULL THEN
      PERFORM pg_catalog.set_config('app.entity_sync','on',true);
      INSERT INTO public.entities(slug,display_name) VALUES('o-'||NEW.id::text,NEW.name) RETURNING id INTO eid;
      PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
      NEW.entity_id:=eid;
    ELSE
      SELECT b.owner_id,b.entity_id INTO bowner,beid FROM public.businesses b WHERE b.id=NEW.business_id;
      IF beid IS NOT NULL AND bowner=NEW.user_id THEN NEW.entity_id:=beid; END IF;
    END IF;
  END IF;
  RETURN NEW;
END $f$;

CREATE FUNCTION private.organizers_entity_after() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); bowner uuid; beid uuid; BEGIN
  IF TG_OP='INSERT' THEN
    IF NEW.entity_id IS NOT NULL THEN PERFORM private.entity_ensure_owner(NEW.entity_id,'organizer',NEW.id,NEW.user_id);
    ELSE
      SELECT b.owner_id,b.entity_id INTO bowner,beid FROM public.businesses b WHERE b.id=NEW.business_id;
      PERFORM private.entity_record_exception('organizer',NEW.id,
        CASE WHEN NEW.user_id IS NULL THEN 'null_owner'
             WHEN NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=NEW.user_id) THEN 'owner_profile_missing'
             WHEN NEW.business_id IS NOT NULL AND beid IS NULL THEN 'linked_business_unmapped'
             ELSE 'linked_owner_mismatch' END,
        jsonb_build_object('business_id',NEW.business_id));
    END IF;
    RETURN NULL;
  END IF;
  IF TG_OP='DELETE' THEN
    IF OLD.entity_id IS NOT NULL AND OLD.user_id IS NOT NULL THEN PERFORM private.entity_revoke_facet_owner(OLD.entity_id,'organizer',OLD.id,OLD.user_id,'facet_deleted'); END IF;
    RETURN NULL;
  END IF;
  IF NEW.entity_id IS NULL OR NEW.user_id IS NOT DISTINCT FROM OLD.user_id THEN RETURN NULL; END IF;
  IF OLD.user_id IS NOT NULL THEN PERFORM private.entity_revoke_facet_owner(NEW.entity_id,'organizer',NEW.id,OLD.user_id,'ownership_transferred'); END IF;
  IF NEW.user_id IS NOT NULL THEN PERFORM private.entity_ensure_owner(NEW.entity_id,'organizer',NEW.id,NEW.user_id);
  ELSE PERFORM private.entity_record_exception('organizer',NEW.id,'owner_cleared','{}'::jsonb); END IF;
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  INSERT INTO public.entity_mapping_journal(entity_id,facet_kind,facet_id,action,previous_user_id,new_user_id,actor_id) VALUES(NEW.entity_id,'organizer',NEW.id,'owner_synced',OLD.user_id,NEW.user_id,auth.uid());
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  RETURN NULL;
END $f$;

CREATE TRIGGER zz_entity_sync_before BEFORE INSERT OR UPDATE ON public.businesses FOR EACH ROW EXECUTE FUNCTION private.businesses_entity_before();
CREATE TRIGGER zz_entity_sync_after AFTER INSERT OR UPDATE OF owner_id OR DELETE ON public.businesses FOR EACH ROW EXECUTE FUNCTION private.businesses_entity_after();
CREATE TRIGGER zz_entity_sync_before BEFORE INSERT OR UPDATE ON public.event_organizers FOR EACH ROW EXECUTE FUNCTION private.organizers_entity_before();
CREATE TRIGGER zz_entity_sync_after AFTER INSERT OR UPDATE OF user_id OR DELETE ON public.event_organizers FOR EACH ROW EXECUTE FUNCTION private.organizers_entity_after();

CREATE FUNCTION private.entity_backfill_v1() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); pb text:=current_setting('app.bypass_business_guard',true); r record; eid uuid; mapped int:=0; quarantined int:=0; BEGIN
  LOCK TABLE public.businesses, public.event_organizers IN SHARE ROW EXCLUSIVE MODE;
  PERFORM pg_catalog.set_config('app.entity_sync','on',true); PERFORM pg_catalog.set_config('app.bypass_business_guard','on',true);
  FOR r IN SELECT b.* FROM public.businesses b WHERE b.entity_id IS NULL ORDER BY b.id LOOP
    IF r.owner_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=r.owner_id) THEN
      INSERT INTO public.entities(slug,display_name) VALUES('b-'||r.id::text,r.name) RETURNING id INTO eid;
      UPDATE public.businesses SET entity_id=eid WHERE id=r.id;
      PERFORM private.entity_ensure_owner(eid,'business',r.id,r.owner_id); mapped:=mapped+1;
    ELSE PERFORM private.entity_record_exception('business',r.id,CASE WHEN r.owner_id IS NULL THEN 'null_owner' ELSE 'owner_profile_missing' END,'{"source":"backfill"}'); quarantined:=quarantined+1; END IF;
  END LOOP;
  FOR r IN SELECT o.*, b.owner_id AS b_owner, b.entity_id AS b_entity FROM public.event_organizers o LEFT JOIN public.businesses b ON b.id=o.business_id WHERE o.entity_id IS NULL ORDER BY o.id LOOP
    IF r.user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=r.user_id) THEN
      PERFORM private.entity_record_exception('organizer',r.id,CASE WHEN r.user_id IS NULL THEN 'null_owner' ELSE 'owner_profile_missing' END,'{"source":"backfill"}'); quarantined:=quarantined+1;
    ELSIF r.business_id IS NULL THEN
      INSERT INTO public.entities(slug,display_name) VALUES('o-'||r.id::text,r.name) RETURNING id INTO eid;
      UPDATE public.event_organizers SET entity_id=eid WHERE id=r.id;
      PERFORM private.entity_ensure_owner(eid,'organizer',r.id,r.user_id); mapped:=mapped+1;
    ELSIF r.b_entity IS NOT NULL AND r.b_owner=r.user_id THEN
      UPDATE public.event_organizers SET entity_id=r.b_entity WHERE id=r.id;
      PERFORM private.entity_ensure_owner(r.b_entity,'organizer',r.id,r.user_id); mapped:=mapped+1;
    ELSE
      PERFORM private.entity_record_exception('organizer',r.id,CASE WHEN r.b_entity IS NULL THEN 'linked_business_unmapped' ELSE 'linked_owner_mismatch' END,jsonb_build_object('source','backfill','business_id',r.business_id)); quarantined:=quarantined+1;
    END IF;
  END LOOP;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true); PERFORM pg_catalog.set_config('app.bypass_business_guard',coalesce(pb,''),true);
  RETURN jsonb_build_object('mapped',mapped,'quarantined',quarantined);
END $f$;
SELECT private.entity_backfill_v1();

CREATE FUNCTION public.account_pro_hint_v1() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT EXISTS (SELECT 1 FROM public.entity_members m JOIN public.entity_member_role_bindings r ON r.member_id=m.id AND r.state='active'
                 WHERE m.user_id=auth.uid() AND m.state='active') $f$;

-- private.* is unreachable to browser roles because schema USAGE is revoked above.
REVOKE ALL ON FUNCTION public.account_pro_hint_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.account_pro_hint_v1() TO authenticated;