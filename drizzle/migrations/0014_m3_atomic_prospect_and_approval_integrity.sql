DO $migration$
DECLARE definition text; child text; n text; expected text; signature text;
BEGIN
FOR n,signature,expected IN SELECT * FROM (VALUES
('admin_deals_assign_prospect','uuid,uuid','24c413f5ad5543ef6cea40e38d09245b'),
('admin_deals_log_outreach','uuid,text,text,text,timestamptz','696ee536c7d5debf862cb4c6def14e9a'),
('admin_deals_upsert_prospect','uuid,text,integer,text,text','d1dbc102d28a9a7288b8445de4193318'),
('account_security_approve_v1','text,jsonb','5c08f89a1c9cfccb93d336ce9b7462c5'),
('account_security_action_tables_v1','text','622711bcd04afc4b9741e3e26b22eb33')) v(n,s,h)
LOOP IF md5(pg_get_functiondef(to_regprocedure('public.'||n||'('||signature||')'))) IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Reviewed definition changed: %',n; END IF; END LOOP;
SELECT pg_get_functiondef('public.admin_deals_upsert_prospect(uuid,text,integer,text,text)'::regprocedure) INTO child;
child:=replace(child,'public.admin_deals_upsert_prospect(','public.account_deals_ensure_prospect_v1(');
child:=replace(child,$needle$ PERFORM public.account_security_consume_v1('admin_deals_upsert_prospect',jsonb_build_object('_business_id',_business_id,'_stage',_stage,'_priority',_priority,'_note',_note,'_source',_source));$needle$,$replacement$
 DECLARE stack text; BEGIN
 GET DIAGNOSTICS stack = PG_CONTEXT;
 PERFORM public.deals_require_staff(); PERFORM public.account_security_require_v1();
 IF _stage IS NOT NULL OR _priority IS NOT NULL OR _note IS NOT NULL OR _source IS DISTINCT FROM 'directory' THEN RAISE EXCEPTION 'Invalid child effects' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.account_step_up_approvals_v1 a WHERE a.user_id=auth.uid() AND a.session_id::text=auth.jwt()->>'session_id' AND a.consumed_transaction=txid_current() AND a.consumed_at IS NOT NULL AND a.action IN ('admin_deals_assign_prospect','admin_deals_log_outreach') AND a.target->>'_business_id'=_business_id::text AND position('PL/pgSQL function '||a.action||'(' IN stack)>0) THEN RAISE EXCEPTION 'Exact executing parent required' USING ERRCODE='42501'; END IF;
 END;
$replacement$);
EXECUTE child;
EXECUTE 'REVOKE ALL ON FUNCTION public.account_deals_ensure_prospect_v1(uuid,text,integer,text,text) FROM PUBLIC,anon,authenticated';
EXECUTE 'GRANT EXECUTE ON FUNCTION public.account_deals_ensure_prospect_v1(uuid,text,integer,text,text) TO service_role';
FOREACH n IN ARRAY ARRAY['admin_deals_assign_prospect','admin_deals_log_outreach'] LOOP
SELECT pg_get_functiondef(to_regprocedure('public.'||n||CASE WHEN n='admin_deals_assign_prospect' THEN '(uuid,uuid)' ELSE '(uuid,text,text,text,timestamptz)' END)) INTO definition;
definition:=replace(definition,$block$ RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='This operation is unavailable pending exact-action, nested effect or staging activation review';$block$,'');
definition:=replace(definition,'public.admin_deals_upsert_prospect(_business_id, NULL, NULL, NULL, ''directory'')','public.account_deals_ensure_prospect_v1(_business_id, NULL, NULL, NULL, ''directory'')');
EXECUTE definition;
END LOOP;
SELECT pg_get_functiondef('public.account_security_action_tables_v1(text)'::regprocedure) INTO definition;
definition:=replace(definition,' SELECT CASE _action',$mapping$ SELECT CASE _action
 WHEN 'admin_deals_assign_prospect' THEN ARRAY['admin_audit_log','deals_business_activation']::text[]
 WHEN 'admin_deals_log_outreach' THEN ARRAY['admin_audit_log','deals_business_activation','deals_outreach_log']::text[]$mapping$);
EXECUTE definition;
SELECT pg_get_functiondef('public.account_security_approve_v1(text,jsonb)'::regprocedure) INTO definition;
definition:=replace(definition,'left(_action,6)=''admin_'' AND jsonb_typeof(_target)=''object''','jsonb_typeof(_target)=''object''');
definition:=replace(definition,'_target:=public.account_security_target_v1(_action,_target); INSERT',$approval$_target:=public.account_security_target_v1(_action,_target);
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||(auth.jwt()->>'session_id')||':'||_action||':'||_target::text,0));
 UPDATE public.account_step_up_approvals_v1 SET expires_at=now() WHERE user_id=auth.uid() AND session_id::text=auth.jwt()->>'session_id' AND action=_action AND target=_target AND consumed_at IS NULL;
 INSERT$approval$);
EXECUTE definition;
END $migration$;