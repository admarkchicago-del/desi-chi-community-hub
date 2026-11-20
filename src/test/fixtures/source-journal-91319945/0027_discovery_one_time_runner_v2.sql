CREATE TABLE IF NOT EXISTS public.discovery_canary_runner_v2 (
 id boolean PRIMARY KEY DEFAULT true CHECK(id), enabled boolean NOT NULL DEFAULT true,
 prepared boolean NOT NULL DEFAULT false, run_id uuid REFERENCES public.discovery_canary_runs_v1(id),
 used_at timestamptz, disabled_at timestamptz,
 CHECK(prepared=(run_id IS NOT NULL)), CHECK(enabled OR disabled_at IS NOT NULL)
);
GRANT ALL ON public.discovery_canary_runner_v2 TO service_role;
REVOKE ALL ON public.discovery_canary_runner_v2 FROM PUBLIC,anon,authenticated;
ALTER TABLE public.discovery_canary_runner_v2 ENABLE ROW LEVEL SECURITY;
-- Additive singleton backfill from the existing configuration identity. Reruns never re-arm.
INSERT INTO public.discovery_canary_runner_v2(id) SELECT id FROM public.analytics_settings WHERE id ON CONFLICT(id) DO NOTHING;
COMMENT ON TABLE public.discovery_canary_runner_v2 IS 'Second explicitly authorized one-use preview runner; v1 aborted audit remains immutable to v2. No rearm interface.';
CREATE OR REPLACE FUNCTION public.discovery_canary_runner_prepare_v2(_verified_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public, pg_temp AS $$
DECLARE g public.discovery_canary_runner_v2%ROWTYPE; oid uuid; a uuid; b uuid; bm text; r jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(5200023);
 SELECT * INTO g FROM public.discovery_canary_runner_v2 WHERE id FOR UPDATE;
 IF NOT FOUND OR NOT g.enabled OR g.prepared OR g.run_id IS NOT NULL OR g.used_at IS NOT NULL OR g.disabled_at IS NOT NULL
 OR _verified_user_id IS NULL OR NOT public.analytics_is_internal_v1(_verified_user_id)
 OR NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_verified_user_id AND role IN ('admin','super_admin','sales_admin'))
 OR coalesce((SELECT ingest_enabled FROM public.analytics_settings WHERE id),true)
 OR (SELECT count(*) FROM public.discovery_ingestion_origins_v1)<>2
 OR EXISTS(SELECT 1 FROM public.discovery_ingestion_origins_v1 WHERE collection_allowed OR canary_run_id IS NOT NULL OR canary_expires_at IS NOT NULL)
 OR NOT EXISTS(SELECT 1 FROM public.discovery_ingestion_origins_v1 WHERE environment='production' AND origin='https://desiheraldusa.lovable.app' AND enabled AND NOT collection_allowed)
 OR NOT EXISTS(SELECT 1 FROM public.discovery_canary_runner_v1 v JOIN public.discovery_canary_runs_v1 h ON h.id=v.run_id JOIN public.discovery_ingestion_origins_v1 o ON o.id=h.origin_id
 WHERE v.id AND NOT v.enabled AND v.prepared AND v.used_at IS NOT NULL AND v.disabled_at IS NOT NULL
 AND h.status='aborted' AND h.accepted_count=0 AND h.max_accepted=2 AND h.closed_at IS NOT NULL
 AND o.environment='preview' AND o.origin='https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app'
 AND (SELECT count(*) FROM public.discovery_canary_expectations_v1 x WHERE x.run_id=h.id AND x.accepted_at IS NULL)=2)
 OR (SELECT count(*) FROM public.discovery_canary_runs_v1)<>1
 OR (SELECT count(*) FROM public.discovery_canary_expectations_v1)<>2
 OR EXISTS(SELECT 1 FROM public.discovery_canary_runs_v1 WHERE status='active' OR closed_at IS NULL)
 OR EXISTS(SELECT 1 FROM public.discovery_events_v1)
 THEN RAISE EXCEPTION 'Runner preparation refused' USING ERRCODE='42501'; END IF;
 SELECT id INTO oid FROM public.discovery_ingestion_origins_v1 WHERE environment='preview' AND origin='https://id-preview--b6ea0a2c-8b1b-4b90-adde-9e9dc0b7fd68.lovable.app' AND enabled AND NOT collection_allowed;
 IF oid IS NULL THEN RAISE EXCEPTION 'Runner preparation refused' USING ERRCODE='42501'; END IF;
 SELECT id INTO a FROM public.businesses WHERE public.saved_public_eligible_v1('directory',id) ORDER BY id LIMIT 1;
 SELECT id INTO b FROM public.news_articles WHERE public.saved_public_eligible_v1('news',id) ORDER BY id LIMIT 1; bm:='news';
 -- Stable fallback: a second eligible Directory entity, never a fabricated record.
 IF b IS NULL THEN SELECT id INTO b FROM public.businesses WHERE id<>a AND public.saved_public_eligible_v1('directory',id) ORDER BY id LIMIT 1; bm:='directory'; END IF;
 IF a IS NULL OR b IS NULL THEN RAISE EXCEPTION 'Runner supply unavailable' USING ERRCODE='22023'; END IF;
 r:=public.discovery_canary_begin_v1(oid,'directory',a,bm,b,_verified_user_id,300);
 UPDATE public.discovery_canary_runner_v2 SET prepared=true,run_id=(r->>'run_id')::uuid WHERE id;
 RETURN jsonb_build_object('run_id',r->'run_id','expires_at',r->'expires_at',
 'anonymous',(SELECT envelope FROM public.discovery_canary_expectations_v1 WHERE run_id=(r->>'run_id')::uuid AND identity_class='anonymous'),
 'authenticated',(SELECT envelope FROM public.discovery_canary_expectations_v1 WHERE run_id=(r->>'run_id')::uuid AND identity_class='authenticated'));
