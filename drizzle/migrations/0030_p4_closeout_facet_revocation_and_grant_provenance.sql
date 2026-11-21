-- Prompt 4 closeout (staging): facet-scoped deletion revocation, organizer owner-cleared quarantine,
-- exception-aware membership settlement, grant provenance/immutability, event unlink revocation,
-- and a row lock closing the organizer-link vs business-transfer race. Additive; replaces 0027 helpers.

CREATE FUNCTION private.entity_member_settle(_member uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.entity_member_role_bindings WHERE member_id=_member AND state='active')
     AND NOT EXISTS (SELECT 1 FROM public.entity_member_grants WHERE member_id=_member AND state='active') THEN
    PERFORM private.entity_revoke_member(_member,_reason);
  END IF;
END $f$;

CREATE FUNCTION private.entity_revoke_facet_all(_entity uuid,_kind text,_facet uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); m record; BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  PERFORM 1 FROM public.entity_members WHERE entity_id=_entity ORDER BY id FOR UPDATE;
  UPDATE public.entity_member_grants SET state='revoked',revoked_at=now() WHERE facet_kind=_kind AND facet_id=_facet AND state='active';
  UPDATE public.entity_member_role_bindings SET state='revoked',revoked_at=now(),revoked_reason=_reason WHERE facet_kind=_kind AND facet_id=_facet AND state='active';
  IF _kind='organizer' THEN
    UPDATE public.event_assignments a SET revoked_at=now() FROM public.events e WHERE a.event_id=e.id AND e.organizer_id=_facet AND a.revoked_at IS NULL;
  END IF;
  FOR m IN SELECT id FROM public.entity_members WHERE entity_id=_entity AND state<>'revoked' LOOP
    PERFORM private.entity_member_settle(m.id,_reason);
  END LOOP;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
END $f$;

CREATE OR REPLACE FUNCTION private.entity_revoke_facet_owner(_entity uuid,_kind text,_facet uuid,_user uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); mid uuid; BEGIN
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  SELECT id INTO mid FROM public.entity_members WHERE entity_id=_entity AND user_id=_user FOR UPDATE;
  IF mid IS NOT NULL THEN
    UPDATE public.entity_member_grants g SET state='revoked',revoked_at=now() FROM public.entity_member_role_bindings r
      WHERE g.binding_id=r.id AND r.member_id=mid AND r.facet_kind=_kind AND r.facet_id=_facet AND r.role_template='owner' AND r.state='active' AND g.state='active';
    UPDATE public.entity_member_role_bindings SET state='revoked',revoked_at=now(),revoked_reason=_reason
      WHERE member_id=mid AND facet_kind=_kind AND facet_id=_facet AND role_template='owner' AND state='active';
    PERFORM private.entity_member_settle(mid,_reason);
  END IF;
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
END $f$;

CREATE FUNCTION private.facet_entity_before_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
  IF OLD.entity_id IS NOT NULL THEN
    PERFORM private.entity_revoke_facet_all(OLD.entity_id, CASE TG_TABLE_NAME WHEN 'businesses' THEN 'business' ELSE 'organizer' END, OLD.id, 'facet_deleted');
  END IF;
  RETURN OLD;
END $f$;
CREATE TRIGGER zz_entity_facet_delete BEFORE DELETE ON public.businesses FOR EACH ROW EXECUTE FUNCTION private.facet_entity_before_delete();
CREATE TRIGGER zz_entity_facet_delete BEFORE DELETE ON public.event_organizers FOR EACH ROW EXECUTE FUNCTION private.facet_entity_before_delete();

CREATE FUNCTION private.events_assignment_unlink() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE prior text:=current_setting('app.entity_sync',true); BEGIN
  IF OLD.organizer_id IS NOT NULL AND NEW.organizer_id IS DISTINCT FROM OLD.organizer_id THEN
    PERFORM pg_catalog.set_config('app.entity_sync','on',true);
    UPDATE public.event_assignments SET revoked_at=now() WHERE event_id=NEW.id AND revoked_at IS NULL;
    PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  END IF;
  RETURN NULL;
END $f$;
CREATE TRIGGER zz_entity_event_unlink AFTER UPDATE OF organizer_id ON public.events FOR EACH ROW EXECUTE FUNCTION private.events_assignment_unlink();

