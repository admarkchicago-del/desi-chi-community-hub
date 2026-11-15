CREATE OR REPLACE FUNCTION public.account_security_fresh_v1() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT COALESCE(
 public.account_security_session_valid_v1()
 AND jsonb_typeof(auth.jwt()->'aal')='string' AND auth.jwt()->>'aal'='aal2'
 AND jsonb_typeof(auth.jwt()->'session_id')='string'
 AND EXISTS(SELECT 1 FROM auth.sessions s JOIN auth.mfa_factors f ON f.id=s.factor_id WHERE s.id::text=auth.jwt()->>'session_id' AND s.user_id=auth.uid() AND s.aal::text='aal2' AND f.user_id=auth.uid() AND f.status::text='verified')
 AND EXISTS(SELECT 1 FROM auth.mfa_amr_claims a JOIN auth.sessions s ON s.id=a.session_id WHERE s.id::text=auth.jwt()->>'session_id' AND s.user_id=auth.uid() AND a.authentication_method='totp' AND a.updated_at BETWEEN now()-interval '10 minutes' AND now())
 AND EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(auth.jwt()->'amr')='array' THEN auth.jwt()->'amr' ELSE '[]'::jsonb END) a WHERE jsonb_typeof(a)='object' AND a->>'method'='totp' AND CASE WHEN jsonb_typeof(a->'timestamp')='number' AND a->>'timestamp' ~ '^[0-9]{1,20}$' THEN (a->>'timestamp')::numeric BETWEEN extract(epoch FROM now())-600 AND extract(epoch FROM now()) ELSE false END), false);
$$;
CREATE OR REPLACE FUNCTION public.account_security_require_v1() RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$ BEGIN IF public.account_security_fresh_v1() IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Recent authenticator verification required' USING ERRCODE='42501'; END IF; END $$;
DO $correction$ DECLARE f record; d text; BEGIN
 FOR f IN SELECT p.oid,p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('account_profile_ensure_v1','account_security_summary_v1','account_security_write_guard_v1','account_privacy_request_v1','account_security_approve_v1','account_preferences_validate_v1') LOOP
 d:=pg_get_functiondef(f.oid);
 d:=replace(d,'IF NOT public.account_security_actor_active_v1() THEN','IF public.account_security_actor_active_v1() IS DISTINCT FROM TRUE THEN');
 d:=replace(d,'IF NOT public.account_security_session_valid_v1() THEN','IF public.account_security_session_valid_v1() IS DISTINCT FROM TRUE THEN');
 d:=replace(d,'IF _action NOT LIKE ''admin_%'' OR jsonb_typeof(_target)<>''object'' OR pg_column_size(_target)>8192 THEN','IF (_action LIKE ''admin\\_%'' ESCAPE ''\\'' AND jsonb_typeof(_target)=''object'' AND pg_column_size(_target)<=8192) IS DISTINCT FROM TRUE THEN');
 d:=replace(d,'IF _kind NOT IN (''export'',''closure'') THEN','IF (_kind IN (''export'',''closure'')) IS DISTINCT FROM TRUE THEN');
 d:=replace(d,'IF length(NEW.locale)>35 OR NEW.locale !~ ''^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$'' OR NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=NEW.timezone) THEN','IF (length(NEW.locale)<=35 AND NEW.locale ~ ''^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$'' AND EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=NEW.timezone)) IS DISTINCT FROM TRUE THEN');
 EXECUTE d;
 END LOOP;
END $correction$;
COMMENT ON FUNCTION public.account_security_fresh_v1() IS 'Always boolean, deny missing/malformed claims; requires live session/factor and database plus numeric JWT TOTP timestamp within 600 seconds. Synthetic SQL is not provider assurance certification.';