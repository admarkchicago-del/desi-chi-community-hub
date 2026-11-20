-- H5.2 foundation: no activation. Exact origins are readiness configuration only.
CREATE TABLE IF NOT EXISTS public.discovery_ingestion_origins_v1 (
  id uuid PRIMARY KEY,
  origin text NOT NULL UNIQUE CHECK (origin ~ '^https://[a-z0-9.-]+$'),
  environment text NOT NULL CHECK (environment IN ('preview','production')),
  enabled boolean NOT NULL DEFAULT true,
  collection_allowed boolean NOT NULL DEFAULT false
);
GRANT ALL ON public.discovery_ingestion_origins_v1 TO service_role;
REVOKE ALL ON public.discovery_ingestion_origins_v1 FROM PUBLIC, anon, authenticated;
ALTER TABLE public.discovery_ingestion_origins_v1 ENABLE ROW LEVEL SECURITY;
-- Additive new configuration backfill. Reruns never widen existing permissions.
INSERT INTO public.discovery_ingestion_origins_v1(id,origin,environment)
SELECT id::uuid, origin, environment FROM (VALUES
 ('52000000-0000-4000-8000-000000000001','https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app','preview'),
 ('52000000-0000-4000-8000-000000000002','https://desiheraldusa.lovable.app','production')
) AS seed(id,origin,environment) ON CONFLICT DO NOTHING;
ALTER TABLE public.discovery_events_v1 ADD COLUMN IF NOT EXISTS provenance_origin_id uuid REFERENCES public.discovery_ingestion_origins_v1(id);
CREATE INDEX IF NOT EXISTS discovery_events_v1_origin_recent ON public.discovery_events_v1(provenance_origin_id,received_at);
CREATE INDEX IF NOT EXISTS discovery_events_v1_verified_user_recent ON public.discovery_events_v1(user_id,received_at) WHERE user_id IS NOT NULL;
-- Validation fails safely if historical data is incompatible; no row rewriting.
ALTER TABLE public.discovery_events_v1 VALIDATE CONSTRAINT discovery_events_v1_event_name_check;
REVOKE ALL ON FUNCTION public.discovery_track_v1(jsonb) FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON FUNCTION public.discovery_track_v1(jsonb) IS 'Deprecated: browser ingestion only via ingest-discovery-events; no caller grants.';

CREATE OR REPLACE FUNCTION public.discovery_event_valid_v1(e jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=public, pg_temp AS $$
DECLARE keys text[] := ARRAY['schema_version','event_key','event_name','module','entity_id','surface','slot','request_id','ranking_policy_version','session_id','location_scope','query_present','query_len_bucket','client_ts']; k text;
BEGIN
 IF e IS NULL OR jsonb_typeof(e)<>'object' THEN RETURN false; END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(e))<>14 OR NOT e ?& keys THEN RETURN false; END IF;
 FOREACH k IN ARRAY ARRAY['event_name','module','surface','location_scope','query_len_bucket'] LOOP
  IF jsonb_typeof(e->k)<>'string' THEN RETURN false; END IF;
 END LOOP;
 IF e->'schema_version'<>'1'::jsonb OR e->>'event_name' NOT IN ('card_impression','card_open')
 OR e->>'module' NOT IN ('directory','marketplace','news','reels','tv','events','jobs','deals')
 OR e->>'surface' NOT IN ('home_rail','home_highlight','search_results')
 OR e->>'location_scope' NOT IN ('none','state','city')
 OR e->>'query_len_bucket' NOT IN ('none','short','medium','long') THEN RETURN false; END IF;
 FOREACH k IN ARRAY ARRAY['event_key','entity_id','session_id'] LOOP
  IF jsonb_typeof(e->k)<>'string' OR e->>k !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RETURN false; END IF;
 END LOOP;
 IF e->'request_id'<>'null'::jsonb AND (jsonb_typeof(e->'request_id')<>'string' OR e->>'request_id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') THEN RETURN false; END IF;
 IF e->'ranking_policy_version'<>'null'::jsonb AND e->'ranking_policy_version'<>'"discovery-h2.1"'::jsonb THEN RETURN false; END IF;
 IF jsonb_typeof(e->'slot')<>'number' OR e->>'slot' !~ '^[0-9]+$' OR (e->>'slot')::numeric NOT BETWEEN 0 AND 199
 OR jsonb_typeof(e->'client_ts')<>'number' OR e->>'client_ts' !~ '^[0-9]+$' OR (e->>'client_ts')::numeric NOT BETWEEN 0 AND 8640000000000000
 OR jsonb_typeof(e->'query_present')<>'boolean' OR ((e->>'query_present')::boolean <> (e->>'query_len_bucket'<>'none')) THEN RETURN false; END IF;
 RETURN coalesce(true,false);