CREATE OR REPLACE FUNCTION private.entity_grant_check() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE ment uuid; mstate text; BEGIN
  IF TG_OP='INSERT' THEN
    SELECT entity_id,state INTO ment,mstate FROM public.entity_members WHERE id=NEW.member_id;
    IF ment IS NULL OR mstate<>'active' THEN RAISE EXCEPTION 'Grant member is not active' USING ERRCODE='42501'; END IF;
    IF NEW.facet_kind='business' AND NOT EXISTS (SELECT 1 FROM public.businesses b WHERE b.id=NEW.facet_id AND b.entity_id=ment)
       OR NEW.facet_kind='organizer' AND NOT EXISTS (SELECT 1 FROM public.event_organizers o WHERE o.id=NEW.facet_id AND o.entity_id=ment) THEN
      RAISE EXCEPTION 'Grant facet is not a facet of the member entity' USING ERRCODE='23514'; END IF;
    IF NEW.binding_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.entity_member_role_bindings r WHERE r.id=NEW.binding_id AND r.member_id=NEW.member_id AND r.entity_id=ment AND r.facet_kind=NEW.facet_kind AND r.facet_id=NEW.facet_id AND r.state='active') THEN
      RAISE EXCEPTION 'Grant source does not match member/facet' USING ERRCODE='23514'; END IF;
    IF NEW.state<>'active' THEN RAISE EXCEPTION 'Grants are created active' USING ERRCODE='23514'; END IF;
    RETURN NEW;
  END IF;
  IF (NEW.id,NEW.member_id,NEW.binding_id,NEW.capability,NEW.facet_kind,NEW.facet_id,NEW.source_kind,NEW.valid_until,NEW.created_at)
     IS DISTINCT FROM (OLD.id,OLD.member_id,OLD.binding_id,OLD.capability,OLD.facet_kind,OLD.facet_id,OLD.source_kind,OLD.valid_until,OLD.created_at) THEN
    RAISE EXCEPTION 'Grants are immutable except revocation' USING ERRCODE='42501'; END IF;
  IF OLD.state='revoked' AND (NEW.state<>'revoked' OR NEW.revoked_at IS DISTINCT FROM OLD.revoked_at) THEN
    RAISE EXCEPTION 'Revoked grants cannot be reactivated or edited' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END $f$;

CREATE FUNCTION private.entity_member_check() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
  IF (NEW.id,NEW.entity_id,NEW.user_id,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.entity_id,OLD.user_id,OLD.created_at) THEN
    RAISE EXCEPTION 'Membership identity is immutable' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END $f$;
CREATE TRIGGER b0_entity_member_check BEFORE UPDATE ON public.entity_members FOR EACH ROW EXECUTE FUNCTION private.entity_member_check();

CREATE OR REPLACE FUNCTION private.organizers_entity_before() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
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
  IF NEW.business_id IS NOT NULL THEN
    SELECT b.owner_id,b.entity_id INTO bowner,beid FROM public.businesses b WHERE b.id=NEW.business_id FOR SHARE;
  END IF;
  IF NEW.entity_id IS NULL AND NEW.user_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id=NEW.user_id) THEN
    IF NEW.business_id IS NULL THEN
      PERFORM pg_catalog.set_config('app.entity_sync','on',true);
      INSERT INTO public.entities(slug,display_name) VALUES('o-'||NEW.id::text,NEW.name) RETURNING id INTO eid;
      PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
      NEW.entity_id:=eid;
    ELSIF beid IS NOT NULL AND bowner=NEW.user_id THEN NEW.entity_id:=beid;
    END IF;
  END IF;
  RETURN NEW;
END $f$;

CREATE OR REPLACE FUNCTION private.organizers_entity_after() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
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
  ELSE
    PERFORM pg_catalog.set_config('app.entity_sync','on',true);
    UPDATE public.entities SET migration_state='quarantined',updated_at=now() WHERE id=NEW.entity_id;
    PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
    PERFORM private.entity_record_exception('organizer',NEW.id,'owner_cleared','{}'::jsonb);
  END IF;
  PERFORM pg_catalog.set_config('app.entity_sync','on',true);
  INSERT INTO public.entity_mapping_journal(entity_id,facet_kind,facet_id,action,previous_user_id,new_user_id,actor_id) VALUES(NEW.entity_id,'organizer',NEW.id,'owner_synced',OLD.user_id,NEW.user_id,auth.uid());
  PERFORM pg_catalog.set_config('app.entity_sync',coalesce(prior,''),true);
  RETURN NULL;
END $f$;

REVOKE ALL ON FUNCTION private.entity_member_settle(uuid,text), private.entity_revoke_facet_all(uuid,text,uuid,text),
  private.facet_entity_before_delete(), private.events_assignment_unlink(), private.entity_member_check() FROM PUBLIC, anon, authenticated;