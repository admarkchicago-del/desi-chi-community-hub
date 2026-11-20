-- H5.2 isolated review correction: JSON null must never satisfy the v1 schema guard.
-- Preserve applied 0023 byte-for-byte; this additive wrapper closes SQL three-valued logic.
CREATE OR REPLACE FUNCTION public.discovery_event_valid_v1(e jsonb) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path=public, pg_temp AS $$
DECLARE keys text[] := ARRAY['schema_version','event_key','event_name','module','entity_id','surface','slot','request_id','ranking_policy_version','session_id','location_scope','query_present','query_len_bucket','client_ts']; k text;
BEGIN
 IF e IS NULL OR jsonb_typeof(e)<>'object' THEN RETURN false; END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(e))<>14 OR NOT e ?& keys THEN RETURN false; END IF;
 IF e->'schema_version' IS DISTINCT FROM '1'::jsonb THEN RETURN false; END IF;
 FOREACH k IN ARRAY ARRAY['event_name','module','surface','location_scope','query_len_bucket'] LOOP
  IF jsonb_typeof(e->k)<>'string' THEN RETURN false; END IF;
 END LOOP;
 IF e->>'event_name' NOT IN ('card_impression','card_open')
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
 RETURN true;
EXCEPTION WHEN others THEN RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.discovery_event_valid_v1(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discovery_event_valid_v1(jsonb) TO service_role;