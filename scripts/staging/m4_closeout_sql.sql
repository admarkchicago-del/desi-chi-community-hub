-- Prompt 4 closeout regression harness (staging, SYNTHETIC, rollback-only).
-- Uses the two existing profile user_ids read-only; all facets/events are random IDs; the final
-- exception rolls back every write. No Auth rows are written. Reports every case (does not stop at
-- the first failure) so pre-fix and post-fix runs are comparable.
DO $probe$
DECLARE a uuid; b uuid; ghost uuid:=gen_random_uuid();
  biz uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); org3 uuid:=gen_random_uuid(); org4 uuid:=gen_random_uuid();
  org5 uuid:=gen_random_uuid(); org6 uuid:=gen_random_uuid(); biz7 uuid:=gen_random_uuid();
  ev uuid:=gen_random_uuid(); ev2 uuid:=gen_random_uuid(); ev3 uuid:=gen_random_uuid();
  e uuid; e3 uuid; e4 uuid; e5 uuid; e6 uuid; e7 uuid; mb uuid; mb3 uuid; ma6 uuid; mb7 uuid; g uuid; bb uuid;
  passed int:=0; failed text[]:='{}'; ok boolean;
BEGIN
 IF (SELECT count(*) FROM public.profiles)<2 OR EXISTS(SELECT 1 FROM public.entities) OR EXISTS(SELECT 1 FROM public.businesses) THEN RAISE EXCEPTION 'Unexpected baseline'; END IF;
 SELECT user_id INTO a FROM public.profiles ORDER BY created_at LIMIT 1;
 SELECT user_id INTO b FROM public.profiles WHERE user_id<>a ORDER BY created_at LIMIT 1;

 -- Fixture 1: shared entity e = business biz + organizer org, both owned by A.
 INSERT INTO public.businesses(id,name,slug,category,owner_id) VALUES(biz,'P4C Biz','p4c-biz','restaurants',a);
 INSERT INTO public.event_organizers(id,user_id,business_id,name,slug) VALUES(org,a,biz,'P4C Org','p4c-org');
 SELECT entity_id INTO e FROM public.businesses WHERE id=biz;
 PERFORM set_config('app.entity_sync','on',true);
 INSERT INTO public.entity_members(entity_id,user_id) VALUES(e,b) RETURNING id INTO mb;
 INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind) VALUES(mb,e,'business',biz,'analyst','governed_assignment') RETURNING id INTO bb;
 INSERT INTO public.entity_member_grants(member_id,binding_id,capability,facet_kind,facet_id,source_kind) VALUES(mb,bb,'business.analytics.read','business',biz,'role_binding');
 INSERT INTO public.entity_member_grants(member_id,capability,facet_kind,facet_id,source_kind) VALUES(mb,'business.reviews.reply','business',biz,'exception');
 INSERT INTO public.entity_member_grants(member_id,capability,facet_kind,facet_id,source_kind) VALUES(mb,'organizer.events.view','organizer',org,'exception');
 PERFORM set_config('app.entity_sync','',true);

 -- D1a. Deleting the organizer facet of a shared entity ends ALL authority sourced from it (owner + second member's
 -- exception) while surviving business authority (owner, B analyst binding/grant, B business exception) remains.
 -- (sandbox role has no DELETE on businesses; the business branch calls the same helper, see evidence.)
 DELETE FROM public.event_organizers WHERE id=org;
 ok := NOT EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE facet_kind='organizer' AND facet_id=org AND state='active')
   AND NOT EXISTS(SELECT 1 FROM public.entity_member_grants WHERE facet_kind='organizer' AND facet_id=org AND state='active');
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D1a facet-delete left facet-sourced authority'::text; END IF;
 ok := EXISTS(SELECT 1 FROM public.entity_member_grants WHERE member_id=mb AND facet_kind='business' AND facet_id=biz AND state='active' AND source_kind='exception')
   AND EXISTS(SELECT 1 FROM public.entity_member_grants WHERE member_id=mb AND facet_id=biz AND state='active' AND source_kind='role_binding')
   AND EXISTS(SELECT 1 FROM public.entity_members WHERE id=mb AND state='active')
   AND EXISTS(SELECT 1 FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id WHERE m.user_id=a AND r.facet_id=biz AND r.role_template='owner' AND r.state='active');
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D1b surviving business authority not retained'::text; END IF;

 -- Fixture 2: standalone organizer org3 owned by A; B analyst + event assignment on its event.
 INSERT INTO public.event_organizers(id,user_id,name,slug) VALUES(org3,a,'P4C Org3','p4c-org3');
 SELECT entity_id INTO e3 FROM public.event_organizers WHERE id=org3;
 INSERT INTO public.events(id,title,slug,starts_at,organizer_id) VALUES(ev,'P4C Event','p4c-event',now()+interval '30 days',org3);
 INSERT INTO public.events(id,title,slug,starts_at,organizer_id) VALUES(ev2,'P4C Event2','p4c-event2',now()+interval '30 days',org3);
 PERFORM set_config('app.entity_sync','on',true);
 INSERT INTO public.entity_members(entity_id,user_id) VALUES(e3,b) RETURNING id INTO mb3;
 INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind) VALUES(mb3,e3,'organizer',org3,'event_coordinator','governed_assignment') RETURNING id INTO bb;
 INSERT INTO public.entity_member_grants(member_id,binding_id,capability,facet_kind,facet_id,source_kind) VALUES(mb3,bb,'organizer.events.edit','organizer',org3,'role_binding');
 INSERT INTO public.event_assignments(event_id,user_id,capability,expires_at) VALUES(ev,b,'events.edit',now()+interval '1 day');
 INSERT INTO public.event_assignments(event_id,user_id,capability,expires_at) VALUES(ev2,b,'events.edit',now()+interval '1 day');
 PERFORM set_config('app.entity_sync','',true);

 -- D1c. Unlinking an event from the organizer ends assignments on it.
 UPDATE public.events SET organizer_id=NULL WHERE id=ev2;
 IF NOT EXISTS(SELECT 1 FROM public.event_assignments WHERE event_id=ev2 AND revoked_at IS NULL) THEN passed:=passed+1; ELSE failed:=failed||'D1c event unlink left assignment active'::text; END IF;
 -- D1d. Deleting the organizer (FK SET NULL on events) still ends bindings, grants, assignments and empty memberships.
 DELETE FROM public.event_organizers WHERE id=org3;
 ok := NOT EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE facet_id=org3 AND state='active')
   AND NOT EXISTS(SELECT 1 FROM public.entity_member_grants WHERE facet_id=org3 AND state='active')
   AND NOT EXISTS(SELECT 1 FROM public.event_assignments WHERE event_id=ev AND revoked_at IS NULL)
   AND NOT EXISTS(SELECT 1 FROM public.entity_members WHERE entity_id=e3 AND state='active');
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D1d organizer-delete left authority/assignment/membership'::text; END IF;

 -- D2a. Organizer owner cleared quarantines the entity (parity with business).
 INSERT INTO public.event_organizers(id,user_id,name,slug) VALUES(org4,a,'P4C Org4','p4c-org4');
 SELECT entity_id INTO e4 FROM public.event_organizers WHERE id=org4;
 UPDATE public.event_organizers SET user_id=NULL WHERE id=org4;
 IF (SELECT migration_state FROM public.entities WHERE id=e4)='quarantined' AND EXISTS(SELECT 1 FROM public.entity_mapping_exceptions WHERE facet_id=org4 AND reason='owner_cleared' AND resolved_at IS NULL)
   THEN passed:=passed+1; ELSE failed:=failed||'D2a organizer owner_cleared not quarantined'::text; END IF;
 -- D2b. Valid owner -> user without profile quarantines and leaves no active owner.
 INSERT INTO public.event_organizers(id,user_id,name,slug) VALUES(org5,a,'P4C Org5','p4c-org5');
 SELECT entity_id INTO e5 FROM public.event_organizers WHERE id=org5;
 UPDATE public.event_organizers SET user_id=ghost WHERE id=org5;
 IF (SELECT migration_state FROM public.entities WHERE id=e5)='quarantined' AND NOT EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE facet_id=org5 AND state='active')
   THEN passed:=passed+1; ELSE failed:=failed||'D2b missing-profile change not quarantined'::text; END IF;

 -- D3. Former owner with an independent exception grant: owner-derived authority ends, exception and membership remain.
 INSERT INTO public.event_organizers(id,user_id,name,slug) VALUES(org6,a,'P4C Org6','p4c-org6');
 SELECT entity_id INTO e6 FROM public.event_organizers WHERE id=org6;
 SELECT id INTO ma6 FROM public.entity_members WHERE entity_id=e6 AND user_id=a;
 PERFORM set_config('app.entity_sync','on',true);
 INSERT INTO public.entity_member_grants(member_id,capability,facet_kind,facet_id,source_kind) VALUES(ma6,'organizer.events.view','organizer',org6,'exception');
 PERFORM set_config('app.entity_sync','',true);
 UPDATE public.event_organizers SET user_id=b WHERE id=org6;
 ok := EXISTS(SELECT 1 FROM public.entity_members WHERE id=ma6 AND state='active')
   AND EXISTS(SELECT 1 FROM public.entity_member_grants WHERE member_id=ma6 AND source_kind='exception' AND state='active')
   AND NOT EXISTS(SELECT 1 FROM public.entity_member_grants WHERE member_id=ma6 AND source_kind='role_binding' AND state='active')
   AND NOT EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE member_id=ma6 AND state='active');
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D3 former-owner independent exception not preserved exactly'::text; END IF;

 -- D4. Grant provenance: cross-entity exception, repointing, revoked-member grants and member re-homing are denied.
 INSERT INTO public.businesses(id,name,slug,category,owner_id) VALUES(biz7,'P4C Biz7','p4c-biz7','restaurants',b);
 SELECT entity_id INTO e7 FROM public.businesses WHERE id=biz7;
 SELECT id INTO mb7 FROM public.entity_members WHERE entity_id=e7 AND user_id=b;
 PERFORM set_config('app.entity_sync','on',true);
 ok:=false; BEGIN INSERT INTO public.entity_member_grants(member_id,capability,facet_kind,facet_id,source_kind) VALUES(mb7,'organizer.events.view','organizer',org5,'exception'); EXCEPTION WHEN SQLSTATE '23514' OR SQLSTATE '42501' THEN ok:=true; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D4a cross-entity exception grant accepted'::text; END IF;
 INSERT INTO public.entity_member_grants(member_id,capability,facet_kind,facet_id,source_kind) VALUES(mb7,'business.reviews.reply','business',biz7,'exception') RETURNING id INTO g;
 ok:=false; BEGIN UPDATE public.entity_member_grants SET facet_kind='organizer', facet_id=org5 WHERE id=g; EXCEPTION WHEN SQLSTATE '23514' OR SQLSTATE '42501' THEN ok:=true; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D4b active grant repointed to another entity facet'::text; END IF;
 ok:=false; BEGIN UPDATE public.entity_member_grants SET member_id=ma6 WHERE id=g; EXCEPTION WHEN SQLSTATE '23514' OR SQLSTATE '42501' THEN ok:=true; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D4c active grant moved to another member'::text; END IF;
 ok:=false; BEGIN UPDATE public.entity_member_grants SET capability='facet.owner' WHERE id=g; EXCEPTION WHEN SQLSTATE '23514' OR SQLSTATE '42501' THEN ok:=true; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D4d grant capability rewritten'::text; END IF;
 ok:=false; BEGIN UPDATE public.entity_members SET entity_id=e4 WHERE id=mb7; EXCEPTION WHEN SQLSTATE '23514' OR SQLSTATE '42501' OR SQLSTATE '23503' THEN ok:=true; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D4e member re-homed to another entity'::text; END IF;
 ok:=false; BEGIN INSERT INTO public.entity_member_grants(member_id,capability,facet_kind,facet_id,source_kind) VALUES(mb3,'organizer.events.view','organizer',org5,'exception'); EXCEPTION WHEN SQLSTATE '23514' OR SQLSTATE '42501' THEN ok:=true; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D4f grant to revoked/other-entity member accepted'::text; END IF;
 ok:=false; BEGIN UPDATE public.entity_member_grants SET state='revoked', revoked_at=now() WHERE id=g; ok:=true; EXCEPTION WHEN OTHERS THEN ok:=false; END;
 IF ok THEN passed:=passed+1; ELSE failed:=failed||'D4g legitimate revocation blocked'::text; END IF;
 PERFORM set_config('app.entity_sync','',true);

 RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE=format('M4_CLOSEOUT_ROLLBACK: %s passed, %s failed %s',passed,coalesce(array_length(failed,1),0),failed);
END $probe$;
