CREATE TABLE IF NOT EXISTS public.discovery_canary_runs_v1 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), origin_id uuid NOT NULL REFERENCES public.discovery_ingestion_origins_v1(id), status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','completed','closed','aborted')), created_at timestamptz NOT NULL DEFAULT clock_timestamp(), expires_at timestamptz NOT NULL, closed_at timestamptz, max_accepted integer NOT NULL DEFAULT 2 CHECK(max_accepted=2), accepted_count integer NOT NULL DEFAULT 0 CHECK(accepted_count BETWEEN 0 AND 2), CHECK(expires_at>created_at AND expires_at<=created_at+interval '10 minutes')
);
GRANT ALL ON public.discovery_canary_runs_v1 TO service_role;
REVOKE ALL ON public.discovery_canary_runs_v1 FROM PUBLIC,anon,authenticated;
ALTER TABLE public.discovery_canary_runs_v1 ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.discovery_canary_expectations_v1 (
 run_id uuid NOT NULL REFERENCES public.discovery_canary_runs_v1(id), event_key uuid PRIMARY KEY, identity_class text NOT NULL CHECK(identity_class IN ('anonymous','authenticated')), verified_user_id uuid, envelope jsonb NOT NULL, accepted_at timestamptz, CHECK((identity_class='anonymous' AND verified_user_id IS NULL) OR (identity_class='authenticated' AND verified_user_id IS NOT NULL)), CHECK(public.discovery_event_valid_v1(envelope)), CHECK(event_key=(envelope->>'event_key')::uuid), UNIQUE(run_id,identity_class)
);
GRANT ALL ON public.discovery_canary_expectations_v1 TO service_role;
REVOKE ALL ON public.discovery_canary_expectations_v1 FROM PUBLIC,anon,authenticated;
ALTER TABLE public.discovery_canary_expectations_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discovery_ingestion_origins_v1 ADD COLUMN IF NOT EXISTS canary_run_id uuid REFERENCES public.discovery_canary_runs_v1(id);
ALTER TABLE public.discovery_ingestion_origins_v1 ADD COLUMN IF NOT EXISTS canary_expires_at timestamptz;
ALTER TABLE public.discovery_events_v1 ADD COLUMN IF NOT EXISTS canary_run_id uuid REFERENCES public.discovery_canary_runs_v1(id);
CREATE INDEX IF NOT EXISTS discovery_events_v1_canary ON public.discovery_events_v1(canary_run_id) WHERE canary_run_id IS NOT NULL;
CREATE OR REPLACE FUNCTION public.discovery_canary_begin_v1(_origin_id uuid,_anonymous_module text,_anonymous_entity uuid,_authenticated_module text,_authenticated_entity uuid,_verified_user_id uuid,_ttl_seconds integer DEFAULT 300)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public, pg_temp AS $$
DECLARE o public.discovery_ingestion_origins_v1%ROWTYPE; r public.discovery_canary_runs_v1%ROWTYPE; e jsonb; leg integer; uid uuid; cls text; mod text; entity uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(5200023);
 SELECT * INTO o FROM public.discovery_ingestion_origins_v1 WHERE id=_origin_id FOR UPDATE;
 IF NOT FOUND OR NOT o.enabled OR o.environment<>'preview' OR o.origin<>'https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app'
 OR o.collection_allowed OR _ttl_seconds IS NULL OR _ttl_seconds NOT BETWEEN 1 AND 600
 OR coalesce((SELECT ingest_enabled FROM public.analytics_settings WHERE id),true)
 OR EXISTS(SELECT 1 FROM public.discovery_ingestion_origins_v1 WHERE environment='production' AND (collection_allowed OR canary_run_id IS NOT NULL))
 OR EXISTS(SELECT 1 FROM public.discovery_canary_runs_v1 WHERE status='active' AND closed_at IS NULL)
 OR _verified_user_id IS NULL OR NOT public.analytics_is_internal_v1(_verified_user_id)
 OR NOT public.saved_public_eligible_v1(_anonymous_module,_anonymous_entity)
 OR NOT public.saved_public_eligible_v1(_authenticated_module,_authenticated_entity)
 OR _anonymous_module IS NULL OR _authenticated_module IS NULL OR _anonymous_entity IS NULL OR _authenticated_entity IS NULL
 THEN RAISE EXCEPTION 'Canary begin refused' USING ERRCODE='22023'; END IF;
 INSERT INTO public.discovery_canary_runs_v1(origin_id,expires_at) VALUES(o.id,clock_timestamp()+make_interval(secs=>_ttl_seconds)) RETURNING * INTO r;
 FOR leg IN 0..1 LOOP
 uid:=CASE WHEN leg=1 THEN _verified_user_id ELSE NULL END; cls:=CASE WHEN leg=1 THEN 'authenticated' ELSE 'anonymous' END;
 mod:=CASE WHEN leg=1 THEN _authenticated_module ELSE _anonymous_module END; entity:=CASE WHEN leg=1 THEN _authenticated_entity ELSE _anonymous_entity END;
 e:=jsonb_build_object('schema_version',1,'event_key',gen_random_uuid(),'event_name',CASE WHEN leg=1 THEN 'card_open' ELSE 'card_impression' END,'module',mod,'entity_id',entity,'surface','home_rail','slot',leg,'request_id',gen_random_uuid(),'session_id',gen_random_uuid(),'ranking_policy_version','discovery-h2.1','location_scope','none','query_present',false,'query_len_bucket','none','client_ts',floor(extract(epoch FROM clock_timestamp())*1000)::bigint);
 INSERT INTO public.discovery_canary_expectations_v1(run_id,event_key,identity_class,verified_user_id,envelope) VALUES(r.id,(e->>'event_key')::uuid,cls,uid,e);
 END LOOP;
 UPDATE public.discovery_ingestion_origins_v1 SET canary_run_id=r.id,canary_expires_at=r.expires_at WHERE id=o.id;
 RETURN jsonb_build_object('run_id',r.id,'expires_at',r.expires_at,'events',(SELECT jsonb_agg(envelope ORDER BY identity_class) FROM public.discovery_canary_expectations_v1 WHERE run_id=r.id));
