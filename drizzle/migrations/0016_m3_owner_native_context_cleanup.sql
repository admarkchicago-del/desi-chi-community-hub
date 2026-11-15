DO $migration$ DECLARE definition text; BEGIN
IF md5(pg_get_functiondef('public.jobs_submit_for_review(uuid)'::regprocedure)) IS DISTINCT FROM 'c4790cd312e90146c566407b4d27fcb4' OR md5(pg_get_functiondef('public.events_confirm_organizer_event(uuid)'::regprocedure)) IS DISTINCT FROM '8585fbfa5e04f1f2c73a735545f04fd6' THEN RAISE EXCEPTION 'Native definitions changed'; END IF;
SELECT pg_get_functiondef('public.jobs_submit_for_review(uuid)'::regprocedure) INTO definition;
IF position('END;' IN definition)=0 THEN RAISE EXCEPTION 'Expected body absent'; END IF;
definition:=replace(definition,'DECLARE uid uuid := auth.uid(); j record;','DECLARE uid uuid := auth.uid(); j record; prior_context text:=current_setting(''app.jobs_privileged'',true);');
definition:=replace(definition,E'END;\n$function$',E'  PERFORM set_config(''app.jobs_privileged'',coalesce(prior_context,''off''),true);\nEND;\n$function$');
EXECUTE definition;
SELECT pg_get_functiondef('public.events_confirm_organizer_event(uuid)'::regprocedure) INTO definition;
definition:=replace(definition,'DECLARE ok boolean;','DECLARE ok boolean; prior_context text:=current_setting(''app.events_workflow'',true);');
definition:=replace(definition,'RETURN true;', 'PERFORM set_config(''app.events_workflow'',coalesce(prior_context,''off''),true); RETURN true;');
EXECUTE definition;
END $migration$;