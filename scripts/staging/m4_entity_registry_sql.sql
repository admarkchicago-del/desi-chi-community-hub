-- Prompt 4 staging rollback-only harness for migration 0027 (entity registry + owner sync).
-- SYNTHETIC: fixtures use the two existing profile user_ids read-only as actors and random IDs
-- for facets; everything is rolled back by the final exception. No Auth rows are written.
DO $probe$
DECLARE a uuid; b uuid; ghost uuid:=gen_random_uuid(); biz uuid:=gen_random_uuid(); biz2 uuid:=gen_random_uuid(); biz3 uuid:=gen_random_uuid();
  org uuid:=gen_random_uuid(); org2 uuid:=gen_random_uuid(); org3 uuid:=gen_random_uuid(); orgx uuid:=gen_random_uuid();
  e uuid; e2 uuid; mid_a uuid; mid_b uuid; bnd uuid; passed int:=0; denied boolean; n int; t text; r text; p text; ev uuid:=gen_random_uuid();
  snap jsonb; ok jsonb;
BEGIN
 IF (SELECT count(*) FROM public.profiles)<2 OR EXISTS(SELECT 1 FROM public.entities) OR EXISTS(SELECT 1 FROM public.businesses) THEN RAISE EXCEPTION 'Unexpected baseline'; END IF;
 SELECT user_id INTO a FROM public.profiles ORDER BY created_at LIMIT 1;
 SELECT user_id INTO b FROM public.profiles WHERE user_id<>a ORDER BY created_at LIMIT 1;

 -- 1. Catalog grants: browser roles read-only (authenticated) or nothing (anon); no PUBLIC; private schema unreachable.
 FOREACH t IN ARRAY ARRAY['entities','entity_members','entity_member_role_bindings','entity_member_grants','event_assignments','entity_mapping_journal','entity_mapping_exceptions'] LOOP
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
   FOREACH p IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
    IF has_table_privilege(r,'public.'||t,p) <> (r='authenticated' AND p='SELECT' AND t IN ('entities','entity_members','entity_member_role_bindings','entity_member_grants')) THEN RAISE EXCEPTION 'Unexpected % % on %',r,p,t; END IF; passed:=passed+1;
  END LOOP; END LOOP;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid=('public.'||t)::regclass) THEN RAISE EXCEPTION 'RLS off %',t; END IF; passed:=passed+1;
 END LOOP;
 IF has_schema_privilege('anon','private','USAGE') OR has_schema_privilege('authenticated','private','USAGE') THEN RAISE EXCEPTION 'private schema reachable'; END IF; passed:=passed+1;
 IF has_function_privilege('anon','public.account_pro_hint_v1()','EXECUTE') THEN RAISE EXCEPTION 'anon hint'; END IF; passed:=passed+1;
 IF EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='auth.users'::regclass AND tgname ILIKE '%entity%') THEN RAISE EXCEPTION 'auth trigger added'; END IF; passed:=passed+1;

 -- 2. Insert sync: business owned by A maps to b-<id> entity with owner binding; IDs/slugs preserved.
 INSERT INTO public.businesses(id,name,slug,category,owner_id) VALUES(biz,'P4 Synthetic Biz','p4-synth-biz','restaurants',a);
 SELECT entity_id INTO e FROM public.businesses WHERE id=biz;
 IF e IS NULL OR (SELECT slug FROM public.entities WHERE id=e)<>'b-'||biz::text OR (SELECT slug FROM public.businesses WHERE id=biz)<>'p4-synth-biz' THEN RAISE EXCEPTION 'business mapping'; END IF; passed:=passed+1;
 SELECT id INTO mid_a FROM public.entity_members WHERE entity_id=e AND user_id=a AND state='active';
 IF mid_a IS NULL OR NOT EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE member_id=mid_a AND facet_kind='business' AND facet_id=biz AND role_template='owner' AND state='active') THEN RAISE EXCEPTION 'owner binding'; END IF; passed:=passed+1;

 -- 3. Linked organizer with agreeing owner shares the entity; name/slug collision alone never merges.
 INSERT INTO public.event_organizers(id,user_id,business_id,name,slug) VALUES(org,a,biz,'P4 Synthetic Biz','p4-synth-org');
 IF (SELECT entity_id FROM public.event_organizers WHERE id=org) IS DISTINCT FROM e THEN RAISE EXCEPTION 'linked organizer not shared'; END IF; passed:=passed+1;
 INSERT INTO public.event_organizers(id,user_id,name,slug) VALUES(org2,b,'P4 Synthetic Biz','p4-synth-biz-copy');
 SELECT entity_id INTO e2 FROM public.event_organizers WHERE id=org2;
 IF e2 IS NULL OR e2=e OR (SELECT slug FROM public.entities WHERE id=e2)<>'o-'||org2::text THEN RAISE EXCEPTION 'name-based merge'; END IF; passed:=passed+1;

 -- 4. Linked owner mismatch and missing profile are quarantined, not mapped.
 INSERT INTO public.businesses(id,name,slug,category,owner_id) VALUES(biz2,'P4 Biz Two','p4-synth-biz-two','restaurants',b);
 INSERT INTO public.event_organizers(id,user_id,business_id,name,slug) VALUES(org3,a,biz2,'P4 Org Mismatch','p4-synth-org-mm');
 IF (SELECT entity_id FROM public.event_organizers WHERE id=org3) IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.entity_mapping_exceptions WHERE facet_id=org3 AND reason='linked_owner_mismatch' AND resolved_at IS NULL) THEN RAISE EXCEPTION 'mismatch not quarantined'; END IF; passed:=passed+1;
 INSERT INTO public.event_organizers(id,user_id,name,slug) VALUES(orgx,ghost,'P4 Ghost','p4-synth-ghost');
 IF (SELECT entity_id FROM public.event_organizers WHERE id=orgx) IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.entity_mapping_exceptions WHERE facet_id=orgx AND reason='owner_profile_missing') THEN RAISE EXCEPTION 'ghost not quarantined'; END IF; passed:=passed+1;
 INSERT INTO public.businesses(id,name,slug,category) VALUES(biz3,'P4 Unowned','p4-synth-unowned','restaurants');
 IF (SELECT entity_id FROM public.businesses WHERE id=biz3) IS NOT NULL OR NOT EXISTS(SELECT 1 FROM public.entity_mapping_exceptions WHERE facet_id=biz3 AND reason='null_owner') THEN RAISE EXCEPTION 'null owner not quarantined'; END IF; passed:=passed+1;

 -- 5. Backfill rerun is idempotent (no new mappings for already-mapped rows).
 SELECT jsonb_build_object('e',(SELECT count(*) FROM public.entities),'m',(SELECT count(*) FROM public.entity_members),'r',(SELECT count(*) FROM public.entity_member_role_bindings),'g',(SELECT count(*) FROM public.entity_member_grants)) INTO snap;
 ok:=private.entity_backfill_v1();
 IF (ok->>'mapped')::int<>0 OR snap<>jsonb_build_object('e',(SELECT count(*) FROM public.entities),'m',(SELECT count(*) FROM public.entity_members),'r',(SELECT count(*) FROM public.entity_member_role_bindings),'g',(SELECT count(*) FROM public.entity_member_grants)) THEN RAISE EXCEPTION 'backfill not idempotent %',ok; END IF; passed:=passed+1;

 -- 6. Facet separation: B as organizer analyst + business owner shape on shared entity (synthetic governed insert).
 PERFORM set_config('app.entity_sync','on',true);
 INSERT INTO public.entity_members(entity_id,user_id) VALUES(e,b) RETURNING id INTO mid_b;
 INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind) VALUES(mid_b,e,'organizer',org,'analyst','governed_assignment') RETURNING id INTO bnd;
 INSERT INTO public.entity_member_grants(member_id,binding_id,capability,facet_kind,facet_id,source_kind) VALUES(mid_b,bnd,'events.analytics.read','organizer',org,'role_binding');
 INSERT INTO public.entity_member_grants(member_id,capability,facet_kind,facet_id,source_kind) VALUES(mid_b,'events.export','organizer',org,'exception');
 denied:=false; BEGIN INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind) VALUES(mid_b,e,'business',biz2,'analyst','governed_assignment'); EXCEPTION WHEN SQLSTATE '23514' THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'cross-entity facet binding'; END IF; passed:=passed+1;
 denied:=false; BEGIN INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind) VALUES(mid_b,e,'organizer',org,'admin','governed_assignment'); EXCEPTION WHEN unique_violation THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'second binding same facet'; END IF; passed:=passed+1;
 denied:=false; BEGIN INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind) VALUES(mid_b,e,'business',biz,'owner','governed_assignment'); EXCEPTION WHEN check_violation THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'non-canonical owner binding'; END IF; passed:=passed+1;
 denied:=false; BEGIN UPDATE public.entity_member_role_bindings SET role_template='admin' WHERE id=bnd; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'binding mutated'; END IF; passed:=passed+1;
 PERFORM set_config('app.entity_sync','',true);

 -- 7. Browser roles: read own only; every write denied; entity_id not client-writable; hint is not authority.
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated','aal','aal1')::text,true); SET LOCAL ROLE authenticated;
 IF (SELECT count(*) FROM public.entity_members)<>3 OR EXISTS(SELECT 1 FROM public.entity_members WHERE user_id<>b) THEN RAISE EXCEPTION 'member read scope'; END IF; passed:=passed+1;
 IF EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE facet_kind='business' AND facet_id=biz) THEN RAISE EXCEPTION 'cross-facet binding leak'; END IF; passed:=passed+1;
 IF public.account_pro_hint_v1() IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'hint'; END IF; passed:=passed+1;
 FOREACH t IN ARRAY ARRAY[
  format('INSERT INTO public.entity_members(entity_id,user_id) VALUES(%L,%L)',e,b),
  format('UPDATE public.entity_members SET state=''active'' WHERE id=%L',mid_b),
  format('DELETE FROM public.entity_member_grants WHERE member_id=%L',mid_b),
  'TRUNCATE public.entities',
  format('INSERT INTO public.entity_member_role_bindings(member_id,entity_id,facet_kind,facet_id,role_template,source_kind) VALUES(%L,%L,''business'',%L,''admin'',''governed_assignment'')',mid_b,e,biz),
  format('SELECT private.entity_ensure_owner(%L,''business'',%L,%L)',e,biz,b),
  format('UPDATE public.businesses SET entity_id=NULL WHERE id=%L',biz2),
  format('UPDATE public.event_organizers SET entity_id=%L WHERE id=%L',e,org2)] LOOP
  denied:=false; BEGIN EXECUTE t; GET DIAGNOSTICS n=ROW_COUNT; IF n=0 AND t LIKE 'UPDATE public.%' THEN denied:=true; END IF; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Allowed: %',t; END IF; passed:=passed+1;
 END LOOP;
 RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
 PERFORM set_config('request.jwt.claims','{"role":"anon"}',true); SET LOCAL ROLE anon;
 denied:=false; BEGIN PERFORM 1 FROM public.entities; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'anon read'; END IF; passed:=passed+1;
 RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
 denied:=false; BEGIN UPDATE public.businesses SET entity_id=NULL WHERE id=biz; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'server entity_id change outside sync'; END IF; passed:=passed+1;

 -- 8. Shared-entity business-only transfer is refused (fail closed); organizer relink refused.
 PERFORM set_config('app.bypass_business_guard','on',true);
 denied:=false; BEGIN UPDATE public.businesses SET owner_id=b WHERE id=biz; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
 IF NOT denied OR (SELECT owner_id FROM public.businesses WHERE id=biz)<>a THEN RAISE EXCEPTION 'partial shared transfer'; END IF; passed:=passed+1;
 denied:=false; BEGIN UPDATE public.event_organizers SET user_id=b WHERE id=org; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'partial shared organizer transfer'; END IF; passed:=passed+1;
 denied:=false; BEGIN UPDATE public.event_organizers SET business_id=NULL WHERE id=org; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'organizer relink'; END IF; passed:=passed+1;

 -- 9. Explicit multi-facet transfer A->B: A loses ownership-sourced access; B's independent exception grant survives
 --    but B's lesser organizer binding is superseded by canonical ownership; old owner retains nothing.
 PERFORM set_config('app.entity_transfer_facets','business,organizer',true);
 UPDATE public.businesses SET owner_id=b WHERE id=biz;
 UPDATE public.event_organizers SET user_id=b WHERE id=org;
 PERFORM set_config('app.entity_transfer_facets','',true);
 IF EXISTS(SELECT 1 FROM public.entity_members WHERE id=mid_a AND state<>'revoked') OR EXISTS(SELECT 1 FROM public.entity_member_grants WHERE member_id=mid_a AND state='active') OR EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE member_id=mid_a AND state='active') THEN RAISE EXCEPTION 'old owner retained access'; END IF; passed:=passed+1;
 IF (SELECT count(*) FROM public.entity_member_role_bindings WHERE member_id=mid_b AND state='active' AND role_template='owner')<>2 THEN RAISE EXCEPTION 'new owner bindings'; END IF; passed:=passed+1;
 IF EXISTS(SELECT 1 FROM public.entity_member_grants WHERE binding_id=bnd AND state='active') THEN RAISE EXCEPTION 'superseded analyst grant active'; END IF; passed:=passed+1;
 IF NOT EXISTS(SELECT 1 FROM public.entity_member_grants WHERE member_id=mid_b AND source_kind='exception' AND state='active') THEN RAISE EXCEPTION 'independent grant erased'; END IF; passed:=passed+1;
 IF (SELECT count(*) FROM public.entity_mapping_journal WHERE entity_id=e AND action='owner_synced')<>2 THEN RAISE EXCEPTION 'journal'; END IF; passed:=passed+1;
 denied:=false; PERFORM set_config('app.entity_sync','on',true); BEGIN UPDATE public.entity_member_role_bindings SET state='active' WHERE member_id=mid_a; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END; PERFORM set_config('app.entity_sync','',true);
 IF NOT denied THEN RAISE EXCEPTION 'revoked binding reactivated'; END IF; passed:=passed+1;

 -- 10. Standalone organizer transfer B->A revokes B member on that entity entirely, incl. event assignments.
 INSERT INTO public.events(id,title,slug,starts_at,organizer_id) VALUES(ev,'P4 Synthetic Event','p4-synth-event',now()+interval '30 days',org2);
 PERFORM set_config('app.entity_sync','on',true);
 INSERT INTO public.event_assignments(event_id,user_id,capability,expires_at) VALUES(ev,b,'events.edit',now()+interval '1 day');
 PERFORM set_config('app.entity_sync','',true);
 UPDATE public.event_organizers SET user_id=a WHERE id=org2;
 IF EXISTS(SELECT 1 FROM public.entity_members WHERE entity_id=e2 AND user_id=b AND state<>'revoked') OR EXISTS(SELECT 1 FROM public.event_assignments WHERE event_id=ev AND user_id=b AND revoked_at IS NULL) THEN RAISE EXCEPTION 'standalone transfer revocation'; END IF; passed:=passed+1;
 IF NOT EXISTS(SELECT 1 FROM public.entity_members WHERE entity_id=e2 AND user_id=a AND state='active') THEN RAISE EXCEPTION 'standalone new owner'; END IF; passed:=passed+1;

 -- 11. Owner cleared quarantines the entity; facet deletion revokes bindings.
 PERFORM set_config('app.bypass_business_guard','on',true);
 UPDATE public.businesses SET owner_id=NULL WHERE id=biz2;
 IF (SELECT migration_state FROM public.entities e3 JOIN public.businesses x ON x.entity_id=e3.id WHERE x.id=biz2)<>'quarantined' OR EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE facet_id=biz2 AND state='active') THEN RAISE EXCEPTION 'owner cleared'; END IF; passed:=passed+1;
 DELETE FROM public.event_organizers WHERE id=org2;
 IF EXISTS(SELECT 1 FROM public.entity_member_role_bindings WHERE facet_id=org2 AND state='active') THEN RAISE EXCEPTION 'deleted facet binding active'; END IF; passed:=passed+1;
 PERFORM set_config('app.bypass_business_guard','',true);

 RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE=format('M4_ENTITY_REGISTRY_ROLLBACK: %s passed, 0 failed',passed);
END $probe$;