END $$;
REVOKE ALL ON FUNCTION public.discovery_canary_runner_prepare_v2(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.discovery_canary_runner_prepare_v2(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.discovery_canary_runner_finish_v2(_verified_user_id uuid,_run_id uuid,_abort boolean)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public, pg_temp AS $$
DECLARE g public.discovery_canary_runner_v2%ROWTYPE; r jsonb; safe boolean;
BEGIN
 PERFORM pg_advisory_xact_lock(5200023);
 SELECT * INTO g FROM public.discovery_canary_runner_v2 WHERE id FOR UPDATE;
 IF NOT FOUND OR NOT g.prepared OR _run_id IS NULL OR g.run_id IS DISTINCT FROM _run_id OR _abort IS NULL OR _verified_user_id IS NULL
 OR NOT EXISTS(SELECT 1 FROM public.discovery_canary_expectations_v1 WHERE run_id=_run_id AND identity_class='authenticated' AND verified_user_id=_verified_user_id)
 THEN RAISE EXCEPTION 'Runner finish refused' USING ERRCODE='42501'; END IF;
 -- Close all preview pointers BEFORE audit/status work; independent TTL is the crash boundary.
 UPDATE public.discovery_ingestion_origins_v1 SET canary_run_id=NULL,canary_expires_at=NULL,collection_allowed=false WHERE environment='preview';
 UPDATE public.discovery_canary_runner_v2 SET enabled=false,used_at=coalesce(used_at,clock_timestamp()),disabled_at=coalesce(disabled_at,clock_timestamp()) WHERE id;
 safe:=NOT coalesce((SELECT ingest_enabled FROM public.analytics_settings WHERE id),true)
 AND NOT EXISTS(SELECT 1 FROM public.discovery_ingestion_origins_v1 WHERE collection_allowed OR canary_run_id IS NOT NULL OR canary_expires_at IS NOT NULL)
 AND (SELECT count(*) FROM public.discovery_events_v1 WHERE canary_run_id=_run_id)=2
 AND NOT EXISTS(SELECT 1 FROM public.discovery_events_v1 WHERE canary_run_id IS DISTINCT FROM _run_id);
 r:=public.discovery_canary_close_v1(_run_id,_abort OR NOT safe);
 RETURN jsonb_build_object('status',r->'status','accepted',r->'accepted','max',r->'max','disabled',true);
END $$;
REVOKE ALL ON FUNCTION public.discovery_canary_runner_finish_v2(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.discovery_canary_runner_finish_v2(uuid,uuid,boolean) TO service_role;
