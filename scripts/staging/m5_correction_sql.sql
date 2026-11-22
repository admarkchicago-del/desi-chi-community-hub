-- HOSTED staging DB fixture, rollback-only; not genuine signed-in/provider evidence.
-- No Auth writes. Only the exact authorized disposable recipient's verified email is read
-- inside the transaction for canonical acceptance matching; never returned, logged, or persisted.
-- The other existing profile is used by ID only as synthetic facet issuer/owner.
-- Launch flag changes and every facet/invitation/grant/assignment/audit roll back in the marker.
DO $probe$
DECLARE a uuid; b uuid:='4d9375f8-35de-45cd-acc0-137868397de4'; recipient text;
 biz uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); biz2 uuid:=gen_random_uuid(); ev uuid:=gen_random_uuid(); ent uuid; ent2 uuid;
 mb uuid; ma uuid; independent uuid; owner_issued uuid; grant_id uuid; inv_f uuid; inv_e uuid;
 tf text:=repeat('c',64); te text:=repeat('d',64); v bigint; j jsonb; snapshot jsonb; after_denial jsonb;
 checks jsonb:='{}'; failed jsonb; passed int; denied boolean;
BEGIN
 IF EXISTS(SELECT 1 FROM public.entities) OR EXISTS(SELECT 1 FROM public.businesses)
    OR private.identity_flag('professional_workspaces') IS DISTINCT FROM FALSE
    OR (SELECT count(*) FROM public.profiles)<>2 THEN RAISE EXCEPTION 'Unexpected baseline'; END IF;
 SELECT user_id INTO a FROM public.profiles WHERE user_id<>b LIMIT 1;
 SELECT lower(email) INTO recipient FROM auth.users WHERE id=b AND email_confirmed_at IS NOT NULL;
 IF a IS NULL OR recipient IS NULL THEN RAISE EXCEPTION 'Disposable verified recipient unavailable'; END IF;
 INSERT INTO public.businesses(id,name,slug,category,owner_id) VALUES
 (biz,'P5 correction','p5-correction','restaurants',a),(biz2,'P5 unrelated','p5-unrelated','restaurants',b);
 INSERT INTO public.event_organizers(id,user_id,business_id,name,slug) VALUES(org,a,biz,'P5 correction','p5-correction-org');
 INSERT INTO public.events(id,title,slug,starts_at,organizer_id) VALUES(ev,'P5 correction','p5-correction-event',now()+interval '30 days',org);
 SELECT entity_id INTO ent FROM public.businesses WHERE id=biz;
 SELECT entity_id INTO ent2 FROM public.businesses WHERE id=biz2;
 PERFORM set_config('app.entity_sync','on',true);
 INSERT INTO public.entity_members(entity_id,user_id,state) VALUES(ent,b,'suspended') RETURNING id INTO mb;
 INSERT INTO public.entity_invitations(entity_id,facet_kind,facet_id,role_template,recipient_email,token_hash,issuer_user_id)
 VALUES(ent,'business',biz,'analyst',recipient,sha256(convert_to(tf,'UTF8')),a) RETURNING id INTO inv_f;
 INSERT INTO public.entity_invitations(entity_id,facet_kind,facet_id,role_template,recipient_email,token_hash,issuer_user_id,event_id,assignment_starts_at,assignment_ends_at)
 VALUES(ent,'organizer',org,'door_staff',recipient,sha256(convert_to(te,'UTF8')),a,ev,now()-interval '1 minute',now()+interval '1 hour') RETURNING id INTO inv_e;
 UPDATE private.identity_launch_flags SET enabled=true WHERE flag='professional_workspaces';
 PERFORM set_config('app.entity_sync','',true);
 SELECT jsonb_build_object('members',(SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id) FROM public.entity_members m),
  'bindings',(SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM public.entity_member_role_bindings r),
  'grants',(SELECT jsonb_agg(to_jsonb(g) ORDER BY g.id) FROM public.entity_member_grants g),
  'assignments',(SELECT jsonb_agg(to_jsonb(x) ORDER BY x.id) FROM public.event_assignments x),
  'audit',(SELECT count(*) FROM public.identity_audit_log)) INTO snapshot;
 denied:=false; BEGIN PERFORM private.identity_invite_accept(b,tf); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 checks:=checks||jsonb_build_object('C01 suspended facet invite denied 42501',denied);
 checks:=checks||jsonb_build_object('C02 facet token remains pending and unused',EXISTS(SELECT 1 FROM public.entity_invitations WHERE id=inv_f AND state='pending' AND accepted_by IS NULL AND accepted_at IS NULL AND token_hash=sha256(convert_to(tf,'UTF8'))));
 denied:=false; BEGIN PERFORM private.identity_invite_accept(b,te); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 checks:=checks||jsonb_build_object('C03 suspended event invite denied 42501',denied);
 checks:=checks||jsonb_build_object('C04 event token remains pending and unused',EXISTS(SELECT 1 FROM public.entity_invitations WHERE id=inv_e AND state='pending' AND accepted_by IS NULL AND accepted_at IS NULL AND token_hash=sha256(convert_to(te,'UTF8'))));
 SELECT jsonb_build_object('members',(SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id) FROM public.entity_members m),
  'bindings',(SELECT jsonb_agg(to_jsonb(r) ORDER BY r.id) FROM public.entity_member_role_bindings r),
  'grants',(SELECT jsonb_agg(to_jsonb(g) ORDER BY g.id) FROM public.entity_member_grants g),
  'assignments',(SELECT jsonb_agg(to_jsonb(x) ORDER BY x.id) FROM public.event_assignments x),
  'audit',(SELECT count(*) FROM public.identity_audit_log)) INTO after_denial;
 checks:=checks||jsonb_build_object('C05 denials preserve complete authority rows and audit count',snapshot=after_denial);
 checks:=checks||jsonb_build_object('C06 unrelated entity authority unaffected',private.identity_decide(b,'business.profile.edit','business',biz2)='allow' AND (SELECT owner_id FROM public.businesses WHERE id=biz2)=b);
 checks:=checks||jsonb_build_object('C07 suspension facet reason',private.identity_decide(b,'analytics.read_aggregate','business',biz)='membership_suspended');
 checks:=checks||jsonb_build_object('C08 suspension event reason',private.identity_decide(b,'checkin.redeem','event',ev)='membership_suspended');
 -- Separate synthetic reinstatement, not acceptance-induced. Event-only acceptance must not add a facet role.
 PERFORM set_config('app.entity_sync','on',true); UPDATE public.entity_members SET state='active' WHERE id=mb; PERFORM set_config('app.entity_sync','',true);
 j:=private.identity_invite_accept(b,te);
 checks:=checks||jsonb_build_object('C09 legitimate event-only accept',j->>'accepted'='true' AND (SELECT state FROM public.entity_invitations WHERE id=inv_e)='accepted');
 checks:=checks||jsonb_build_object('C10 event accept adds no facet binding or grant',NOT EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE member_id=mb) AND NOT EXISTS(SELECT 1 FROM public.entity_member_grants WHERE member_id=mb));
 checks:=checks||jsonb_build_object('C11 scoped event assignment effective',private.identity_decide(b,'checkin.redeem','event',ev)='allow' AND private.identity_decide(b,'events.edit','organizer',org)='no_grant' AND private.identity_decide(b,'events.edit','event',ev)='no_grant');
 denied:=false; BEGIN PERFORM private.identity_invite_accept(b,te); EXCEPTION WHEN insufficient_privilege THEN denied:=true; END;
 checks:=checks||jsonb_build_object('C12 accepted event token replay denied',denied AND (SELECT count(*) FROM public.identity_audit_log WHERE action='invitation_accepted')=1);
 j:=private.identity_my_access(a);
 checks:=checks||jsonb_build_object('C13 active recorded owner is partially effective',EXISTS(SELECT 1 FROM jsonb_array_elements(j->'roles') r WHERE r->>'facet_id'=biz::text AND r->>'recorded_state'='active' AND r->>'status'='partial' AND (r->>'effective')::boolean));
 checks:=checks||jsonb_build_object('C14 entitlement denial reported without changing recorded role',EXISTS(SELECT 1 FROM jsonb_array_elements(j->'roles') r WHERE r->>'facet_id'=biz::text AND r->'capability_decisions'->>'billing.manage'='entitlement_unverified'));
 checks:=checks||jsonb_build_object('C15 noncaller assurance unavailable',EXISTS(SELECT 1 FROM jsonb_array_elements(j->'roles') r WHERE r->>'facet_id'=biz::text AND r->'capability_decisions'->>'team.invite'='assurance_unavailable'));
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 j:=private.identity_my_access(a);
 checks:=checks||jsonb_build_object('C16 synthetic caller missing genuine session has assurance_required',EXISTS(SELECT 1 FROM jsonb_array_elements(j->'roles') r WHERE r->>'facet_id'=biz::text AND r->'capability_decisions'->>'team.invite'='assurance_required'));
 PERFORM set_config('request.jwt.claims','{}',true);
 -- Independent former-owner authority/assignment vs former-owner-issued assignment.
 SELECT id INTO ma FROM public.entity_members WHERE entity_id=ent AND user_id=a;
 PERFORM set_config('app.entity_sync','on',true);
 INSERT INTO public.entity_member_grants(member_id,capability,facet_kind,facet_id,source_kind) VALUES(ma,'events.read','organizer',org,'exception') RETURNING id INTO grant_id;
 INSERT INTO public.event_assignments(event_id,user_id,capability,valid_from,expires_at,created_by) VALUES(ev,a,'checkin.redeem',now()-interval '1 minute',now()+interval '1 hour',b) RETURNING id INTO independent;
 INSERT INTO public.event_assignments(event_id,user_id,capability,valid_from,expires_at,created_by) VALUES(ev,a,'checkin.undo',now()-interval '1 minute',now()+interval '1 hour',a) RETURNING id INTO owner_issued;
 UPDATE public.entity_members SET state='suspended' WHERE id=ma;
 PERFORM set_config('app.entity_sync','',true);
 j:=private.identity_my_access(a);
 checks:=checks||jsonb_build_object('C17 suspended role recorded active but ineffective',EXISTS(SELECT 1 FROM jsonb_array_elements(j->'roles') r WHERE r->>'facet_id'=biz::text AND r->>'recorded_state'='active' AND r->>'membership_state'='suspended' AND r->>'status'='membership_suspended' AND NOT (r->>'effective')::boolean));
 checks:=checks||jsonb_build_object('C18 suspended assignment and exception ineffective',EXISTS(SELECT 1 FROM jsonb_array_elements(j->'assignments') r WHERE r->>'capability'='checkin.redeem' AND r->>'recorded_state'='active' AND r->>'decision_reason'='membership_suspended' AND NOT (r->>'effective')::boolean) AND EXISTS(SELECT 1 FROM jsonb_array_elements(j->'exceptions') r WHERE r->>'decision_reason'='membership_suspended' AND NOT (r->>'effective')::boolean));
 PERFORM set_config('app.entity_sync','on',true); UPDATE public.entity_members SET state='active' WHERE id=ma; UPDATE public.entities SET migration_state='quarantined' WHERE id=ent; PERFORM set_config('app.entity_sync','',true);
 j:=private.identity_my_access(a);
 checks:=checks||jsonb_build_object('C19 quarantine hides effective role not recorded state',EXISTS(SELECT 1 FROM jsonb_array_elements(j->'roles') r WHERE r->>'facet_id'=biz::text AND r->>'recorded_state'='active' AND r->>'status'='scope_ineligible' AND NOT (r->>'effective')::boolean));
 checks:=checks||jsonb_build_object('C20 quarantine covers assignments and exceptions',NOT EXISTS(SELECT 1 FROM jsonb_array_elements(j->'assignments') r WHERE r->>'decision_reason'<>'scope_ineligible') AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(j->'exceptions') r WHERE r->>'decision_reason'<>'scope_ineligible'));
 checks:=checks||jsonb_build_object('C21 quarantine leaves unrelated entity effective',private.identity_decide(b,'business.profile.edit','business',biz2)='allow');
 PERFORM set_config('app.entity_sync','on',true); UPDATE public.entities SET migration_state='migrated' WHERE id=ent; PERFORM set_config('app.entity_sync','',true);
 PERFORM set_config('app.entity_sync','on',true);
 INSERT INTO public.entity_member_grants(member_id,capability,facet_kind,facet_id,source_kind) VALUES
 (ma,'billing.manage','business',biz,'exception'),(ma,'team.invite','business',biz,'exception');
 PERFORM set_config('app.entity_sync','',true);
 j:=private.identity_my_access(a);
 checks:=checks||jsonb_build_object('C27 active exception entitlement denial is effective false',EXISTS(SELECT 1 FROM jsonb_array_elements(j->'exceptions') r WHERE r->>'capability'='billing.manage' AND r->>'recorded_state'='active' AND r->>'decision_reason'='entitlement_unverified' AND NOT (r->>'effective')::boolean));
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 j:=private.identity_my_access(a);
 checks:=checks||jsonb_build_object('C28 active exception freshness denial is effective false',EXISTS(SELECT 1 FROM jsonb_array_elements(j->'exceptions') r WHERE r->>'capability'='team.invite' AND r->>'recorded_state'='active' AND r->>'decision_reason'='assurance_required' AND NOT (r->>'effective')::boolean));
 checks:=checks||jsonb_build_object('C29 active assignment freshness denial is effective false',EXISTS(SELECT 1 FROM jsonb_array_elements(j->'assignments') r WHERE r->>'capability'='checkin.undo' AND r->>'recorded_state'='active' AND r->>'decision_reason'='assurance_required' AND NOT (r->>'effective')::boolean));
 PERFORM set_config('request.jwt.claims','{}',true);
 SELECT ownership_version INTO v FROM public.entities WHERE id=ent;
 j:=private.entity_transfer_core(NULL,ent,biz,org,a,v,b,'synthetic correction transfer');
 checks:=checks||jsonb_build_object('C22 transfer exact canonical owners and version', (SELECT owner_id FROM public.businesses WHERE id=biz)=b AND (SELECT user_id FROM public.event_organizers WHERE id=org)=b AND (SELECT ownership_version FROM public.entities WHERE id=ent)=v+2);
 checks:=checks||jsonb_build_object('C23 independent grant and former-owner membership retained',EXISTS(SELECT 1 FROM public.entity_member_grants WHERE id=grant_id AND state='active') AND EXISTS(SELECT 1 FROM public.entity_members WHERE id=ma AND state='active') AND private.identity_decide(a,'events.read','organizer',org)='allow');
 checks:=checks||jsonb_build_object('C24 independently issued former-owner event assignment retained',EXISTS(SELECT 1 FROM public.event_assignments WHERE id=independent AND revoked_at IS NULL) AND private.identity_decide(a,'checkin.redeem','event',ev)='allow');
 checks:=checks||jsonb_build_object('C25 owner-issued assignment ends',EXISTS(SELECT 1 FROM public.event_assignments WHERE id=owner_issued AND revoked_at IS NOT NULL) AND private.identity_decide(a,'checkin.undo','event',ev)='no_grant');
 checks:=checks||jsonb_build_object('C26 owner bindings end without removing independent event access',NOT EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE member_id=ma AND state='active') AND private.identity_decide(a,'events.cancel','organizer',org)='no_grant');
 SELECT count(*) FILTER(WHERE value='true'::jsonb),coalesce(jsonb_object_agg(key,value) FILTER(WHERE value IS DISTINCT FROM 'true'::jsonb),'{}') INTO passed,failed FROM jsonb_each(checks);
 RAISE EXCEPTION 'M5_CORRECTION_ROLLBACK: % passed, % failed %; checks=%',passed,(SELECT count(*) FROM jsonb_each(failed)),failed,checks;
END $probe$;
