-- H5.1: ingestion limited to card_impression/card_open (save outcomes deferred until emitted
-- transactionally by native/H3 save producers); browser roles cannot toggle ingestion;
-- pinned search_path on all H5 SECURITY DEFINER functions; accepted counts only inserted rows.
ALTER TABLE public.discovery_events_v1 DROP CONSTRAINT IF EXISTS discovery_events_v1_event_name_check;
ALTER TABLE public.discovery_events_v1 ADD CONSTRAINT discovery_events_v1_event_name_check
  CHECK (event_name IN ('card_impression','card_open')) NOT VALID;

CREATE OR REPLACE FUNCTION public.discovery_track_v1(_events jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public, pg_temp AS $$
DECLARE
  cfg public.analytics_settings%ROWTYPE;
  uid uuid := auth.uid();
  cls text;
  e jsonb;
  accepted integer := 0;
  rejected integer := 0;
  duplicates integer := 0;
  ins integer;
  v_key uuid; v_name text; v_module text; v_entity uuid; v_surface text; v_slot integer; v_session uuid; v_request uuid; v_policy text; v_scope text; v_ts timestamptz; v_qp boolean; v_qb text;
  recent integer;
BEGIN
  SELECT * INTO cfg FROM public.analytics_settings WHERE id;
  IF NOT FOUND OR NOT cfg.ingest_enabled THEN RETURN jsonb_build_object('accepted',0,'rejected',0,'duplicates',0,'disabled',true); END IF;
  IF _events IS NULL OR jsonb_typeof(_events) <> 'array' THEN RETURN jsonb_build_object('accepted',0,'rejected',0,'duplicates',0,'disabled',false); END IF;
  IF jsonb_array_length(_events) > 200 THEN RETURN jsonb_build_object('accepted',0,'rejected',jsonb_array_length(_events),'duplicates',0,'disabled',false); END IF;
  cls := CASE WHEN public.analytics_is_internal_v1(uid) THEN 'internal' ELSE 'public' END;
  FOR e IN SELECT * FROM jsonb_array_elements(_events) LOOP
    BEGIN
      IF jsonb_typeof(e) <> 'object' OR coalesce((e->>'schema_version')::int,0) <> 1 THEN rejected := rejected+1; CONTINUE; END IF;
      v_key := (e->>'event_key')::uuid; v_name := e->>'event_name'; v_module := e->>'module'; v_entity := (e->>'entity_id')::uuid;
      v_surface := e->>'surface'; v_slot := (e->>'slot')::int; v_session := (e->>'session_id')::uuid;
      v_request := nullif(e->>'request_id','')::uuid; v_policy := left(nullif(e->>'ranking_policy_version',''),32);
      v_scope := coalesce(e->>'location_scope','none');
      v_qp := coalesce((e->>'query_present')::boolean, false);
      v_qb := coalesce(e->>'query_len_bucket','none');
      v_ts := CASE WHEN e ? 'client_ts' THEN to_timestamp((e->>'client_ts')::bigint/1000.0) END;
      IF v_key IS NULL OR v_entity IS NULL OR v_session IS NULL
         OR v_name IS NULL OR v_name NOT IN ('card_impression','card_open')
         OR v_module IS NULL OR v_module NOT IN ('directory','marketplace','news','reels','tv','events','jobs','deals')
         OR v_surface IS NULL OR v_surface NOT IN ('home_rail','home_highlight','search_results')
         OR v_slot IS NULL OR v_slot < 0 OR v_slot > 199
         OR v_scope NOT IN ('none','state','city') OR v_qb NOT IN ('none','short','medium','long')
         OR (v_qp AND v_qb = 'none') OR (NOT v_qp AND v_qb <> 'none') THEN rejected := rejected+1; CONTINUE; END IF;
      IF NOT public.saved_public_eligible_v1(v_module, v_entity) THEN rejected := rejected+1; CONTINUE; END IF;
      SELECT count(*) INTO recent FROM public.discovery_events_v1 d WHERE d.session_id=v_session AND d.received_at > now()-interval '1 hour';
      IF recent >= 2000 THEN rejected := rejected+1; CONTINUE; END IF;
      IF v_ts IS NOT NULL AND (v_ts > now()+interval '5 minutes' OR v_ts < now()-interval '1 day') THEN v_ts := NULL; END IF;
      INSERT INTO public.discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,ranking_policy_version,request_id,session_id,location_scope,query_present,query_len_bucket,user_id,environment,traffic_class,client_ts)
      VALUES (v_key,v_name,v_module,v_entity,v_surface,v_slot,v_policy,v_request,v_session,v_scope,v_qp,v_qb,uid,cfg.environment,cls,v_ts)
      ON CONFLICT (event_key) DO NOTHING;
      GET DIAGNOSTICS ins = ROW_COUNT;
      IF ins > 0 THEN accepted := accepted+1; ELSE duplicates := duplicates+1; END IF;
    EXCEPTION WHEN others THEN rejected := rejected+1;
    END;
  END LOOP;
  RETURN jsonb_build_object('accepted',accepted,'rejected',rejected,'duplicates',duplicates,'disabled',false);
END $$;
REVOKE ALL ON FUNCTION public.discovery_track_v1(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.discovery_track_v1(jsonb) TO anon, authenticated;

ALTER FUNCTION public.analytics_is_internal_v1(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.analytics_is_measurement_staff_v1() SET search_path = public, pg_temp;
ALTER FUNCTION public.discovery_weekly_leads_v1(integer) SET search_path = public, pg_temp;
ALTER FUNCTION public.owner_weekly_leads_v1(integer) SET search_path = public, pg_temp;
ALTER FUNCTION public.discovery_measurement_summary_v1(integer) SET search_path = public, pg_temp;
ALTER FUNCTION public.analytics_settings_get_v1() SET search_path = public, pg_temp;
ALTER FUNCTION public.analytics_set_ingest_v1(boolean) SET search_path = public, pg_temp;
ALTER FUNCTION public.discovery_events_retention_v1() SET search_path = public, pg_temp;

-- Activation is not a browser action: no anon/authenticated execute on the toggle.
REVOKE ALL ON FUNCTION public.analytics_set_ingest_v1(boolean) FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.analytics_set_ingest_v1(boolean) IS 'H5.1: not executable by browser roles; activation requires a separate trusted ingestion/provenance release.';
COMMENT ON COLUMN public.analytics_settings.environment IS 'Server configuration label only; not deployment provenance (one database serves preview and production).';
