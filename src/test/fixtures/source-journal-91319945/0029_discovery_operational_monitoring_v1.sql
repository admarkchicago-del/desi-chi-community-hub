CREATE FUNCTION public.discovery_operational_monitoring_v1()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public, pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF NOT public.analytics_is_measurement_staff_v1() THEN
  RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501';
 END IF;
 WITH cfg AS (SELECT ingest_enabled, retention_days FROM public.analytics_settings WHERE id),
 normal AS (SELECT received_at,event_name,module FROM public.discovery_events_v1 WHERE canary_run_id IS NULL),
 table_drift AS (
 SELECT count(*) n FROM pg_class c CROSS JOIN unnest(ARRAY['anon','authenticated']) r
 WHERE c.relnamespace='public'::regnamespace AND c.relname=ANY(ARRAY['analytics_settings','discovery_events_v1','discovery_ingestion_origins_v1','discovery_canary_runs_v1','discovery_canary_expectations_v1','discovery_canary_runner_v1','discovery_canary_runner_v2'])
 AND (has_table_privilege(r,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') OR has_any_column_privilege(r,c.oid,'SELECT,INSERT,UPDATE,REFERENCES'))
 ), boundary_drift AS (
 SELECT count(*) n FROM pg_proc p CROSS JOIN unnest(ARRAY['anon','authenticated']) r
 WHERE p.pronamespace='public'::regnamespace AND p.proname ~ '^discovery_(track|ingest|canary|events_retention)'
 AND p.proname <> 'discovery_ingestion_readiness_v1' AND has_function_privilege(r,p.oid,'EXECUTE')
 ), runners AS (
 SELECT enabled,prepared,used_at,disabled_at FROM public.discovery_canary_runner_v1
 UNION ALL SELECT enabled,prepared,used_at,disabled_at FROM public.discovery_canary_runner_v2
 )
 SELECT jsonb_build_object(
 'schema_version',1,
 'ingest_enabled',(SELECT ingest_enabled FROM cfg), 'retention_days',(SELECT retention_days FROM cfg),
 'origins',(SELECT jsonb_build_object('configured',count(*),'enabled',count(*) FILTER(WHERE enabled),'blocked',count(*) FILTER(WHERE NOT collection_allowed),'open',count(*) FILTER(WHERE collection_allowed),'canary_pointers',count(*) FILTER(WHERE canary_run_id IS NOT NULL OR canary_expires_at IS NOT NULL)) FROM public.discovery_ingestion_origins_v1),
 'normal_volume',(SELECT jsonb_build_object('last_1h',count(*) FILTER(WHERE received_at>=now()-interval '1 hour' AND received_at<=now()),'last_24h',count(*) FILTER(WHERE received_at>=now()-interval '24 hours' AND received_at<=now()),'last_7d',count(*) FILTER(WHERE received_at>=now()-interval '7 days' AND received_at<=now()),'all_time',count(*),'latest_at',max(received_at)) FROM normal),
 'retained_canary_total',(SELECT count(*) FROM public.discovery_events_v1 WHERE canary_run_id IS NOT NULL),
 'counts_24h',coalesce((SELECT jsonb_agg(jsonb_build_object('event_name',event_name,'module',module,'events',n) ORDER BY module,event_name) FROM (SELECT event_name,module,count(*) n FROM normal WHERE received_at>=now()-interval '24 hours' AND received_at<=now() GROUP BY event_name,module) x),'[]'::jsonb),
 'retention_overdue_normal',(SELECT count(*) FROM normal WHERE received_at<now()-make_interval(days=>(SELECT retention_days FROM cfg))),
 'grants',jsonb_build_object('browser_table_drift',(SELECT n FROM table_drift),'browser_boundary_drift',(SELECT n FROM boundary_drift),'service_ingestion_execute',has_function_privilege('service_role','public.discovery_ingest_service_v1(uuid,uuid,boolean,jsonb)','EXECUTE')),
 'runners',(SELECT jsonb_build_object('configured',count(*),'consumed',count(*) FILTER(WHERE prepared AND used_at IS NOT NULL),'disabled',count(*) FILTER(WHERE NOT enabled AND disabled_at IS NOT NULL),'enabled',count(*) FILTER(WHERE enabled)) FROM runners),
 'platform_slis',jsonb_build_object('edge_latency','unavailable','edge_http_errors','unavailable','platform_log_redaction','not_certified','distributed_rate_limiting','not_certified')
 ) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.discovery_operational_monitoring_v1() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.discovery_operational_monitoring_v1() TO authenticated;
COMMENT ON FUNCTION public.discovery_operational_monitoring_v1() IS 'H5.4c staff-gated read-only aggregates. No activation, identities, raw rows or platform SLI certification. Canary rows excluded from normal windows and retention.';
