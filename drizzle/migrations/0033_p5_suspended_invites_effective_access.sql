CREATE OR REPLACE FUNCTION private.identity_invite_accept(_uid uuid,_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE h bytea; ent uuid; inv public.entity_invitations%ROWTYPE; mid uuid; bid uuid; prior text:=current_setting('app.entity_sync',true); n int; BEGIN
  IF _token IS NULL OR _token !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501'; END IF;
  h:=pg_catalog.sha256(convert_to(_token,'UTF8'));
  SELECT entity_id INTO ent FROM public.entity_invitations WHERE token_hash=h;
  IF ent IS NULL THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM public.entities WHERE id=ent FOR UPDATE;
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
  -- Hold the entity and member locks through acceptance. A suspended membership
  -- requires a separate reinstatement decision, including for event-only invites.
  PERFORM 1 FROM public.entity_members
    WHERE entity_id=ent AND user_id=_uid FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.entity_members
             WHERE entity_id=ent AND user_id=_uid AND state='suspended') THEN
    RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501';
  END IF;
  IF inv.event_id IS NULL THEN
    IF private.identity_facet_template(_uid,inv.facet_kind,inv.facet_id) IS NOT NULL THEN
      RAISE EXCEPTION 'Already holds a role on this facet; use a governed role change' USING ERRCODE='42501'; END IF;
    INSERT INTO public.entity_members(entity_id,user_id) VALUES(inv.entity_id,_uid)
      ON CONFLICT (entity_id,user_id) DO UPDATE SET state='active',revoked_at=NULL,revoked_reason=NULL
      WHERE public.entity_members.state <> 'suspended' RETURNING id INTO mid;
    IF mid IS NULL THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501'; END IF;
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

CREATE OR REPLACE FUNCTION private.identity_decide(_user uuid,_cap text,_kind text,_scope uuid) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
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
  IF EXISTS (SELECT 1 FROM public.entity_members
             WHERE entity_id=ent AND user_id=_user AND state='suspended') THEN
    RETURN 'membership_suspended';
  END IF;
  IF NOT ok THEN RETURN 'no_grant'; END IF;
  IF c.requires_entitlement THEN RETURN 'entitlement_unverified'; END IF;
  IF c.requires_assurance THEN
    IF _user IS DISTINCT FROM auth.uid() THEN RETURN 'assurance_unavailable'; END IF;
    IF public.account_security_fresh_v1() IS DISTINCT FROM TRUE THEN RETURN 'assurance_required'; END IF;
  END IF;
  RETURN 'allow';
END $f$;

CREATE OR REPLACE FUNCTION private.identity_my_access(_uid uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
WITH own_roles AS (
  SELECT r.*, m.state AS membership_state, e.display_name
  FROM public.entity_member_role_bindings r
  JOIN public.entity_members m ON m.id=r.member_id
  JOIN public.entities e ON e.id=r.entity_id
  WHERE m.user_id=_uid AND m.state IN ('active','suspended') AND r.state='active'
), role_rows AS (
  SELECT jsonb_build_object(
    'facet_kind',r.facet_kind,'facet_id',r.facet_id,'entity',r.display_name,
    'role_template',r.role_template,'source',r.source_kind,'since',r.created_at,
    'recorded_state',r.state,'membership_state',r.membership_state,
    'capabilities',private.identity_caps_for(_uid,r.facet_kind,r.facet_id),
    'capability_decisions',results.decisions,'effective',results.any_allowed,
    'status',CASE WHEN results.all_allowed THEN 'active' WHEN results.any_allowed THEN 'partial'
                  ELSE coalesce(results.single_reason,'unavailable') END) AS item
  FROM own_roles r
  CROSS JOIN LATERAL (
    SELECT coalesce(jsonb_object_agg(capability,reason),'{}') AS decisions,
           coalesce(bool_or(reason='allow'),false) AS any_allowed,
           coalesce(bool_and(reason='allow'),false) AS all_allowed,
           CASE WHEN min(reason)=max(reason) THEN min(reason) END AS single_reason
    FROM (SELECT t.capability,private.identity_decide(_uid,t.capability,r.facet_kind,r.facet_id) AS reason
          FROM private.identity_role_template_caps t
          WHERE t.role_template=r.role_template AND t.scope_kind=r.facet_kind) d
  ) results
), grant_rows AS (
  SELECT g.*,m.state AS membership_state,
         private.identity_decide(_uid,g.capability,g.facet_kind,g.facet_id) AS reason
  FROM public.entity_member_grants g JOIN public.entity_members m ON m.id=g.member_id
  WHERE m.user_id=_uid AND m.state IN ('active','suspended') AND g.state='active' AND g.source_kind='exception'
), assignment_rows AS (
  SELECT a.*,private.identity_decide(_uid,a.capability,'event',a.event_id) AS reason
  FROM public.event_assignments a WHERE a.user_id=_uid AND a.revoked_at IS NULL
)
SELECT jsonb_build_object('professional_enabled',private.identity_flag('professional_workspaces'),
 'roles',coalesce((SELECT jsonb_agg(item) FROM role_rows),'[]'),
 'exceptions',coalesce((SELECT jsonb_agg(jsonb_build_object(
    'capability',capability,'facet_kind',facet_kind,'facet_id',facet_id,'valid_until',valid_until,
    'recorded_state',state,'membership_state',membership_state,
    'grant_expired',coalesce(valid_until<=now(),false),'decision_reason',reason,'effective',reason='allow',
    'status',CASE WHEN reason='allow' THEN 'active' ELSE reason END)) FROM grant_rows),'[]'),
 'assignments',coalesce((SELECT jsonb_agg(jsonb_build_object(
    'event_id',event_id,'capability',capability,'valid_from',valid_from,'expires_at',expires_at,
    'recorded_state',CASE WHEN expires_at<=now() THEN 'expired' WHEN valid_from>now() THEN 'not_started' ELSE 'active' END,
    'decision_reason',reason,'effective',reason='allow',
    'status',CASE WHEN reason='allow' THEN 'active' ELSE reason END)) FROM assignment_rows),'[]'))
$f$;