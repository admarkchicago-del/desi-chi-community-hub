-- STAGING ONLY. Actual PostgreSQL roles/ACL/RLS/native triggers with synthetic LOW-assurance claims.
-- Never writes managed Auth; higher-assurance positive staff paths are local synthetic tests only.
-- Final report exception rolls every fixture back.
DO $probe$
DECLARE actor uuid; staff boolean; lst uuid; foreign_lst uuid; emp uuid; foreign_emp uuid; job uuid; foreign_job uuid; biz uuid; clm uuid; denied boolean; r jsonb; passed int:=0; fake_session uuid:='b3500000-0000-4000-8000-0000000000aa';
BEGIN
 IF (SELECT count(*) FROM auth.users)<>1 OR EXISTS(SELECT 1 FROM public.user_roles) OR EXISTS(SELECT 1 FROM public.account_step_up_approvals_v1) THEN RAISE EXCEPTION 'Unexpected retained baseline'; END IF;
 SELECT id INTO actor FROM auth.users;
 -- ACL: internal scope/approval tables and private child are server-only.
 FOREACH r IN ARRAY ARRAY['"account_step_up_approvals_v1"','"account_claim_role_scope_v1"','"account_event_import_scope_v1"']::jsonb[] LOOP
  IF has_table_privilege('authenticated','public.'||(r#>>'{}'),'SELECT') OR has_table_privilege('anon','public.'||(r#>>'{}'),'SELECT') OR has_table_privilege('authenticated','public.'||(r#>>'{}'),'TRUNCATE') THEN RAISE EXCEPTION 'Browser role can reach %',r; END IF; passed:=passed+1;
 END LOOP;
 IF has_function_privilege('authenticated','public.account_events_import_row_v1(jsonb)','EXECUTE') OR has_function_privilege('anon','public.account_events_import_row_v1(jsonb)','EXECUTE') THEN RAISE EXCEPTION 'Import child executable by browser'; END IF; passed:=passed+1;
 FOR staff IN SELECT unnest(ARRAY[false,true]) LOOP
  RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
  IF staff THEN INSERT INTO public.user_roles(user_id,role) VALUES(actor,'admin'); END IF;
  INSERT INTO public.classifieds_listings(seller_id,title,category,status,published_at,expires_at,expired_at,renewal_count) VALUES(actor,'M3 synthetic own listing','synthetic','expired',now()-interval '40 days',now()-interval '1 day',now()-interval '1 day',1) RETURNING id INTO lst;
  INSERT INTO public.classifieds_listings(seller_id,title,category,status,published_at,expires_at,expired_at) VALUES(gen_random_uuid(),'M3 synthetic foreign listing','synthetic','expired',now()-interval '40 days',now()-interval '1 day',now()-interval '1 day') RETURNING id INTO foreign_lst;
  INSERT INTO public.employers(owner_id,name,slug) VALUES(actor,'M3 native owner','m3-native-'||gen_random_uuid()) RETURNING id INTO emp;
  INSERT INTO public.employers(owner_id,name,slug) VALUES(NULL,'M3 native foreign','m3-native-'||gen_random_uuid()) RETURNING id INTO foreign_emp;
  INSERT INTO public.jobs(employer_id,title,slug,category_slug,description,type,work_mode,application_method,status,moderation_status,expires_at,renew_count) VALUES(emp,'M3 synthetic own job','m3-native-'||gen_random_uuid(),'engineering','Synthetic renewal-only description','full_time','remote','easy_apply','expired','approved',now()-interval '1 day',1) RETURNING id INTO job;
  INSERT INTO public.jobs(employer_id,title,slug,category_slug,description,type,work_mode,application_method,status,moderation_status,expires_at) VALUES(foreign_emp,'M3 synthetic foreign job','m3-native-'||gen_random_uuid(),'engineering','Synthetic renewal-only description','full_time','remote','easy_apply','expired','approved',now()-interval '1 day') RETURNING id INTO foreign_job;
  INSERT INTO public.businesses(name,slug,category) VALUES('M3 synthetic claim biz','m3-native-'||gen_random_uuid(),'synthetic') RETURNING id INTO biz;
  INSERT INTO public.business_claims(business_id,user_id,full_name,role_at_business,phone,email,status) VALUES(biz,actor,'Synthetic','Owner','0000000000','probe@example.invalid','pending') RETURNING id INTO clm;
  PERFORM set_config('app.bypass_marketplace_guard','prior-m',true); PERFORM set_config('app.jobs_privileged','prior-j',true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','session_id',fake_session,'aal','aal1')::text,true); SET LOCAL ROLE authenticated;
  -- Owner renewals at low assurance, staff or not.
  r:=public.marketplace_renew_listing(lst);
  IF (r->>'ok')::boolean IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Owner listing renewal failed: %',r; END IF; passed:=passed+1;
  PERFORM public.jobs_renew(job,NULL); passed:=passed+1;
  IF current_setting('app.bypass_marketplace_guard',true)<>'prior-m' OR current_setting('app.jobs_privileged',true)<>'prior-j' THEN RAISE EXCEPTION 'Native context leaked'; END IF; passed:=passed+1;
  -- Foreign renewals: nonstaff native denial; staff requires exact approval (unavailable at low assurance).
  denied:=false; BEGIN r:=public.marketplace_renew_listing(foreign_lst); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Foreign listing renewal accepted (staff=%)',staff; END IF; passed:=passed+1;
  denied:=false; BEGIN PERFORM public.jobs_renew(foreign_job,NULL); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; WHEN OTHERS THEN IF SQLERRM='Not authorized for this job' AND NOT staff THEN denied:=true; ELSE RAISE; END IF; END;
  IF NOT denied THEN RAISE EXCEPTION 'Foreign job renewal accepted (staff=%)',staff; END IF; passed:=passed+1;
  -- Direct protected lifecycle edits.
  denied:=false; BEGIN UPDATE public.classifieds_listings SET expires_at=now()+interval '1 year' WHERE id=lst; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  RESET ROLE; IF EXISTS(SELECT 1 FROM public.classifieds_listings WHERE id=lst AND expires_at>now()+interval '200 days') THEN RAISE EXCEPTION 'Direct listing expiry accepted'; END IF; SET LOCAL ROLE authenticated; passed:=passed+1;
  denied:=false; BEGIN INSERT INTO public.user_roles(user_id,role) VALUES(actor,'business_owner'); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Direct business_owner role accepted'; END IF; passed:=passed+1;
  denied:=false; BEGIN INSERT INTO public.account_claim_role_scope_v1 VALUES(actor,fake_session,txid_current(),'admin_claim_approve',biz,clm,actor); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Forged claim scope accepted'; END IF; passed:=passed+1;
  denied:=false; BEGIN PERFORM public.account_events_import_row_v1('{"title":"x","starts_at":"2027-01-01T00:00:00Z","source":"approved_import"}'); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Standalone import child accepted'; END IF; passed:=passed+1;
  -- Low assurance parents deny before any effect.
  denied:=false; BEGIN PERFORM public.admin_claim_approve(clm,NULL,false); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Low assurance claim approval accepted'; END IF; passed:=passed+1;
  denied:=false; BEGIN PERFORM public.admin_transfer_business_ownership(biz,actor,'Synthetic reason',NULL); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Low assurance transfer accepted'; END IF; passed:=passed+1;
  denied:=false; BEGIN PERFORM public.admin_events_import_stage('[{"title":"x","starts_at":"2027-01-01T00:00:00Z"}]','csv'); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Low assurance import accepted'; END IF; passed:=passed+1;
  denied:=false; BEGIN PERFORM public.account_security_approve_v1('admin_claim_approve',jsonb_build_object('_claim_id',clm,'_notes',NULL,'_allow_transfer',false)); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Low assurance approval issued'; END IF; passed:=passed+1;
  RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
  IF NOT EXISTS(SELECT 1 FROM public.classifieds_listings WHERE id=lst AND status='active' AND renewal_count=2 AND expired_at IS NULL AND renewed_at IS NOT NULL) THEN RAISE EXCEPTION 'Listing renewal fields wrong'; END IF; passed:=passed+1;
  IF NOT EXISTS(SELECT 1 FROM public.jobs WHERE id=job AND status='approved' AND renew_count=2 AND expires_at>now()) OR NOT EXISTS(SELECT 1 FROM public.job_moderation_logs WHERE job_id=job AND action='renew') THEN RAISE EXCEPTION 'Job renewal fields wrong'; END IF; passed:=passed+1;
  IF NOT EXISTS(SELECT 1 FROM public.admin_audit_log WHERE record_id=lst::text AND action='marketplace_renew') THEN RAISE EXCEPTION 'Listing renewal audit missing'; END IF; passed:=passed+1;
  IF EXISTS(SELECT 1 FROM public.classifieds_listings WHERE id=foreign_lst AND status<>'expired') OR EXISTS(SELECT 1 FROM public.jobs WHERE id=foreign_job AND status<>'expired') OR EXISTS(SELECT 1 FROM public.businesses WHERE id=biz AND owner_id IS NOT NULL) OR EXISTS(SELECT 1 FROM public.user_roles WHERE role='business_owner') OR EXISTS(SELECT 1 FROM public.business_claims WHERE id=clm AND status<>'pending') THEN RAISE EXCEPTION 'Denied path left effects'; END IF; passed:=passed+1;
  -- Revoked ownership: the former owner can no longer renew natively.
  UPDATE public.employers SET owner_id=NULL WHERE id=emp; UPDATE public.jobs SET status='expired' WHERE id=job;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','session_id',fake_session,'aal','aal1')::text,true); SET LOCAL ROLE authenticated;
  denied:=false; BEGIN PERFORM public.jobs_renew(job,NULL); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; WHEN OTHERS THEN IF SQLERRM='Not authorized for this job' AND NOT staff THEN denied:=true; ELSE RAISE; END IF; END;
  IF NOT denied THEN RAISE EXCEPTION 'Revoked owner renewal accepted (staff=%)',staff; END IF; passed:=passed+1;
  RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
  DELETE FROM public.user_roles WHERE user_id=actor;
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.account_step_up_approvals_v1) OR EXISTS(SELECT 1 FROM public.account_claim_role_scope_v1) OR EXISTS(SELECT 1 FROM public.account_event_import_scope_v1) THEN RAISE EXCEPTION 'Scope rows leaked'; END IF; passed:=passed+1;
 RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE=format('M3_NATIVE_CONTRACTS_ROLLBACK: %s passed, 0 failed; ACL/child privilege, owner renewals member+staff, foreign/revoked/direct/role/scope/low-assurance denials, context restore, no leaked scope. Synthetic low-assurance claims; no managed Auth writes.',passed);
END $probe$;
