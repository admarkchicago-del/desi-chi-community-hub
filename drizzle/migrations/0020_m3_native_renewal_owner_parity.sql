DO $m$ DECLARE d text; BEGIN
 SELECT pg_get_functiondef('public.marketplace_renew_listing(uuid)'::regprocedure) INTO d;
 IF md5(d)<>'7dc4f0189612fdb5f802410262ac3ee6' THEN RAISE EXCEPTION 'Unexpected marketplace renewal'; END IF;
 d:=replace(d,'  v_status classified_status;', '  v_status classified_status; prior_context text:=current_setting(''app.bypass_marketplace_guard'',true);');
 d:=replace(d,'  IF l.status NOT IN', '  IF l.seller_id IS DISTINCT FROM uid THEN PERFORM public.account_security_consume_v1(''marketplace_renew_listing'',jsonb_build_object(''_listing_id'',_listing_id)); END IF; IF l.status NOT IN');
 d:=replace(d,'  RETURN jsonb_build_object(''ok'', true', '  PERFORM set_config(''app.bypass_marketplace_guard'',coalesce(prior_context,''''),true); RETURN jsonb_build_object(''ok'', true'); EXECUTE d;
 SELECT pg_get_functiondef('public.jobs_renew(uuid,integer)'::regprocedure) INTO d;
 IF md5(d)<>'c85c2d50a5ae8493a9b5485c81175e06' THEN RAISE EXCEPTION 'Unexpected jobs renewal'; END IF;
 d:=replace(d,'new_exp timestamptz;', 'new_exp timestamptz; prior_context text:=current_setting(''app.jobs_privileged'',true);');
 d:=replace(d,'WHERE id = _job_id;', 'WHERE id = _job_id FOR UPDATE;');
 -- Only the SELECT gets FOR UPDATE; revert the mutation's clause.
 d:=replace(d,'renew_count,0) + 1, updated_at = now()
   WHERE id = _job_id FOR UPDATE;', 'renew_count,0) + 1, updated_at = now()
   WHERE id = _job_id;');
 d:=replace(d,'  IF j.status NOT IN', '  IF public.jobs_owns_employer(j.employer_id,uid) IS DISTINCT FROM TRUE THEN PERFORM public.account_security_consume_v1(''jobs_renew'',jsonb_build_object(''_job_id'',_job_id,''_days'',_days)); END IF; IF j.status NOT IN');
 d:=replace(d,'  RETURN new_exp;', '  PERFORM set_config(''app.jobs_privileged'',coalesce(prior_context,''''),true); RETURN new_exp;'); EXECUTE d;
 SELECT pg_get_functiondef('public.account_security_action_tables_v1(text)'::regprocedure) INTO d;
 IF position('WHEN ''marketplace_renew_listing''' IN d)>0 OR position('WHEN ''jobs_renew''' IN d)>0 THEN RAISE EXCEPTION 'Unexpected renewal mapping'; END IF;
 EXECUTE replace(d,'WHEN ''admin_deals_assign_prospect''','WHEN ''marketplace_renew_listing'' THEN ARRAY[''classifieds_listings'',''admin_audit_log'']::text[] WHEN ''jobs_renew'' THEN ARRAY[''jobs'',''job_moderation_logs'']::text[] WHEN ''admin_deals_assign_prospect''');
 SELECT pg_get_functiondef('public.account_security_write_guard_v1()'::regprocedure) INTO d;
 IF md5(d)<>'303fe0c3cd22977b28cc122065ea8c59' THEN RAISE EXCEPTION 'Unexpected owner guard'; END IF;
 EXECUTE replace(d,'IF owner_allowed IS DISTINCT FROM TRUE', $c$
 IF TG_TABLE_NAME='classifieds_listings' AND TG_OP='UPDATE' AND position('PL/pgSQL function marketplace_renew_listing(' IN call_stack)>0 AND o->>'seller_id'=actor::text AND n->>'seller_id'=actor::text AND o->>'status' IN ('expired','active') AND o->>'published_at' IS NOT NULL AND n->>'status'='active' AND n->>'expired_at' IS NULL AND (n->>'renewal_count')::int=(o->>'renewal_count')::int+1 AND (n-ARRAY['status','expires_at','expired_at','renewed_at','renewal_count','updated_at'])=(o-ARRAY['status','expires_at','expired_at','renewed_at','renewal_count','updated_at']) THEN owner_allowed:=true; END IF;
 IF TG_TABLE_NAME='admin_audit_log' AND TG_OP='INSERT' AND position('PL/pgSQL function marketplace_renew_listing(' IN call_stack)>0 AND n->>'actor_id'=actor::text AND n->>'action'='marketplace_renew' AND n->>'module'='marketplace' AND n->>'record_table'='classifieds_listings' AND EXISTS(SELECT 1 FROM public.classifieds_listings l WHERE l.id::text=n->>'record_id' AND l.seller_id=actor AND l.status='active' AND l.renewed_at=now()) THEN owner_allowed:=true; END IF;
 IF TG_TABLE_NAME='jobs' AND TG_OP='UPDATE' AND position('PL/pgSQL function jobs_renew(' IN call_stack)>0 AND public.jobs_owns_employer((o->>'employer_id')::uuid,actor) IS TRUE AND o->>'status' IN ('approved','expired') AND n->>'status'='approved' AND (n->>'renew_count')::int=coalesce((o->>'renew_count')::int,0)+1 AND (n-ARRAY['expires_at','status','renewed_at','renew_count','updated_at'])=(o-ARRAY['expires_at','status','renewed_at','renew_count','updated_at']) THEN owner_allowed:=true; END IF;
 IF TG_TABLE_NAME='job_moderation_logs' AND TG_OP='INSERT' AND position('PL/pgSQL function jobs_renew(' IN call_stack)>0 AND n->>'actor_id'=actor::text AND n->>'action'='renew' AND EXISTS(SELECT 1 FROM public.jobs j WHERE j.id::text=n->>'job_id' AND public.jobs_owns_employer(j.employer_id,actor) IS TRUE AND j.renewed_at=now()) THEN owner_allowed:=true; END IF;
 IF owner_allowed IS DISTINCT FROM TRUE$c$);
END $m$;