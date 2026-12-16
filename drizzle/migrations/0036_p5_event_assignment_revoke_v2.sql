-- revoke an event-only assignee's assignments for one event by opaque assignment id.
-- Reuses private.identity_assignment_revoke (gate, organizer scope, team.revoke, events.edit, assurance, audit). v1 unchanged.
CREATE FUNCTION public.identity_event_assignment_revoke_v2(_event_id uuid, _assignment_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE uid uuid; org uuid; target uuid; BEGIN
  uid := private.identity_gate();
  IF _event_id IS NULL OR _assignment_id IS NULL THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  SELECT e.organizer_id INTO org FROM public.events e WHERE e.id=_event_id;
  IF org IS NULL THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  -- Authorize on the event's organizer before revealing whether the assignment exists.
  PERFORM private.identity_require(uid,'team.revoke','organizer',org);
  IF NOT private.identity_holds(uid,'events.edit','organizer',org) THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  SELECT a.user_id INTO target FROM public.event_assignments a
   WHERE a.id=_assignment_id AND a.event_id=_event_id AND a.revoked_at IS NULL;
  IF target IS NULL THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  RETURN private.identity_assignment_revoke(uid,_event_id,target);
END $f$;
REVOKE ALL ON FUNCTION public.identity_event_assignment_revoke_v2(uuid,uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.identity_event_assignment_revoke_v2(uuid,uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';