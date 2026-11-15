DO $m$ DECLARE d text; BEGIN
 SELECT pg_get_functiondef('public.admin_events_import_stage(jsonb,text)'::regprocedure) INTO d;
 IF md5(d)<>'c44f04d0010658a1ff68ac6e26f0e866' THEN RAISE EXCEPTION 'Unexpected import definition'; END IF;
 d:=replace(d,' source_kind:=coalesce(nullif(_source,'''')::public.event_import_source,''manual'');',' IF (_source = ANY(enum_range(NULL::public.event_import_source)::text[])) IS DISTINCT FROM TRUE THEN RAISE EXCEPTION ''Invalid import source'' USING ERRCODE=''22023''; END IF; source_kind:=_source::public.event_import_source;');
 IF position('''manual'');' IN d)>0 OR position('Invalid import source' IN d)=0 THEN RAISE EXCEPTION 'Import source handling not replaced'; END IF;
 EXECUTE d;
END $m$;