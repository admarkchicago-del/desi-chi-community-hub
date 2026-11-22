-- Prompt 5 hosted staging harness (SYNTHETIC, rollback-only). Uses the two existing profile user_ids read-only
-- (never reads emails or Auth credentials/sessions); all facets/events/bindings are random synthetic IDs.
-- The launch flag is enabled ONLY inside this transaction; the final exception rolls back every write.
-- Assurance-required success paths cannot be produced here without real Auth sessions; they are asserted as
-- fail-closed ('assurance_unavailable' / 42501). Success of those paths is covered by the LOCAL disposable harness.
DO $probe$
DECLARE a uuid; b uuid; biz uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); biz2 uuid:=gen_random_uuid(); ev uuid:=gen_random_uuid();
  ent uuid; ent2 uuid; mb uuid; bb uuid; v bigint; j jsonb; st text; passed int:=0; failed text[]:='{}'; ok boolean; n0 bigint;
BEGIN
 IF (SELECT count(*) FROM public.profiles)<2 OR EXISTS(SELECT 1 FROM public.entities) OR EXISTS(SELECT 1 FROM public.businesses) THEN RAISE EXCEPTION 'Unexpected baseline'; END IF;
 SELECT user_id INTO a FROM public.profiles ORDER BY created_at LIMIT 1;
 SELECT user_id INTO b FROM public.profiles WHERE user_id<>a ORDER BY created_at LIMIT 1;
 INSERT INTO public.businesses(id,name,slug,category,owner_id) VALUES(biz,'P5 Biz','p5-biz','restaurants',a),(biz2,'P5 Other','p5-other','restaurants',b);
 INSERT INTO public.event_organizers(id,user_id,business_id,name,slug) VALUES(org,a,biz,'P5 Org','p5-org');
 INSERT INTO public.events(id,title,slug,starts_at,organizer_id) VALUES(ev,'P5 Event','p5-event',now()+interval '30 days',org);
 SELECT entity_id INTO ent FROM public.businesses WHERE id=biz; SELECT entity_id INTO ent2 FROM public.businesses WHERE id=biz2;

 ok := private.identity_decide(a,'business.profile.edit','business',biz)='launch_disabled';
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H01 committed flag off must deny'::text; END IF;
 UPDATE private.identity_launch_flags SET enabled=true WHERE flag='professional_workspaces';
 ok := private.identity_decide(a,'business.profile.edit','business',biz)='allow' AND private.identity_decide(a,'events.cancel','organizer',org)='allow';
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H02 canonical owner allowed on both facets'::text; END IF;
 ok := private.identity_decide(a,'team.invite','business',biz)='assurance_unavailable' AND private.identity_decide(a,'billing.manage','business',biz)='entitlement_unverified';
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H03 assurance/entitlement fail closed'::text; END IF;
 ok := EXISTS(SELECT 1 FROM public.actors WHERE entity_id=ent AND kind='entity') AND EXISTS(SELECT 1 FROM public.actors WHERE profile_user_id=a);
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H04 actors exist for entity and profile'::text; END IF;

 PERFORM set_config('app.entity_sync','on',true);
 INSERT INTO public.entity_members(entity_id,user_id) VALUES(ent,b) RETURNING id INTO mb;
 INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind,granted_by) VALUES(mb,ent,'business',biz,'admin','governed_assignment',a) RETURNING id INTO bb;
 INSERT INTO public.event_assignments(event_id,user_id,capability,valid_from,expires_at,created_by) VALUES(ev,b,'checkin.redeem',now()-interval '1 minute',now()+interval '1 hour',a);
 INSERT INTO public.event_assignments(event_id,user_id,capability,valid_from,expires_at,created_by) VALUES(ev,b,'events.read',now()+interval '1 hour',now()+interval '2 hours',a);
 INSERT INTO public.entity_invitations(entity_id,facet_kind,facet_id,role_template,recipient_email,token_hash,issuer_user_id) VALUES(ent,'business',biz,'analyst','p5.pending@example.test',sha256(convert_to('p5pending','UTF8')),a);
 PERFORM set_config('app.entity_sync','',true);
 ok := private.identity_decide(b,'jobs.applicants.read','business',biz)='allow' AND private.identity_decide(b,'billing.read','business',biz)='no_grant';
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H05 admin template, no billing'::text; END IF;
 ok := private.identity_decide(b,'events.edit','organizer',org)='no_grant' AND private.identity_decide(a,'business.profile.edit','business',biz2)='no_grant';
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H06 facet and entity isolation'::text; END IF;
 ok := private.identity_can_assign(b,'business',biz,'analyst') AND NOT private.identity_can_assign(b,'business',biz,'billing_manager') AND NOT private.identity_can_assign(b,'business',biz,'admin')
   AND private.identity_can_assign(a,'business',biz,'billing_manager') AND NOT private.identity_can_assign(a,'business',biz,'owner') AND NOT private.identity_can_assign(b,'organizer',org,'analyst');
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H07 delegation ceilings'::text; END IF;
 ok := private.identity_decide(b,'checkin.redeem','event',ev)='allow' AND private.identity_decide(b,'events.read','event',ev)='no_grant' AND private.identity_decide(b,'events.edit','event',ev)='no_grant';
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H08 event assignment window and scope'::text; END IF;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','app_metadata',jsonb_build_object('role','admin','roles',jsonb_build_array('owner')),'user_role','owner')::text,true);
 ok := private.identity_decide(a,'business.profile.edit','business',biz2)='no_grant';
 PERFORM set_config('request.jwt.claims','{}',true);
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H09 forged JWT role metadata ignored'::text; END IF;
 j := private.identity_bootstrap(b);
 -- B also canonically owns biz2: personal + biz admin + biz2 owner
 ok := jsonb_array_length(j->'workspaces')=3 AND EXISTS(SELECT 1 FROM jsonb_array_elements(j->'workspaces') w WHERE w->>'facet_id'=biz::text AND w->>'role_template'='admin') AND EXISTS(SELECT 1 FROM jsonb_array_elements(j->'actors') x WHERE x->>'kind'='entity')
   AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(j->'workspaces') w WHERE w->>'kind'='organizer') AND jsonb_array_length(j->'assignments')=1 AND position('@' IN j::text)=0;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H10 bootstrap scoped, no emails'::text; END IF;
 j := private.identity_my_access(b);
 ok := jsonb_array_length(j->'roles')=2 AND EXISTS(SELECT 1 FROM jsonb_array_elements(j->'roles') x WHERE x->>'facet_id'=biz::text AND x->>'status'='partial' AND x->>'recorded_state'='active' AND x->'capability_decisions'->>'team.invite'='assurance_unavailable') AND EXISTS(SELECT 1 FROM jsonb_array_elements(j->'roles') x WHERE x->>'facet_id'=biz2::text AND x->>'status'='partial' AND x->'capability_decisions'->>'billing.manage'='entitlement_unverified') AND jsonb_array_length(j->'assignments')=2;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H11 my access resolves actual grants'::text; END IF;
 j := private.identity_roster(a,'business',biz);
 ok := jsonb_array_length(j->'members')=2 AND j->'pending_invitations'->0->>'recipient'='p***@example.test' AND position('p5.pending' IN j::text)=0;
 BEGIN PERFORM private.identity_roster(b,'organizer',org); ok:=false; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H12 safe roster and denial'::text; END IF;
 BEGIN PERFORM private.identity_invite_accept(b,'p5pending'); ok:=false; EXCEPTION WHEN insufficient_privilege THEN ok:=true; END;
 BEGIN PERFORM private.identity_invite_accept(b,repeat('a',64)); ok:=false; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H13 malformed/forged tokens denied'::text; END IF;
 BEGIN PERFORM private.identity_invite_create(a,'business',biz,'analyst','x@example.test',NULL,NULL,NULL); ok:=false; EXCEPTION WHEN insufficient_privilege THEN ok:=true; END;
 BEGIN PERFORM private.identity_member_role_change(a,mb,'business',biz,'analyst'); ok:=false; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H14 team mutations need assurance'::text; END IF;
 ok := (SELECT count(*) FROM public.actor_public_v1(ARRAY[(SELECT id FROM public.actors WHERE entity_id=ent),gen_random_uuid()]))=1;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H15 public actor projection'::text; END IF;

 -- governed transfer core
 SELECT ownership_version INTO v FROM public.entities WHERE id=ent;
 BEGIN PERFORM private.entity_transfer_core(NULL,ent,biz,org,a,v+7,b,'synthetic transfer'); ok:=false; EXCEPTION WHEN SQLSTATE 'P0409' THEN ok:=true; END;
 ok := ok AND (SELECT owner_id FROM public.businesses WHERE id=biz)=a;
 BEGIN PERFORM private.entity_transfer_core(NULL,ent,biz,NULL,a,v,b,'synthetic transfer'); ok:=false; EXCEPTION WHEN SQLSTATE '22023' THEN NULL; END;
 BEGIN PERFORM private.entity_transfer_core(NULL,ent,biz2,org,a,v,b,'synthetic transfer'); ok:=false; EXCEPTION WHEN SQLSTATE 'P0409' THEN NULL; END;
 BEGIN UPDATE public.businesses SET owner_id=b WHERE id=biz; ok:=false; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H16 stale/partial/foreign/business-only transfer rejected without writes'::text; END IF;
 SELECT count(*) INTO n0 FROM public.admin_audit_log;
 j := private.entity_transfer_core(NULL,ent,biz,org,a,v,b,'synthetic transfer');
 ok := (SELECT owner_id FROM public.businesses WHERE id=biz)=b AND (SELECT user_id FROM public.event_organizers WHERE id=org)=b
   AND (SELECT count(*) FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id WHERE m.user_id=b AND r.entity_id=ent AND r.role_template='owner' AND r.state='active')=2
   AND NOT EXISTS(SELECT 1 FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id WHERE m.user_id=a AND r.entity_id=ent AND r.state='active')
   AND (SELECT state FROM public.entity_member_role_bindings WHERE id=bb)='revoked';
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H17 both owners transferred and bindings reconciled'::text; END IF;
 ok := (SELECT state FROM public.entity_invitations WHERE recipient_email='p5.pending@example.test')='revoked'
   AND (SELECT count(*) FROM public.event_assignments WHERE event_id=ev AND revoked_at IS NULL)=0
   AND (SELECT ownership_version FROM public.entities WHERE id=ent)=v+2
   AND EXISTS(SELECT 1 FROM public.identity_audit_log WHERE entity_id=ent AND action='entity_ownership_transferred' AND detail->>'previous_owner_id'=a::text AND detail->>'new_owner_id'=b::text)
   AND (SELECT count(*) FROM public.admin_audit_log)=n0+1 AND EXISTS(SELECT 1 FROM public.business_ownership_events WHERE business_id=biz AND new_owner_id=b);
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H18 invites/assignments by former owner revoked; version and audit'::text; END IF;
 ok := private.identity_decide(a,'business.profile.edit','business',biz)='no_grant' AND private.identity_decide(b,'events.cancel','organizer',org)='allow';
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H19 authority follows canonical owner immediately'::text; END IF;

 -- public entry points under synthetic authenticated claims (no real session): fail closed, no writes
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated','aal','aal2','session_id',gen_random_uuid())::text,true); SET LOCAL ROLE authenticated;
 BEGIN PERFORM public.entity_transfer_v1(ent,biz,org,b,v+2,a,'synthetic transfer'); ok:=false; EXCEPTION WHEN insufficient_privilege THEN ok:=true; END;
 BEGIN PERFORM public.identity_bootstrap_v1(); ok:=false; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM private.identity_decide(a,'business.profile.edit','business',biz); ok:=false; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM public.entity_invitations; ok:=false; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM public.actors; ok:=false; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
 ok := ok AND (SELECT owner_id FROM public.businesses WHERE id=biz)=b;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H20 browser paths fail closed (no session/approval), private unreachable'::text; END IF;
 PERFORM set_config('request.jwt.claims','{"role":"anon"}',true); SET LOCAL ROLE anon;
 BEGIN PERFORM public.identity_decision_v1('business.profile.edit','business',biz); ok:=false; EXCEPTION WHEN insufficient_privilege THEN ok:=true; END;
 ok := ok AND (SELECT count(*) FROM public.actor_public_v1(ARRAY[(SELECT gen_random_uuid())]))=0;
 RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'H21 anon denied except public projection'::text; END IF;
 RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE=format('M5_PERMISSION_ENGINE_ROLLBACK: %s passed, %s failed %s',passed,coalesce(array_length(failed,1),0),failed);
END $probe$;
