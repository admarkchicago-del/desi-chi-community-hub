-- Prompt 5 LOCAL disposable-PostgreSQL functional harness (stub auth/assurance; rollback at end).
\set ON_ERROR_STOP 1
BEGIN;
CREATE TEMP TABLE r(n serial, ok boolean, name text);
CREATE FUNCTION pg_temp.t(_ok boolean,_name text) RETURNS void LANGUAGE sql AS $$ INSERT INTO r(ok,name) VALUES(coalesce(_ok,false),_name) $$;
CREATE FUNCTION pg_temp.as_(_u uuid,_fresh boolean DEFAULT false,_extra jsonb DEFAULT '{}') RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  PERFORM set_config('request.jwt.claims',(jsonb_build_object('sub',_u,'role','authenticated','session_id','00000000-0000-4000-8000-'||right(replace(_u::text,'-',''),12))||_extra)::text,true);
  PERFORM set_config('test.session_valid','on',true); PERFORM set_config('test.fresh',CASE WHEN _fresh THEN 'on' ELSE 'off' END,true); END $$;
CREATE FUNCTION pg_temp.err(_sql text) RETURNS text LANGUAGE plpgsql AS $$ BEGIN EXECUTE _sql; RETURN 'ok'; EXCEPTION WHEN others THEN RETURN SQLSTATE||':'||SQLERRM; END $$;
CREATE FUNCTION pg_temp.tok(_inv uuid) RETURNS text LANGUAGE sql AS $$ SELECT token FROM private.identity_invite_test_sink WHERE invitation_id=_inv $$;
CREATE FUNCTION pg_temp.dec(_c text,_k text,_s uuid) RETURNS text LANGUAGE sql AS $$ SELECT public.identity_decision_v1(_c,_k,_s)->>'reason' $$;


