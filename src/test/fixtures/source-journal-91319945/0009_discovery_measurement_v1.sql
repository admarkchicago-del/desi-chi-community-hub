CREATE TABLE public.analytics_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  environment text NOT NULL DEFAULT 'production' CHECK (environment IN ('production','preview','development')),
  ingest_enabled boolean NOT NULL DEFAULT true,
  retention_days integer NOT NULL DEFAULT 180 CHECK (retention_days BETWEEN 30 AND 730),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT ALL ON public.analytics_settings TO service_role;
ALTER TABLE public.analytics_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.analytics_settings(id) VALUES (true) ON CONFLICT DO NOTHING;

CREATE TABLE public.discovery_events_v1 (
  event_key uuid PRIMARY KEY,
  schema_version smallint NOT NULL DEFAULT 1,
  event_name text NOT NULL CHECK (event_name IN ('card_impression','card_open','save_set','save_unset')),
  module text NOT NULL CHECK (module IN ('directory','marketplace','news','reels','tv','events','jobs','deals')),
  entity_id uuid NOT NULL,
  surface text NOT NULL CHECK (surface IN ('home_rail','home_highlight','search_results','search_suggest')),
  slot smallint NOT NULL CHECK (slot BETWEEN 0 AND 199),
  ranking_policy_version text CHECK (char_length(ranking_policy_version) <= 32),
  request_id uuid,
  session_id uuid NOT NULL,
  is_sponsored boolean NOT NULL DEFAULT false,
  location_scope text NOT NULL DEFAULT 'none' CHECK (location_scope IN ('none','state','city')),
  user_id uuid,
  environment text NOT NULL,
  traffic_class text NOT NULL CHECK (traffic_class IN ('public','internal','bot')),
  client_ts timestamptz,
  received_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.discovery_events_v1 TO service_role;
ALTER TABLE public.discovery_events_v1 ENABLE ROW LEVEL SECURITY;
CREATE INDEX discovery_events_v1_session_recent ON public.discovery_events_v1(session_id, received_at DESC);
CREATE INDEX discovery_events_v1_week ON public.discovery_events_v1(received_at DESC, module, event_name);
CREATE INDEX discovery_events_v1_user ON public.discovery_events_v1(user_id) WHERE user_id IS NOT NULL;
COMMENT ON TABLE public.discovery_events_v1 IS 'Operational discovery measurement (H5). Not training labels. No PII, query text, titles or place names by design.';

CREATE FUNCTION public.analytics_is_internal_v1(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT _uid IS NOT NULL AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=_uid AND r.role IN ('admin','super_admin','editor','sales_admin','moderator','content_manager'))
$$;
REVOKE ALL ON FUNCTION public.analytics_is_internal_v1(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.analytics_is_measurement_staff_v1() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.role IN ('admin','super_admin','sales_admin'))
$$;
REVOKE ALL ON FUNCTION public.analytics_is_measurement_staff_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.analytics_is_measurement_staff_v1() TO authenticated;

CREATE FUNCTION public.discovery_track_v1(_events jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public AS $$
DECLARE
  cfg public.analytics_settings%ROWTYPE;
  uid uuid := auth.uid();
  ua text;
  cls text;
  e jsonb;
  accepted integer := 0;
  rejected integer := 0;
  v_key uuid; v_name text; v_module text; v_entity uuid; v_surface text; v_slot integer; v_session uuid; v_request uuid; v_policy text; v_scope text; v_ts timestamptz;
  recent integer;
BEGIN
  SELECT * INTO cfg FROM public.analytics_settings WHERE id;
  IF NOT FOUND OR NOT cfg.ingest_enabled THEN RETURN jsonb_build_object('accepted',0,'rejected',0,'disabled',true); END IF;
  IF _events IS NULL OR jsonb_typeof(_events) <> 'array' THEN RETURN jsonb_build_object('accepted',0,'rejected',0,'disabled',false); END IF;
  IF jsonb_array_length(_events) > 200 THEN RETURN jsonb_build_object('accepted',0,'rejected',jsonb_array_length(_events),'disabled',false); END IF;
  BEGIN ua := lower(coalesce(current_setting('request.headers', true)::json->>'user-agent','')); EXCEPTION WHEN others THEN ua := ''; END;
  cls := CASE WHEN ua ~ '(bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python-requests)' THEN 'bot'
              WHEN public.analytics_is_internal_v1(uid) THEN 'internal' ELSE 'public' END;
  FOR e IN SELECT * FROM jsonb_array_elements(_events) LOOP
    BEGIN
      IF jsonb_typeof(e) <> 'object' OR coalesce((e->>'schema_version')::int,0) <> 1 THEN rejected := rejected+1; CONTINUE; END IF;
      v_key := (e->>'event_key')::uuid; v_name := e->>'event_name'; v_module := e->>'module'; v_entity := (e->>'entity_id')::uuid;
      v_surface := e->>'surface'; v_slot := (e->>'slot')::int; v_session := (e->>'session_id')::uuid;
      v_request := nullif(e->>'request_id','')::uuid; v_policy := left(nullif(e->>'ranking_policy_version',''),32);
      v_scope := coalesce(e->>'location_scope','none');
      v_ts := CASE WHEN e ? 'client_ts' THEN to_timestamp((e->>'client_ts')::bigint/1000.0) END;
      IF v_key IS NULL OR v_entity IS NULL OR v_session IS NULL
         OR v_name NOT IN ('card_impression','card_open','save_set','save_unset')
         OR v_module NOT IN ('directory','marketplace','news','reels','tv','events','jobs','deals')
         OR v_surface NOT IN ('home_rail','home_highlight','search_results','search_suggest')
         OR v_slot IS NULL OR v_slot < 0 OR v_slot > 199
         OR v_scope NOT IN ('none','state','city') THEN rejected := rejected+1; CONTINUE; END IF;
      IF v_name IN ('save_set','save_unset') AND uid IS NULL THEN rejected := rejected+1; CONTINUE; END IF;
      IF v_name <> 'save_unset' AND NOT public.saved_public_eligible_v1(v_module, v_entity) THEN rejected := rejected+1; CONTINUE; END IF;
      SELECT count(*) INTO recent FROM public.discovery_events_v1 WHERE session_id=v_session AND received_at > now()-interval '1 hour';
      IF recent >= 2000 THEN rejected := rejected+1; CONTINUE; END IF;
      IF v_ts IS NOT NULL AND (v_ts > now()+interval '5 minutes' OR v_ts < now()-interval '1 day') THEN v_ts := NULL; END IF;
      INSERT INTO public.discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,ranking_policy_version,request_id,session_id,is_sponsored,location_scope,user_id,environment,traffic_class,client_ts)
      VALUES (v_key,v_name,v_module,v_entity,v_surface,v_slot,v_policy,v_request,v_session,
        (v_module='reels' AND EXISTS(SELECT 1 FROM public.reel_promotions p WHERE p.reel_id=v_entity AND p.status::text='active')),
        v_scope,uid,cfg.environment,cls,v_ts)
      ON CONFLICT (event_key) DO NOTHING;
      accepted := accepted+1;
    EXCEPTION WHEN others THEN rejected := rejected+1;
    END;
  END LOOP;
  RETURN jsonb_build_object('accepted',accepted,'rejected',rejected,'disabled',false);
END $$;
REVOKE ALL ON FUNCTION public.discovery_track_v1(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.discovery_track_v1(jsonb) TO anon, authenticated;

CREATE FUNCTION public.discovery_weekly_leads_v1(_weeks integer DEFAULT 8)
RETURNS TABLE(week_start date, module text, owner_kind text, owner_ref uuid, qualified_leads bigint, contact_intent bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.analytics_is_measurement_staff_v1() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
  RETURN QUERY
  WITH since AS (SELECT (date_trunc('week', now()) - make_interval(weeks => greatest(1, least(coalesce(_weeks,8), 52)) - 1))::timestamptz AS t),
  q AS (
    SELECT date_trunc('week', l.created_at)::date w, 'directory'::text m, 'business'::text k, l.business_id o, 1 ql, 0 ci
      FROM public.leads l, since WHERE l.created_at >= since.t AND l.business_id IS NOT NULL
    UNION ALL
    SELECT date_trunc('week', i.created_at)::date, 'marketplace', 'seller', i.seller_user_id, 1, 0
      FROM public.marketplace_inquiries i JOIN public.classifieds_listings cl ON cl.id=i.listing_id, since
      WHERE i.created_at >= since.t AND cl.is_test = false AND NOT public.analytics_is_internal_v1(i.buyer_user_id)
    UNION ALL
    SELECT date_trunc('week', a.applied_at)::date, 'jobs', 'employer', j.employer_id, 1, 0
      FROM public.job_applications a JOIN public.jobs j ON j.id=a.job_id JOIN public.employers em ON em.id=j.employer_id, since
      WHERE a.applied_at >= since.t AND coalesce(j.is_test,false)=false AND coalesce(em.is_test,false)=false
    UNION ALL
    SELECT date_trunc('week', d.occurred_at)::date, 'directory', 'business', d.business_id, 0, 1
      FROM public.directory_events d, since WHERE d.occurred_at >= since.t AND d.business_id IS NOT NULL
        AND d.environment::text='production' AND d.event_type::text IN ('phone_clicked','website_clicked')
    UNION ALL
    SELECT date_trunc('week', d.occurred_at)::date, 'deals', 'business', d.business_id, 0, 1
      FROM public.deal_events d, since WHERE d.occurred_at >= since.t AND d.business_id IS NOT NULL
        AND d.environment::text='production' AND coalesce(d.is_staff_view,false)=false AND coalesce(d.is_owner_view,false)=false
        AND d.event_type::text IN ('deals_phone_click','deals_website_click')
  )
  SELECT q.w, q.m, q.k, q.o, sum(q.ql)::bigint, sum(q.ci)::bigint FROM q GROUP BY 1,2,3,4 ORDER BY 1 DESC, 5 DESC, 2, 4;
END $$;
REVOKE ALL ON FUNCTION public.discovery_weekly_leads_v1(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.discovery_weekly_leads_v1(integer) TO authenticated;

CREATE FUNCTION public.owner_weekly_leads_v1(_weeks integer DEFAULT 8)
RETURNS TABLE(week_start date, module text, qualified_leads bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  RETURN QUERY
  WITH since AS (SELECT (date_trunc('week', now()) - make_interval(weeks => greatest(1, least(coalesce(_weeks,8), 52)) - 1))::timestamptz AS t),
  q AS (
    SELECT date_trunc('week', l.created_at)::date w, 'directory'::text m FROM public.leads l JOIN public.businesses b ON b.id=l.business_id, since WHERE b.owner_id=uid AND l.created_at>=since.t
    UNION ALL
    SELECT date_trunc('week', i.created_at)::date, 'marketplace' FROM public.marketplace_inquiries i, since WHERE i.seller_user_id=uid AND i.created_at>=since.t
    UNION ALL
    SELECT date_trunc('week', a.applied_at)::date, 'jobs' FROM public.job_applications a JOIN public.jobs j ON j.id=a.job_id JOIN public.employers em ON em.id=j.employer_id, since WHERE em.owner_id=uid AND a.applied_at>=since.t
  )
  SELECT q.w, q.m, count(*)::bigint FROM q GROUP BY 1,2 ORDER BY 1 DESC, 2;
END $$;
REVOKE ALL ON FUNCTION public.owner_weekly_leads_v1(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_weekly_leads_v1(integer) TO authenticated;

CREATE FUNCTION public.discovery_measurement_summary_v1(_days integer DEFAULT 7)
RETURNS TABLE(module text, event_name text, traffic_class text, events bigint, sessions bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.analytics_is_measurement_staff_v1() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
  RETURN QUERY SELECT d.module, d.event_name, d.traffic_class, count(*)::bigint, count(DISTINCT d.session_id)::bigint
    FROM public.discovery_events_v1 d
    WHERE d.received_at >= now() - make_interval(days => greatest(1, least(coalesce(_days,7), 90)))
    GROUP BY 1,2,3 ORDER BY 1,2,3;
END $$;
REVOKE ALL ON FUNCTION public.discovery_measurement_summary_v1(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.discovery_measurement_summary_v1(integer) TO authenticated;

CREATE FUNCTION public.analytics_settings_get_v1() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.analytics_settings%ROWTYPE;
BEGIN
  IF NOT public.analytics_is_measurement_staff_v1() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
  SELECT * INTO s FROM public.analytics_settings WHERE id;
  RETURN jsonb_build_object('environment',s.environment,'ingest_enabled',s.ingest_enabled,'retention_days',s.retention_days,'updated_at',s.updated_at);
END $$;
REVOKE ALL ON FUNCTION public.analytics_settings_get_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.analytics_settings_get_v1() TO authenticated;

CREATE FUNCTION public.analytics_set_ingest_v1(_enabled boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.analytics_is_measurement_staff_v1() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
  IF _enabled IS NULL THEN RAISE EXCEPTION 'Invalid value' USING ERRCODE='22023'; END IF;
  UPDATE public.analytics_settings SET ingest_enabled=_enabled, updated_at=now(), updated_by=auth.uid() WHERE id;
  INSERT INTO public.admin_audit_log(actor_id, action, entity_type, entity_id, details)
    SELECT auth.uid(), CASE WHEN _enabled THEN 'analytics.ingest_enabled' ELSE 'analytics.ingest_disabled' END, 'analytics_settings', NULL, '{}'::jsonb
    WHERE EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='admin_audit_log' AND column_name='details');
  RETURN _enabled;
END $$;
REVOKE ALL ON FUNCTION public.analytics_set_ingest_v1(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.analytics_set_ingest_v1(boolean) TO authenticated;

CREATE FUNCTION public.discovery_events_retention_v1() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n integer; d integer;
BEGIN
  SELECT retention_days INTO d FROM public.analytics_settings WHERE id;
  DELETE FROM public.discovery_events_v1 WHERE received_at < now() - make_interval(days => coalesce(d,180));
  GET DIAGNOSTICS n = ROW_COUNT;
  UPDATE public.discovery_events_v1 e SET user_id = NULL WHERE e.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=e.user_id);
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.discovery_events_retention_v1() FROM PUBLIC, anon, authenticated;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname='pg_cron') THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname='discovery-events-retention-v1';
    PERFORM cron.schedule('discovery-events-retention-v1', '17 4 * * *', 'SELECT public.discovery_events_retention_v1()');
  END IF;
END $$;