EXCEPTION WHEN others THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.discovery_event_valid_v1(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discovery_event_valid_v1(jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.discovery_ingest_service_v1(_origin_id uuid,_verified_user_id uuid,_bot_heuristic boolean,_events jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public, pg_temp AS $$
DECLARE o public.discovery_ingestion_origins_v1%ROWTYPE; e jsonb; accepted int:=0; rejected int:=0; duplicates int:=0; ins int; cls text; ts timestamptz; sid uuid;
BEGIN
 SELECT * INTO o FROM public.discovery_ingestion_origins_v1 WHERE id=_origin_id AND enabled FOR SHARE;
 IF NOT FOUND OR NOT o.collection_allowed OR NOT coalesce((SELECT ingest_enabled FROM public.analytics_settings WHERE id),false) THEN
  RETURN jsonb_build_object('disabled',true,'accepted',0,'rejected',0,'duplicates',0); END IF;
 IF _events IS NULL OR jsonb_typeof(_events)<>'array' THEN RAISE EXCEPTION 'Invalid batch' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(_events) NOT BETWEEN 1 AND 25 OR octet_length(_events::text)>32768 THEN RAISE EXCEPTION 'Invalid batch' USING ERRCODE='22023'; END IF;
 FOR e IN SELECT * FROM jsonb_array_elements(_events) LOOP
  IF NOT public.discovery_event_valid_v1(e) THEN RAISE EXCEPTION 'Invalid event' USING ERRCODE='22023'; END IF;
  ts:=to_timestamp((e->>'client_ts')::numeric/1000);
  IF ts < now()-interval '1 day' OR ts > now()+interval '5 minutes' THEN RAISE EXCEPTION 'Invalid timestamp' USING ERRCODE='22023'; END IF;
 END LOOP;
 -- A fixed global lock serializes these small batches across origin/user/session combinations.
 -- Session ids are rotatable abuse friction, not authenticated identity. No IP stored.
 PERFORM pg_advisory_xact_lock(5200023);
 cls:=CASE WHEN public.analytics_is_internal_v1(_verified_user_id) THEN 'internal' WHEN coalesce(_bot_heuristic,false) THEN 'bot' ELSE 'public' END;
 FOR e IN SELECT * FROM jsonb_array_elements(_events) LOOP
  IF EXISTS(SELECT 1 FROM public.discovery_events_v1 WHERE event_key=(e->>'event_key')::uuid) THEN duplicates:=duplicates+1; CONTINUE; END IF;
  sid:=(e->>'session_id')::uuid;
  IF NOT public.saved_public_eligible_v1(e->>'module',(e->>'entity_id')::uuid)
   OR (SELECT count(*) FROM public.discovery_events_v1 WHERE session_id=sid AND received_at>now()-interval '1 hour')>=200
   OR (_verified_user_id IS NOT NULL AND (SELECT count(*) FROM public.discovery_events_v1 WHERE user_id=_verified_user_id AND received_at>now()-interval '1 hour')>=500)
   OR (SELECT count(*) FROM public.discovery_events_v1 WHERE provenance_origin_id=o.id AND received_at>now()-interval '1 hour')>=10000 THEN rejected:=rejected+1; CONTINUE; END IF;
  INSERT INTO public.discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,ranking_policy_version,request_id,session_id,location_scope,query_present,query_len_bucket,user_id,environment,traffic_class,client_ts,provenance_origin_id)
  VALUES((e->>'event_key')::uuid,e->>'event_name',e->>'module',(e->>'entity_id')::uuid,e->>'surface',(e->>'slot')::int,e->>'ranking_policy_version',(e->>'request_id')::uuid,sid,e->>'location_scope',(e->>'query_present')::boolean,e->>'query_len_bucket',_verified_user_id,o.environment,cls,to_timestamp((e->>'client_ts')::numeric/1000),o.id)
  ON CONFLICT(event_key) DO NOTHING;
  GET DIAGNOSTICS ins=ROW_COUNT;
  IF ins=1 THEN accepted:=accepted+1; ELSE duplicates:=duplicates+1; END IF;
 END LOOP;
 RETURN jsonb_build_object('disabled',false,'accepted',accepted,'rejected',rejected,'duplicates',duplicates);
END $$;
REVOKE ALL ON FUNCTION public.discovery_ingest_service_v1(uuid,uuid,boolean,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discovery_ingest_service_v1(uuid,uuid,boolean,jsonb) TO service_role;
COMMENT ON COLUMN public.discovery_events_v1.traffic_class IS 'Server-derived staff/public; bot is a spoofable User-Agent heuristic, never authorization.';
COMMENT ON COLUMN public.discovery_events_v1.provenance_origin_id IS 'Exact server-observed Origin configuration identity; not cryptographic authenticity.';

CREATE OR REPLACE FUNCTION public.discovery_ingestion_readiness_v1() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public, pg_temp AS $$
BEGIN
 IF NOT public.analytics_is_measurement_staff_v1() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('ingest_enabled',coalesce((SELECT ingest_enabled FROM public.analytics_settings WHERE id),false),
 'gateway_ready',NOT has_function_privilege('anon','public.discovery_track_v1(jsonb)','EXECUTE') AND NOT has_function_privilege('authenticated','public.discovery_track_v1(jsonb)','EXECUTE') AND has_function_privilege('service_role','public.discovery_ingest_service_v1(uuid,uuid,boolean,jsonb)','EXECUTE'),
 'origins',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'origin',origin,'environment',environment,'enabled',enabled,'collection_allowed',collection_allowed) ORDER BY origin) FROM public.discovery_ingestion_origins_v1),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.discovery_ingestion_readiness_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.discovery_ingestion_readiness_v1() TO authenticated;