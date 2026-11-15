-- STAGING ONLY. Execute via database data-query tool after exact-origin preflight.
-- Real isolated PostgreSQL + synthetic request claims, NOT provider MFA E2E.
-- Never modifies auth.users/sessions/factors. Deliberate final exception rolls
-- back synthetic approvals, role-local settings and all statement effects.
DO $review$
DECLARE
 actor uuid; sid uuid; c jsonb; base jsonb; cases jsonb; label text;
 passed integer:=0; denied boolean; fresh boolean; report text:='';
 fixture uuid:='b3100000-0000-4000-8000-000000000001';
BEGIN
 IF (SELECT count(*) FROM auth.users)<>1 OR (SELECT count(*) FROM auth.sessions)<>1 OR (SELECT count(*) FROM auth.mfa_factors)<>0 THEN
   RAISE EXCEPTION 'Unexpected retained Auth baseline';
 END IF;
 SELECT s.user_id,s.id INTO actor,sid FROM auth.sessions s;
 IF EXISTS(SELECT 1 FROM public.account_step_up_approvals_v1 WHERE id=fixture) THEN RAISE EXCEPTION 'Fixture collision'; END IF;
 INSERT INTO public.account_step_up_approvals_v1(id,user_id,session_id,action,target,expires_at)
 VALUES(fixture,actor,sid,'admin_review_synthetic','{"id":"synthetic"}',now()+interval '2 minutes');
 base:=jsonb_build_object('sub',actor,'role','authenticated','session_id',sid,'aal','aal2','amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',floor(extract(epoch FROM now())))));
 cases:=jsonb_build_array(
 jsonb_build_object('label','missing aal','claims',base-'aal'),
 jsonb_build_object('label','null aal','claims',base||'{"aal":null}'),
 jsonb_build_object('label','malformed aal','claims',base||'{"aal":{}}'),
 jsonb_build_object('label','lower aal','claims',base||'{"aal":"aal1"}'),
 jsonb_build_object('label','missing amr','claims',base-'amr'),
 jsonb_build_object('label','null amr','claims',base||'{"amr":null}'),
 jsonb_build_object('label','malformed amr','claims',base||'{"amr":{}}'),
 jsonb_build_object('label','null timestamp','claims',base||'{"amr":[{"method":"totp","timestamp":null}]}'),
 jsonb_build_object('label','malformed timestamp','claims',base||'{"amr":[{"method":"totp","timestamp":"bad"}]}'),
 jsonb_build_object('label','string timestamp','claims',base||jsonb_build_object('amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',extract(epoch FROM now())::bigint::text)))),
 jsonb_build_object('label','stale timestamp','claims',base||jsonb_build_object('amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',floor(extract(epoch FROM now()))-601)))),
 jsonb_build_object('label','future timestamp','claims',base||jsonb_build_object('amr',jsonb_build_array(jsonb_build_object('method','totp','timestamp',floor(extract(epoch FROM now()))+60)))),
 jsonb_build_object('label','missing session','claims',base-'session_id'),
 jsonb_build_object('label','null session','claims',base||'{"session_id":null}'),
 jsonb_build_object('label','malformed session','claims',base||'{"session_id":"not-a-uuid"}'),
 jsonb_build_object('label','structured session','claims',base||'{"session_id":{}}'),
 jsonb_build_object('label','cross session','claims',base||'{"session_id":"b3100000-0000-4000-8000-000000000099"}'),
 jsonb_build_object('label','apparently fresh claims without actual factor','claims',base));
 FOR c IN SELECT value FROM jsonb_array_elements(cases) LOOP
   label:=c->>'label';
   PERFORM set_config('request.jwt.claims',(c->'claims')::text,true);
   SET LOCAL ROLE authenticated;
   SELECT public.account_security_fresh_v1() INTO fresh;
   IF fresh IS DISTINCT FROM FALSE THEN RAISE EXCEPTION 'Predicate did not return false: %',label; END IF;
   denied:=false;
   BEGIN PERFORM public.account_security_require_v1(); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
   IF NOT denied THEN RAISE EXCEPTION 'Enforcement bypass: %',label; END IF;
   RESET ROLE;
   passed:=passed+2; report:=report||label||': boolean false + 42501; ';
 END LOOP;
 PERFORM set_config('request.jwt.claims',base::text,true);
 SET LOCAL ROLE authenticated;
 denied:=false;
 BEGIN PERFORM public.account_security_consume_v1('admin_wrong_action','{"id":"synthetic"}'); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Wrong action permitted'; END IF;
 passed:=passed+1;
 PERFORM set_config('request.jwt.claims',(base||'{"session_id":"b3100000-0000-4000-8000-000000000099"}')::text,true);
 denied:=false;
 BEGIN PERFORM public.account_security_consume_v1('admin_review_synthetic','{"id":"synthetic"}'); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Wrong session permitted'; END IF;
 passed:=passed+1;
 RESET ROLE;
 IF EXISTS(SELECT 1 FROM public.account_step_up_approvals_v1 WHERE id=fixture AND consumed_at IS NOT NULL) THEN RAISE EXCEPTION 'Fixture consumed'; END IF;
 passed:=passed+1;
 RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE=format('M3_REVIEW_ROLLBACK: %s passed, 0 failed. %s Cross-action/session denied at assurance boundary (no real factor); exact lookup branch separately synthetic-local tested. No provider MFA E2E.',passed,report);
END $review$;