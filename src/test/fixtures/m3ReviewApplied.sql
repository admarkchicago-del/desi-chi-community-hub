-- Applied staging definitions captured read-only November 15; local synthetic schema only.
CREATE OR REPLACE FUNCTION public.account_security_session_valid_v1()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT EXISTS(SELECT 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id WHERE s.id::text=auth.jwt()->>'session_id' AND s.user_id=auth.uid() AND (s.not_after IS NULL OR s.not_after>now()) AND (u.banned_until IS NULL OR u.banned_until<=now())); $function$
;

CREATE OR REPLACE FUNCTION public.account_security_fresh_v1()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
 SELECT COALESCE(
 public.account_security_session_valid_v1()
 AND jsonb_typeof(auth.jwt()->'aal')='string' AND auth.jwt()->>'aal'='aal2'
 AND jsonb_typeof(auth.jwt()->'session_id')='string'
 AND EXISTS(SELECT 1 FROM auth.sessions s JOIN auth.mfa_factors f ON f.id=s.factor_id WHERE s.id::text=auth.jwt()->>'session_id' AND s.user_id=auth.uid() AND s.aal::text='aal2' AND f.user_id=auth.uid() AND f.status::text='verified')
 AND EXISTS(SELECT 1 FROM auth.mfa_amr_claims a JOIN auth.sessions s ON s.id=a.session_id WHERE s.id::text=auth.jwt()->>'session_id' AND s.user_id=auth.uid() AND a.authentication_method='totp' AND a.updated_at BETWEEN now()-interval '10 minutes' AND now())
 AND EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(auth.jwt()->'amr')='array' THEN auth.jwt()->'amr' ELSE '[]'::jsonb END) a WHERE jsonb_typeof(a)='object' AND a->>'method'='totp' AND CASE WHEN jsonb_typeof(a->'timestamp')='number' AND a->>'timestamp' ~ '^[0-9]{1,20}$' THEN (a->>'timestamp')::numeric BETWEEN extract(epoch FROM now())-600 AND extract(epoch FROM now()) ELSE false END), false);
$function$
;

CREATE OR REPLACE FUNCTION public.account_security_require_v1()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ BEGIN IF public.account_security_fresh_v1() IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Recent authenticator verification required' USING ERRCODE='42501'; END IF; END $function$
;

CREATE OR REPLACE FUNCTION public.account_security_approve_v1(_action text, _target jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE result uuid; BEGIN PERFORM public.account_security_require_v1(); IF (left(_action,6)='admin_' AND jsonb_typeof(_target)='object' AND pg_column_size(_target)<=8192) IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Invalid approval target' USING ERRCODE='22023'; END IF; IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role::text IN ('admin','super_admin','moderator','content_manager','editor','sales_admin')) THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF; INSERT INTO public.account_step_up_approvals_v1(user_id,session_id,action,target,expires_at) VALUES(auth.uid(),(auth.jwt()->>'session_id')::uuid,_action,_target,now()+interval '2 minutes') RETURNING id INTO result; RETURN result; END $function$
;

CREATE OR REPLACE FUNCTION public.account_security_consume_v1(_action text, _target jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE approval uuid; BEGIN PERFORM public.account_security_require_v1(); SELECT id INTO approval FROM public.account_step_up_approvals_v1 WHERE user_id=auth.uid() AND session_id::text=auth.jwt()->>'session_id' AND action=_action AND target=_target AND consumed_at IS NULL AND expires_at>now() ORDER BY expires_at DESC LIMIT 1 FOR UPDATE; IF approval IS NULL THEN RAISE EXCEPTION 'Single-use approval required for exact action and target' USING ERRCODE='42501'; END IF; UPDATE public.account_step_up_approvals_v1 SET consumed_at=now(),consumed_transaction=txid_current() WHERE id=approval; END $function$
;
