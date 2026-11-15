CREATE TABLE public.account_event_import_scope_v1 (approval_id uuid PRIMARY KEY, actor_id uuid NOT NULL, session_id uuid NOT NULL, transaction_id bigint NOT NULL, row_index integer NOT NULL, payload jsonb NOT NULL);
GRANT ALL ON public.account_event_import_scope_v1 TO service_role;
ALTER TABLE public.account_event_import_scope_v1 ENABLE ROW LEVEL SECURITY;
DO $m$ DECLARE d text; child text; BEGIN
 SELECT pg_get_functiondef('public.admin_events_create_event(jsonb)'::regprocedure) INTO d;
 IF md5(d)<>'dd867192fcbb6889464f6ca52a3c4ea6' THEN RAISE EXCEPTION 'Unexpected create definition'; END IF;
 child:=replace(d,'public.admin_events_create_event(_payload jsonb)','public.account_events_import_row_v1(_payload jsonb)');
 child:=replace(child,'PERFORM public.account_security_consume_v1(''admin_events_create_event'',jsonb_build_object(''_payload'',_payload));', $c$DECLARE stack text; BEGIN GET DIAGNOSTICS stack = PG_CONTEXT;
 PERFORM public.account_security_require_v1();
 IF position('PL/pgSQL function admin_events_import_stage(' IN stack)=0 OR NOT EXISTS(SELECT 1 FROM public.account_event_import_scope_v1 s JOIN public.account_step_up_approvals_v1 a ON a.id=s.approval_id WHERE s.actor_id=auth.uid() AND s.session_id::text=auth.jwt()->>'session_id' AND s.transaction_id=txid_current() AND s.payload=_payload AND a.user_id=s.actor_id AND a.session_id=s.session_id AND a.action='admin_events_import_stage' AND a.consumed_transaction=txid_current() AND a.consumed_at IS NOT NULL AND s.payload=(a.target->'_rows'->s.row_index)||jsonb_build_object('source','approved_import')) THEN RAISE EXCEPTION 'Exact executing batch row required' USING ERRCODE='42501'; END IF; END;$c$);
 child:=replace(child,'  RETURN new_id;', '  PERFORM set_config(''app.events_workflow'', coalesce(prior_workflow,''''), true); RETURN new_id;');
 child:=replace(child,'  dup uuid;','  dup uuid; prior_workflow text := current_setting(''app.events_workflow'',true);');
 EXECUTE child;
 END $m$;
REVOKE ALL ON FUNCTION public.account_events_import_row_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.account_events_import_row_v1(jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.admin_events_import_stage(_rows jsonb, _source text DEFAULT 'manual') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE new_id uuid; results jsonb:='[]'; created int:=0; skipped int:=0; flagged int:=0; dup uuid; job_id uuid; aid uuid; row_json jsonb; idx int:=0; source_kind public.event_import_source;
BEGIN
 PERFORM public.account_security_consume_v1('admin_events_import_stage',jsonb_build_object('_rows',_rows,'_source',_source));
 IF public.is_events_staff(auth.uid()) IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(_rows)>200 THEN RAISE EXCEPTION 'Invalid batch' USING ERRCODE='22023'; END IF;
 source_kind:=coalesce(nullif(_source,'')::public.event_import_source,'manual');
 SELECT id INTO aid FROM public.account_step_up_approvals_v1 WHERE user_id=auth.uid() AND session_id::text=auth.jwt()->>'session_id' AND action='admin_events_import_stage' AND target=jsonb_build_object('_rows',_rows,'_source',_source) AND consumed_transaction=txid_current() ORDER BY consumed_at DESC LIMIT 1;
 FOR row_json IN SELECT jsonb_array_elements(_rows) LOOP
  BEGIN
   IF jsonb_typeof(row_json) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid row' USING ERRCODE='22023'; END IF;
   INSERT INTO public.account_event_import_scope_v1 VALUES(aid,auth.uid(),(auth.jwt()->>'session_id')::uuid,txid_current(),idx,row_json||jsonb_build_object('source','approved_import'));
   new_id:=public.account_events_import_row_v1(row_json||jsonb_build_object('source','approved_import'));
   DELETE FROM public.account_event_import_scope_v1 WHERE approval_id=aid;
   SELECT duplicate_of INTO dup FROM public.events WHERE id=new_id;
   created:=created+1; IF dup IS NOT NULL THEN flagged:=flagged+1; END IF;
   results:=results||jsonb_build_object('index',idx,'id',new_id,'ok',true,'duplicate',dup IS NOT NULL);
  EXCEPTION WHEN OTHERS THEN
   skipped:=skipped+1; results:=results||jsonb_build_object('index',idx,'ok',false,'error','This event could not be imported. Review its details and permissions.');
  END;
  idx:=idx+1;
 END LOOP;
 INSERT INTO public.event_imports(user_id,source,payload,status,imported_count) VALUES(auth.uid(),source_kind,jsonb_build_object('results',results),'completed',created) RETURNING id INTO job_id;
 RETURN jsonb_build_object('job_id',job_id,'created',created,'skipped',skipped,'duplicates_flagged',flagged,'results',results);
END $f$;
DO $m$ DECLARE d text; BEGIN
 SELECT pg_get_functiondef('public.account_security_action_tables_v1(text)'::regprocedure) INTO d;
 IF position('WHEN ''admin_events_import_stage''' IN d)>0 THEN RAISE EXCEPTION 'Unexpected existing mapping'; END IF;
 EXECUTE replace(d,'WHEN ''admin_deals_assign_prospect''', 'WHEN ''admin_events_import_stage'' THEN ARRAY[''admin_audit_log'',''event_organizers'',''events'',''event_imports'']::text[] WHEN ''admin_deals_assign_prospect''');
END $m$;