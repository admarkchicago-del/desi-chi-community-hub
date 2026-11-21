-- LOCAL DISPOSABLE STUB of hosted base objects needed by migrations 0027/0030/0031/0032.
-- Not a replica: auth/account_security functions are minimal stand-ins; Prompt 3 write guard not reproduced.
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz, banned_until timestamptz);
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(auth.jwt()->>'sub','')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.jwt(), auth.uid() TO anon, authenticated, service_role;
CREATE TABLE public.profiles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE, display_name text, avatar_url text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.businesses(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, slug text NOT NULL, category text NOT NULL, owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL);
CREATE TABLE public.event_organizers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, business_id uuid REFERENCES public.businesses(id), name text NOT NULL, slug text NOT NULL);
CREATE TABLE public.events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, slug text NOT NULL, starts_at timestamptz NOT NULL, organizer_id uuid REFERENCES public.event_organizers(id));
CREATE TABLE public.user_roles(user_id uuid, role text);
CREATE TABLE public.admin_audit_log(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid, action text NOT NULL, module text NOT NULL, record_table text, record_id text, diff jsonb, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.business_ownership_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE, claim_id uuid, action text NOT NULL, previous_owner_id uuid, new_owner_id uuid, reason text, actor_id uuid, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.account_step_up_approvals_v1(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, session_id uuid NOT NULL, action text NOT NULL, target jsonb NOT NULL, expires_at timestamptz NOT NULL, consumed_at timestamptz, consumed_transaction bigint);
CREATE FUNCTION public.has_claim_permission(_user_id uuid,_permission text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role IN ('admin','super_admin') AND _permission='revoke_business_ownership') $$;
CREATE FUNCTION public.is_events_staff(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role IN ('admin','super_admin','moderator','content_manager','editor')) $$;
CREATE FUNCTION public.account_security_session_valid_v1() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT auth.uid() IS NOT NULL AND coalesce(current_setting('test.session_valid',true),'')='on' $$;
CREATE FUNCTION public.account_security_actor_active_v1() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid() AND (banned_until IS NULL OR banned_until<=now())) $$;
CREATE FUNCTION public.account_security_fresh_v1() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT coalesce(public.account_security_session_valid_v1() AND current_setting('test.fresh',true)='on',false) $$;
CREATE FUNCTION public.account_security_require_v1() RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN IF public.account_security_fresh_v1() IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Recent authenticator verification required' USING ERRCODE='42501'; END IF; END $$;
CREATE FUNCTION public.account_security_action_tables_v1(_action text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path=public AS $function$ SELECT CASE _action
 WHEN 'admin_transfer_business_ownership' THEN ARRAY['businesses']::text[] ELSE NULL END $function$;
CREATE FUNCTION public.account_security_consume_v1(_action text,_target jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE a uuid; BEGIN
 IF public.account_security_action_tables_v1(_action) IS NULL THEN RAISE EXCEPTION 'unavailable' USING ERRCODE='42501'; END IF;
 PERFORM public.account_security_require_v1();
 SELECT id INTO a FROM public.account_step_up_approvals_v1 WHERE user_id=auth.uid() AND session_id::text=auth.jwt()->>'session_id' AND action=_action AND target=_target AND consumed_at IS NULL AND expires_at>now() LIMIT 1 FOR UPDATE;
 IF a IS NULL THEN RAISE EXCEPTION 'Single-use approval required for exact action and target' USING ERRCODE='42501'; END IF;
 UPDATE public.account_step_up_approvals_v1 SET consumed_at=now(),consumed_transaction=txid_current() WHERE id=a; END $$;