END $$;
REVOKE ALL ON FUNCTION public.discovery_canary_begin_v1(uuid,text,uuid,text,uuid,uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.discovery_canary_begin_v1(uuid,text,uuid,text,uuid,uuid,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.discovery_canary_close_v1(_run_id uuid,_abort boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public, pg_temp AS $$
DECLARE r public.discovery_canary_runs_v1%ROWTYPE;
BEGIN
 PERFORM pg_advisory_xact_lock(5200023);
 SELECT * INTO r FROM public.discovery_canary_runs_v1 WHERE id=_run_id FOR UPDATE;
 IF NOT FOUND OR _abort IS NULL THEN RAISE EXCEPTION 'Invalid run'; END IF;
 UPDATE public.discovery_ingestion_origins_v1 SET canary_run_id=NULL,canary_expires_at=NULL,collection_allowed=false WHERE id=r.origin_id AND canary_run_id=r.id;
 IF r.status='active' THEN UPDATE public.discovery_canary_runs_v1 SET status=CASE WHEN _abort THEN 'aborted' WHEN accepted_count=2 THEN 'completed' ELSE 'closed' END,closed_at=clock_timestamp() WHERE id=r.id RETURNING * INTO r; END IF;
 RETURN jsonb_build_object('status',r.status,'accepted',r.accepted_count,'max',r.max_accepted,'closed_at',r.closed_at);
END $$;
REVOKE ALL ON FUNCTION public.discovery_canary_close_v1(uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.discovery_canary_close_v1(uuid,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.discovery_canary_abort_v1(_run_id uuid) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=public, pg_temp AS $$ SELECT public.discovery_canary_close_v1(_run_id,true) $$;
REVOKE ALL ON FUNCTION public.discovery_canary_abort_v1(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.discovery_canary_abort_v1(uuid) TO service_role;
-- Preserve H5.2 as a private helper, including exclusion of canaries from operational friction counts.
DO $$ DECLARE d text; BEGIN
 IF to_regprocedure('public.discovery_ingest_live_service_v1(uuid,uuid,boolean,jsonb)') IS NULL THEN
 SELECT pg_get_functiondef('public.discovery_ingest_service_v1(uuid,uuid,boolean,jsonb)'::regprocedure) INTO d;
 d:=replace(d,'public.discovery_ingest_service_v1(', 'public.discovery_ingest_live_service_v1(');
 d:=replace(d,'WHERE session_id=sid AND','WHERE canary_run_id IS NULL AND session_id=sid AND');
 d:=replace(d,'WHERE user_id=_verified_user_id AND','WHERE canary_run_id IS NULL AND user_id=_verified_user_id AND');
 d:=replace(d,'WHERE provenance_origin_id=o.id AND','WHERE canary_run_id IS NULL AND provenance_origin_id=o.id AND');
 EXECUTE d; END IF;
END $$;
REVOKE ALL ON FUNCTION public.discovery_ingest_live_service_v1(uuid,uuid,boolean,jsonb) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.discovery_ingest_service_v1(_origin_id uuid,_verified_user_id uuid,_bot_heuristic boolean,_events jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public, pg_temp AS $$
DECLARE o public.discovery_ingestion_origins_v1%ROWTYPE; e jsonb; accepted int:=0; rejected int:=0; duplicates int:=0; ins int; cls text; r public.discovery_canary_runs_v1%ROWTYPE; x public.discovery_canary_expectations_v1%ROWTYPE;
BEGIN
 PERFORM pg_advisory_xact_lock(5200023);
 SELECT * INTO o FROM public.discovery_ingestion_origins_v1 WHERE id=_origin_id AND enabled FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('disabled',true,'accepted',0,'rejected',0,'duplicates',0); END IF;
 IF o.canary_run_id IS NOT NULL THEN
 SELECT * INTO r FROM public.discovery_canary_runs_v1 WHERE id=o.canary_run_id FOR UPDATE;
 IF NOT FOUND OR o.environment<>'preview' OR o.collection_allowed OR r.origin_id<>o.id OR r.status<>'active' OR r.closed_at IS NOT NULL OR clock_timestamp()>=r.expires_at OR o.canary_expires_at IS NULL OR clock_timestamp()>=o.canary_expires_at OR coalesce((SELECT ingest_enabled FROM public.analytics_settings WHERE id),true)
 THEN RETURN jsonb_build_object('disabled',true,'accepted',0,'rejected',0,'duplicates',0); END IF;
 IF _events IS NULL OR jsonb_typeof(_events)<>'array' THEN RAISE EXCEPTION 'Invalid batch'; END IF;
 IF jsonb_array_length(_events) NOT BETWEEN 1 AND 25 OR octet_length(_events::text)>32768 THEN RAISE EXCEPTION 'Invalid batch'; END IF;
 cls:=CASE WHEN public.analytics_is_internal_v1(_verified_user_id) THEN 'internal' WHEN coalesce(_bot_heuristic,false) THEN 'bot' ELSE 'public' END;
 FOR e IN SELECT * FROM jsonb_array_elements(_events) LOOP
 IF NOT public.discovery_event_valid_v1(e) THEN RAISE EXCEPTION 'Invalid event'; END IF;
 SELECT * INTO x FROM public.discovery_canary_expectations_v1 WHERE run_id=r.id AND event_key=(e->>'event_key')::uuid FOR UPDATE;
 IF NOT FOUND OR x.envelope IS DISTINCT FROM e OR x.verified_user_id IS DISTINCT FROM _verified_user_id OR NOT public.saved_public_eligible_v1(e->>'module',(e->>'entity_id')::uuid) OR clock_timestamp()>=r.expires_at THEN rejected:=rejected+1; CONTINUE; END IF;
 IF x.accepted_at IS NOT NULL THEN duplicates:=duplicates+1; CONTINUE; END IF;
 IF r.accepted_count>=r.max_accepted THEN rejected:=rejected+1; CONTINUE; END IF;
 INSERT INTO public.discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,ranking_policy_version,request_id,session_id,location_scope,query_present,query_len_bucket,user_id,environment,traffic_class,client_ts,provenance_origin_id,canary_run_id)
 VALUES(x.event_key,e->>'event_name',e->>'module',(e->>'entity_id')::uuid,e->>'surface',(e->>'slot')::int,e->>'ranking_policy_version',(e->>'request_id')::uuid,(e->>'session_id')::uuid,e->>'location_scope',(e->>'query_present')::boolean,e->>'query_len_bucket',_verified_user_id,o.environment,cls,to_timestamp((e->>'client_ts')::numeric/1000),o.id,r.id) ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS ins=ROW_COUNT;
 IF ins<>1 THEN rejected:=rejected+1; CONTINUE; END IF;
 UPDATE public.discovery_canary_expectations_v1 SET accepted_at=clock_timestamp() WHERE event_key=x.event_key;
 UPDATE public.discovery_canary_runs_v1 SET accepted_count=accepted_count+1 WHERE id=r.id RETURNING * INTO r;
 accepted:=accepted+1;
 END LOOP;
 RETURN jsonb_build_object('disabled',false,'accepted',accepted,'rejected',rejected,'duplicates',duplicates);
 END IF;
 RETURN public.discovery_ingest_live_service_v1(_origin_id,_verified_user_id,_bot_heuristic,_events);
END $$;
REVOKE ALL ON FUNCTION public.discovery_ingest_service_v1(uuid,uuid,boolean,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.discovery_ingest_service_v1(uuid,uuid,boolean,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.discovery_measurement_summary_v1(_days integer DEFAULT 7)
RETURNS TABLE(module text,event_name text,traffic_class text,events bigint,sessions bigint) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public, pg_temp AS $$
BEGIN
 IF NOT public.analytics_is_measurement_staff_v1() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT d.module,d.event_name,d.traffic_class,count(*)::bigint,count(DISTINCT d.session_id)::bigint FROM public.discovery_events_v1 d WHERE d.canary_run_id IS NULL AND d.received_at>=now()-make_interval(days=>greatest(1,least(coalesce(_days,7),90))) GROUP BY 1,2,3 ORDER BY 1,2,3;
END $$;
CREATE OR REPLACE FUNCTION public.discovery_events_retention_v1() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public, pg_temp AS $$
DECLARE n integer; d integer;
BEGIN
 SELECT retention_days INTO d FROM public.analytics_settings WHERE id;
 DELETE FROM public.discovery_events_v1 WHERE canary_run_id IS NULL AND received_at<now()-make_interval(days=>coalesce(d,180));
 GET DIAGNOSTICS n=ROW_COUNT;
 UPDATE public.discovery_events_v1 e SET user_id=NULL WHERE e.canary_run_id IS NULL AND e.user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=e.user_id);
 RETURN n;
END $$;
CREATE OR REPLACE FUNCTION public.discovery_ingestion_readiness_v1() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public, pg_temp AS $$
BEGIN
 IF NOT public.analytics_is_measurement_staff_v1() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('ingest_enabled',coalesce((SELECT ingest_enabled FROM public.analytics_settings WHERE id),false),'gateway_ready',NOT has_function_privilege('anon','public.discovery_track_v1(jsonb)','EXECUTE') AND NOT has_function_privilege('authenticated','public.discovery_track_v1(jsonb)','EXECUTE') AND has_function_privilege('service_role','public.discovery_ingest_service_v1(uuid,uuid,boolean,jsonb)','EXECUTE'),
 'origins',(SELECT jsonb_agg(jsonb_build_object('id',id,'origin',origin,'environment',environment,'enabled',enabled,'collection_allowed',collection_allowed,'canary_active',canary_run_id IS NOT NULL AND canary_expires_at>clock_timestamp(),'canary_expires_at',canary_expires_at) ORDER BY origin) FROM public.discovery_ingestion_origins_v1),
 'normal_events',(SELECT count(*) FROM public.discovery_events_v1 WHERE canary_run_id IS NULL),'canary_events',(SELECT count(*) FROM public.discovery_events_v1 WHERE canary_run_id IS NOT NULL),
 'last_canary',(SELECT jsonb_build_object('status',CASE WHEN status='active' AND expires_at<=clock_timestamp() THEN 'expired' ELSE status END,'accepted',accepted_count,'max',max_accepted,'expires_at',expires_at,'closed_at',closed_at,'anonymous_verified',EXISTS(SELECT 1 FROM public.discovery_events_v1 e JOIN public.discovery_canary_expectations_v1 x ON x.event_key=e.event_key WHERE e.canary_run_id=r.id AND x.identity_class='anonymous' AND e.user_id IS NULL),'authenticated_verified',EXISTS(SELECT 1 FROM public.discovery_events_v1 e JOIN public.discovery_canary_expectations_v1 x ON x.event_key=e.event_key WHERE e.canary_run_id=r.id AND x.identity_class='authenticated' AND e.user_id=x.verified_user_id AND e.traffic_class='internal')) FROM public.discovery_canary_runs_v1 r ORDER BY created_at DESC LIMIT 1));
END $$;