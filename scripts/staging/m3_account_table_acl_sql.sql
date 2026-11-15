-- Staging rollback-only ACL harness for account_preferences_v1 / account_privacy_requests_v1 (0025).
-- Uses the retained user's existing session id read-only; fixtures rolled back by final exception.
DO $probe$
DECLARE actor uuid; sid uuid; other uuid:=gen_random_uuid(); r text; p text; t text; denied boolean; passed int:=0; n int;
BEGIN
 IF (SELECT count(*) FROM auth.users)<>1 OR EXISTS(SELECT 1 FROM public.account_preferences_v1) OR EXISTS(SELECT 1 FROM public.account_privacy_requests_v1) THEN RAISE EXCEPTION 'Unexpected baseline'; END IF;
 SELECT user_id,id INTO actor,sid FROM auth.sessions LIMIT 1;
 -- Catalog: exact applied grants.
 FOREACH t IN ARRAY ARRAY['account_preferences_v1','account_privacy_requests_v1'] LOOP
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
   FOREACH p IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
    IF has_table_privilege(r,'public.'||t,p) <> (r='authenticated' AND (p='SELECT' OR (t='account_preferences_v1' AND p IN ('INSERT','UPDATE')))) THEN RAISE EXCEPTION 'Unexpected % % on %',r,p,t; END IF; passed:=passed+1;
   END LOOP; END LOOP;
  IF EXISTS(SELECT 1 FROM pg_class c, aclexplode(c.relacl) a WHERE c.oid=('public.'||t)::regclass AND a.grantee=0) THEN RAISE EXCEPTION 'PUBLIC grant on %',t; END IF; passed:=passed+1;
 END LOOP;
 -- Fixture: another user's rows (as owner role).
 INSERT INTO public.account_privacy_requests_v1(user_id,kind) VALUES(other,'export');
 BEGIN INSERT INTO public.account_preferences_v1(user_id) VALUES(other); EXCEPTION WHEN OTHERS THEN NULL; END;
 -- anon denials
 PERFORM set_config('request.jwt.claims','{"role":"anon"}',true); SET LOCAL ROLE anon;
 denied:=false; BEGIN PERFORM 1 FROM public.account_preferences_v1; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'anon read'; END IF; passed:=passed+1;
 denied:=false; BEGIN TRUNCATE public.account_privacy_requests_v1; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'anon truncate'; END IF; passed:=passed+1;
 RESET ROLE;
 -- authenticated owner
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated','session_id',sid,'aal','aal1')::text,true); SET LOCAL ROLE authenticated;
 INSERT INTO public.account_preferences_v1(user_id,locale,timezone) VALUES(actor,'en-US','America/Chicago') ON CONFLICT(user_id) DO UPDATE SET timezone=excluded.timezone; passed:=passed+1;
 UPDATE public.account_preferences_v1 SET timezone='America/New_York' WHERE user_id=actor; GET DIAGNOSTICS n=ROW_COUNT; IF n<>1 THEN RAISE EXCEPTION 'owner update'; END IF; passed:=passed+1;
 IF (SELECT count(*) FROM public.account_preferences_v1)<>1 THEN RAISE EXCEPTION 'cross-user preference visible'; END IF; passed:=passed+1;
 denied:=false; BEGIN INSERT INTO public.account_preferences_v1(user_id) VALUES(other); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END; IF NOT denied THEN RAISE EXCEPTION 'cross-user pref insert'; END IF; passed:=passed+1;
 PERFORM public.account_privacy_request_v1('export'); passed:=passed+1;
 IF (SELECT count(*) FROM public.account_privacy_requests_v1)<>1 OR EXISTS(SELECT 1 FROM public.account_privacy_requests_v1 WHERE user_id<>actor) THEN RAISE EXCEPTION 'privacy read scope'; END IF; passed:=passed+1;
 FOREACH t IN ARRAY ARRAY[
  'DELETE FROM public.account_preferences_v1',
  'TRUNCATE public.account_preferences_v1',
  'INSERT INTO public.account_privacy_requests_v1(user_id,kind) VALUES(auth.uid(),''closure'')',
  'UPDATE public.account_privacy_requests_v1 SET status=''done''',
  'DELETE FROM public.account_privacy_requests_v1',
  'TRUNCATE public.account_privacy_requests_v1',
  'CREATE TEMP TABLE m3_ref(x uuid REFERENCES public.account_preferences_v1(user_id))',
  'CREATE TRIGGER m3_t BEFORE INSERT ON public.account_preferences_v1 FOR EACH ROW EXECUTE FUNCTION public.account_preferences_validate_v1()'] LOOP
  denied:=false; BEGIN EXECUTE t; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Allowed: %',t; END IF; passed:=passed+1;
 END LOOP;
 RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
 RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE=format('M3_ACCOUNT_ACL_ROLLBACK: %s passed, 0 failed',passed);
END $probe$;