DO $$ DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); e uuid:=gen_random_uuid();
  f uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); biz uuid:=gen_random_uuid(); org uuid:=gen_random_uuid(); biz2 uuid:=gen_random_uuid(); ev uuid:=gen_random_uuid();
  ent uuid; ent2 uuid; i1 uuid; i2 uuid; i3 uuid; i4 uuid; i5 uuid; i6 uuid; mb uuid; md uuid; j jsonb; v bigint; tgt jsonb; BEGIN
  INSERT INTO auth.users(id,email,email_confirmed_at) SELECT u,lower(n)||'@example.test',now() FROM (VALUES(a,'A'),(b,'B'),(c,'C'),(e,'E'),(f,'F'),(s,'S')) t(u,n);
  INSERT INTO auth.users(id,email) VALUES(d,'d@example.test');
  INSERT INTO public.profiles(user_id,display_name) SELECT id,upper(left(email,1)) FROM auth.users;
  INSERT INTO public.user_roles VALUES(s,'admin');
  INSERT INTO public.businesses(id,name,slug,category,owner_id) VALUES(biz,'Biz','biz','x',a),(biz2,'Other','other','x',c);
  INSERT INTO public.event_organizers(id,user_id,business_id,name,slug) VALUES(org,a,biz,'Org','org');
  INSERT INTO public.events(id,title,slug,starts_at,organizer_id) VALUES(ev,'Ev','ev',now()+interval '1 day',org);
  SELECT entity_id INTO ent FROM public.businesses WHERE id=biz; SELECT entity_id INTO ent2 FROM public.businesses WHERE id=biz2;
  PERFORM pg_temp.t((SELECT entity_id FROM public.event_organizers WHERE id=org)=ent,'S01 shared entity for linked organizer');

  PERFORM pg_temp.as_(a); PERFORM pg_temp.t(pg_temp.dec('business.profile.edit','business',biz)='launch_disabled','D01 launch flag off denies (activation off)');
  UPDATE private.identity_launch_flags SET enabled=true;  -- rolled back
  PERFORM pg_temp.t(pg_temp.dec('business.profile.edit','business',biz)='allow','D02 owner allowed profile edit');
  PERFORM pg_temp.t(pg_temp.dec('team.invite','business',biz)='assurance_required','D03 team.invite needs fresh assurance');
  PERFORM pg_temp.t(pg_temp.dec('billing.manage','business',biz)='entitlement_unverified','D04 entitlement-gated denied');
  PERFORM pg_temp.t(pg_temp.dec('events.edit','event',ev)='allow','D05 organizer owner covers event scope');
  PERFORM pg_temp.t(pg_temp.dec('nope.cap','business',biz)='unknown_capability_or_scope','D06 unknown capability denied');
  PERFORM pg_temp.t(pg_temp.dec('business.profile.edit','organizer',org)='unknown_capability_or_scope','D07 wrong facet kind denied');

  PERFORM pg_temp.as_(a,true);
  i1:=public.identity_invite_create_v1('business',biz,'admin','b@example.test');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_invite_create_v1(%L,%L,%L,%L)','business',biz,'analyst','real.person@gmail.com')) LIKE '22023%','I01 non-synthetic recipient rejected');
  PERFORM pg_temp.t((SELECT length(token_hash)=32 AND NOT EXISTS(SELECT 1 FROM public.entity_invitations WHERE convert_to(pg_temp.tok(i1),'UTF8')=token_hash) FROM public.entity_invitations WHERE id=i1),'I02 only token hash stored');
  PERFORM pg_temp.as_(c); PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_invite_accept_v1(%L)',pg_temp.tok(i1))) LIKE '42501%','I03 forwarded token denied for wrong human');
  PERFORM pg_temp.as_(b); j:=public.identity_invite_accept_v1(pg_temp.tok(i1)); PERFORM pg_temp.t((j->>'accepted')::boolean,'I04 verified recipient accepts');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_invite_accept_v1(%L)',pg_temp.tok(i1))) LIKE '42501%','I05 replay denied');
  PERFORM pg_temp.t(pg_temp.dec('jobs.applicants.read','business',biz)='allow' AND pg_temp.dec('billing.read','business',biz)='no_grant','R01 admin template caps (no billing)');
  PERFORM pg_temp.t(pg_temp.dec('events.edit','organizer',org)='no_grant','R02 business admin has no organizer authority (facet isolation)');
  PERFORM pg_temp.t(pg_temp.dec('business.profile.edit','business',biz2)='no_grant','R03 cross-entity denied');
  PERFORM pg_temp.as_(b,true);
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_invite_create_v1(%L,%L,%L,%L)','business',biz,'billing_manager','x1@example.test')) LIKE '42501%delegation%','C01 admin cannot assign billing manager');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_invite_create_v1(%L,%L,%L,%L)','business',biz,'admin','x2@example.test')) LIKE '42501%delegation%','C02 admin cannot assign admin');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_invite_create_v1(%L,%L,%L,%L)','organizer',org,'analyst','x3@example.test')) LIKE '42501%','C03 admin cannot invite on other facet');
  i2:=public.identity_invite_create_v1('business',biz,'content_editor','d@example.test');
  PERFORM pg_temp.as_(d); PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_invite_accept_v1(%L)',pg_temp.tok(i2))) LIKE '42501%','I06 unverified recipient email denied');
  UPDATE auth.users SET email_confirmed_at=now() WHERE id=d;
  PERFORM pg_temp.t((public.identity_invite_accept_v1(pg_temp.tok(i2))->>'accepted')::boolean,'I07 accept after verification');
  SELECT m.id INTO md FROM public.entity_members m WHERE m.user_id=d AND m.entity_id=ent; SELECT m.id INTO mb FROM public.entity_members m WHERE m.user_id=b AND m.entity_id=ent;
  PERFORM pg_temp.as_(b,true);
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_member_role_change_v1(%L,%L,%L,%L)',(SELECT id FROM public.entity_members WHERE user_id=a AND entity_id=ent),'business',biz,'analyst')) LIKE '42501%','C04 admin cannot change owner');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_member_role_change_v1(%L,%L,%L,%L)',md,'business',biz,'admin')) LIKE '42501%','C05 admin cannot promote to admin');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_member_role_change_v1(%L,%L,%L,%L)',mb,'business',biz,'content_editor')) LIKE '42501%','C06 cannot change own role');
  PERFORM public.identity_member_role_change_v1(md,'business',biz,'analyst');
  PERFORM pg_temp.as_(d); PERFORM pg_temp.t(pg_temp.dec('analytics.read_aggregate','business',biz)='allow' AND pg_temp.dec('business.profile.edit','business',biz)='no_grant','C07 role change applied (analyst)');
  j:=public.identity_bootstrap_v1();
  PERFORM pg_temp.t(jsonb_array_length(j->'workspaces')=2 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(j->'actors') x WHERE x->>'kind'='entity'),'B01 analyst bootstrap: workspace, no entity actor');
  PERFORM pg_temp.as_(d,false,'{"app_metadata":{"role":"admin","roles":["owner"]},"user_role":"owner"}');
  PERFORM pg_temp.t(pg_temp.dec('business.profile.edit','business',biz)='no_grant','J01 stale/forged JWT role metadata ignored');
  PERFORM pg_temp.as_(b); j:=public.identity_bootstrap_v1();
  PERFORM pg_temp.t(EXISTS(SELECT 1 FROM jsonb_array_elements(j->'actors') x WHERE x->>'kind'='entity') AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(j->'workspaces') w WHERE w->>'kind'='organizer'),'B02 admin bootstrap: entity actor, no organizer workspace');
  PERFORM pg_temp.t(pg_temp.err('SELECT public.identity_roster_v1(''business'','''||biz||''')')='ok','O01 admin roster allowed');
  PERFORM pg_temp.as_(d); PERFORM pg_temp.t(pg_temp.err('SELECT public.identity_roster_v1(''business'','''||biz||''')') LIKE '42501%','O02 analyst roster denied');
  -- revocation within the same signed-in session
  PERFORM pg_temp.as_(a,true); PERFORM public.identity_member_revoke_v1(md,'business',biz);
  PERFORM pg_temp.as_(d); PERFORM pg_temp.t(pg_temp.dec('analytics.read_aggregate','business',biz)='no_grant' AND jsonb_array_length(public.identity_bootstrap_v1()->'workspaces')=1,'V01 revocation effective in same session');
  -- issuer recheck: B issues, B loses authority, recipient denied
  PERFORM pg_temp.as_(b,true); i3:=public.identity_invite_create_v1('business',biz,'analyst','e@example.test');
  PERFORM pg_temp.as_(a,true); PERFORM public.identity_member_revoke_v1(mb,'business',biz);
  PERFORM pg_temp.as_(e); PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_invite_accept_v1(%L)',pg_temp.tok(i3))) LIKE '42501%issuer%','I08 issuer authority rechecked on accept');
  -- expiry and revoke
  PERFORM pg_temp.as_(a,true); i4:=public.identity_invite_create_v1('business',biz,'analyst','c@example.test'); i5:=public.identity_invite_create_v1('business',biz,'ad_manager','f@example.test');
  PERFORM set_config('app.entity_sync','on',true); UPDATE public.entity_invitations SET expires_at=now()-interval '1 second' WHERE id=i4; PERFORM set_config('app.entity_sync','',true);
  PERFORM pg_temp.as_(c); j:=public.identity_invite_accept_v1(pg_temp.tok(i4)); PERFORM pg_temp.t(j->>'reason'='expired' AND (SELECT state FROM public.entity_invitations WHERE id=i4)='expired','I09 expired invite marked, not accepted');
  PERFORM pg_temp.as_(a,true); PERFORM public.identity_invite_revoke_v1(i5);
  PERFORM pg_temp.as_(f); PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_invite_accept_v1(%L)',pg_temp.tok(i5))) LIKE '42501%','I10 revoked invite denied');
  -- event assignment (door staff), explicit window
  PERFORM pg_temp.as_(a,true); i6:=public.identity_invite_create_v1('organizer',org,'door_staff','e@example.test',ev,now()-interval '1 minute',now()+interval '1 hour');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.identity_invite_create_v1(%L,%L,%L,%L)','organizer',org,'door_staff','f@example.test')) LIKE '22023%','E01 event role requires event + window');
  PERFORM pg_temp.as_(e); PERFORM public.identity_invite_accept_v1(pg_temp.tok(i6));
  PERFORM pg_temp.t(pg_temp.dec('checkin.redeem','event',ev)='allow' AND pg_temp.dec('events.edit','event',ev)='no_grant' AND pg_temp.dec('events.read','organizer',org)='no_grant','E02 door staff: check-in only, event-limited');
  PERFORM pg_temp.t(NOT EXISTS(SELECT 1 FROM public.entity_members WHERE user_id=e AND state='active'),'E03 door staff needs no entity membership');
  -- actors
  PERFORM pg_temp.t((SELECT count(*) FROM public.actor_public_v1(ARRAY[(SELECT id FROM public.actors WHERE entity_id=ent),gen_random_uuid()]))=1,'A01 public projection: real actor only, forged id empty');
  -- account status
  UPDATE auth.users SET banned_until=now()+interval '1 hour' WHERE id=e;
  PERFORM pg_temp.as_(e); PERFORM pg_temp.t(pg_temp.err('SELECT public.identity_bootstrap_v1()') LIKE '42501%','G01 suspended account denied at gate');
  PERFORM set_config('test.session_valid','off',true); PERFORM pg_temp.t(pg_temp.err('SELECT public.identity_my_access_v1()') LIKE '42501%','G02 revoked session denied');
  UPDATE auth.users SET banned_until=NULL WHERE id=e;

  -- ===== staff transfer =====
  PERFORM pg_temp.as_(a,true); i3:=public.identity_invite_create_v1('business',biz,'analyst','pending@example.test');
  PERFORM pg_temp.as_(b,false); -- reinstate B as admin via fresh invite from A to preserve independent authority
  PERFORM pg_temp.as_(a,true); i2:=public.identity_invite_create_v1('business',biz,'admin','b@example.test'); PERFORM pg_temp.as_(b); PERFORM public.identity_invite_accept_v1(pg_temp.tok(i2));
  SELECT ownership_version INTO v FROM public.entities WHERE id=ent;
  tgt:=jsonb_build_object('_entity_id',ent,'_business_id',biz,'_organizer_id',org,'_expected_owner_id',a,'_expected_version',v,'_new_owner_id',f,'_reason','synthetic governed transfer');
  PERFORM pg_temp.as_(s,true);
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.entity_transfer_v1(%L,%L,%L,%L,%s,%L,%L)',ent,biz,org,a,v,f,'synthetic governed transfer')) LIKE '42501%approval%','T01 no approval -> denied');
  INSERT INTO public.account_step_up_approvals_v1(user_id,session_id,action,target,expires_at) VALUES(s,('00000000-0000-4000-8000-'||right(replace(s::text,'-',''),12))::uuid,'entity_transfer_v1',tgt||'{"_new_owner_id":"00000000-0000-0000-0000-000000000001"}',now()+interval '2 minutes');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.entity_transfer_v1(%L,%L,%L,%L,%s,%L,%L)',ent,biz,org,a,v,f,'synthetic governed transfer')) LIKE '42501%','T02 approval for different target denied');
  INSERT INTO public.account_step_up_approvals_v1(user_id,session_id,action,target,expires_at) VALUES(s,('00000000-0000-4000-8000-'||right(replace(s::text,'-',''),12))::uuid,'entity_transfer_v1',tgt||jsonb_build_object('_expected_version',v-1),now()+interval '2 minutes');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.entity_transfer_v1(%L,%L,%L,%L,%s,%L,%L)',ent,biz,org,a,v-1,f,'synthetic governed transfer')) LIKE 'P0409%' AND (SELECT owner_id FROM public.businesses WHERE id=biz)=a,'T03 stale version rejected, no writes');
  PERFORM pg_temp.as_(s,false); PERFORM pg_temp.t(pg_temp.err(format('SELECT public.entity_transfer_v1(%L,%L,%L,%L,%s,%L,%L)',ent,biz,org,a,v,f,'synthetic governed transfer')) LIKE '42501%','T04 non-fresh staff denied');
  PERFORM pg_temp.as_(b,true); PERFORM pg_temp.t(pg_temp.err(format('SELECT public.entity_transfer_v1(%L,%L,%L,%L,%s,%L,%L)',ent,biz,org,a,v,f,'synthetic governed transfer')) LIKE '42501%','T05 non-staff denied');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT private.entity_transfer_core(NULL,%L,%L,NULL,%L,%s,%L,%L)',ent,biz,a,v,f,'synthetic governed transfer')) LIKE '22023%','T06 partial (missing organizer) rejected');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT private.entity_transfer_core(NULL,%L,%L,%L,%L,%s,%L,%L)',ent,biz2,org,a,v,f,'synthetic governed transfer')) LIKE 'P0409%','T07 foreign facet rejected');
  PERFORM pg_temp.t(pg_temp.err(format('UPDATE public.businesses SET owner_id=%L WHERE id=%L',f,biz)) LIKE '42501%multi-facet%','T08 business-only transfer of shared entity still blocked');
  INSERT INTO public.account_step_up_approvals_v1(user_id,session_id,action,target,expires_at) VALUES(s,('00000000-0000-4000-8000-'||right(replace(s::text,'-',''),12))::uuid,'entity_transfer_v1',tgt,now()+interval '2 minutes');
  PERFORM pg_temp.as_(s,true); j:=public.entity_transfer_v1(ent,biz,org,a,v,f,'synthetic governed transfer');
  PERFORM pg_temp.t((SELECT owner_id FROM public.businesses WHERE id=biz)=f AND (SELECT user_id FROM public.event_organizers WHERE id=org)=f,'T09 both canonical owners transferred');
  PERFORM pg_temp.t((SELECT count(*) FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id WHERE m.user_id=f AND r.role_template='owner' AND r.state='active')=2
     AND NOT EXISTS(SELECT 1 FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id WHERE m.user_id=a AND r.state='active'),'T10 owner bindings reconciled');
  PERFORM pg_temp.t(EXISTS(SELECT 1 FROM public.entity_member_role_bindings r WHERE r.member_id=mb AND r.role_template='admin' AND r.state='active'),'T11 independent admin binding preserved');
  PERFORM pg_temp.t((SELECT state FROM public.entity_invitations WHERE id=i3)='revoked' AND (j->>'revoked_invitations')::int>=1,'T12 former-owner pending invites revoked');
  PERFORM pg_temp.t((SELECT count(*) FROM public.event_assignments WHERE event_id=ev AND revoked_at IS NULL)=0,'T13 former-owner-issued assignments revoked');
  PERFORM pg_temp.t((SELECT ownership_version FROM public.entities WHERE id=ent)=v+2 AND EXISTS(SELECT 1 FROM public.identity_audit_log WHERE action='entity_ownership_transferred' AND actor_id=s AND detail->>'previous_owner_id'=a::text AND detail->>'new_owner_id'=f::text)
     AND EXISTS(SELECT 1 FROM public.admin_audit_log WHERE action='entity_ownership_transferred' AND actor_id=s),'T14 version bumped and audited (actor/scope/old/new)');
  PERFORM pg_temp.t(pg_temp.err(format('SELECT public.entity_transfer_v1(%L,%L,%L,%L,%s,%L,%L)',ent,biz,org,a,v,f,'synthetic governed transfer')) LIKE '42501%','T15 approval replay denied');
  PERFORM pg_temp.as_(a); PERFORM pg_temp.t(pg_temp.dec('business.profile.edit','business',biz)='no_grant','T16 former owner loses authority in same session');
  PERFORM pg_temp.as_(f); PERFORM pg_temp.t(pg_temp.dec('events.cancel','organizer',org)='allow','T17 new owner holds organizer authority');
  -- manifest
  PERFORM pg_temp.t((public.identity_capability_manifest_v1()->'templates'->'admin:business') @> '["team.invite"]' AND NOT (public.identity_capability_manifest_v1()->'templates'->'admin:business') @> '["billing.read"]','M01 manifest machine-readable');
END $$;
SELECT count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed, string_agg(name,'; ') FILTER (WHERE NOT ok) AS failures FROM r;
ROLLBACK;
-- Privilege checks (separate; browser roles)
BEGIN; SET LOCAL ROLE anon; SELECT 'anon_bootstrap', (SELECT has_function_privilege('anon','public.identity_bootstrap_v1()','EXECUTE')); ROLLBACK;
SELECT has_function_privilege('authenticated','private.identity_decide(uuid,text,text,uuid)','EXECUTE') AS auth_private_exec,
       has_schema_privilege('authenticated','private','USAGE') AS auth_private_usage,
       has_table_privilege('authenticated','public.entity_invitations','SELECT') AS auth_inv_select,
       has_table_privilege('authenticated','public.actors','SELECT') AS auth_actor_select,
       has_function_privilege('anon','public.actor_public_v1(uuid[])','EXECUTE') AS anon_actor_public;
