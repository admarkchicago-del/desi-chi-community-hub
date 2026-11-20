ALTER TABLE public.analytics_settings ALTER COLUMN ingest_enabled SET DEFAULT false;
UPDATE public.analytics_settings SET ingest_enabled = false, updated_at = now() WHERE id;

ALTER TABLE public.discovery_events_v1
  ADD COLUMN IF NOT EXISTS query_present boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS query_len_bucket text NOT NULL DEFAULT 'none' CHECK (query_len_bucket IN ('none','short','medium','long'));
COMMENT ON COLUMN public.discovery_events_v1.is_sponsored IS 'DEPRECATED (H5): never written truthfully; no shared authoritative paid-placement lookup exists. Always false; do not read.';
COMMENT ON COLUMN public.discovery_events_v1.traffic_class IS 'public | internal (staff role from verified JWT). Value bot is reserved and never written by SQL ingestion.';

CREATE OR REPLACE FUNCTION public.discovery_track_v1(_events jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public AS $$
DECLARE
  cfg public.analytics_settings%ROWTYPE;
  uid uuid := auth.uid();
  cls text;
  e jsonb;
  accepted integer := 0;
  rejected integer := 0;
  v_key uuid; v_name text; v_module text; v_entity uuid; v_surface text; v_slot integer; v_session uuid; v_request uuid; v_policy text; v_scope text; v_ts timestamptz; v_qp boolean; v_qb text;
  recent integer;
BEGIN
  SELECT * INTO cfg FROM public.analytics_settings WHERE id;
  IF NOT FOUND OR NOT cfg.ingest_enabled THEN RETURN jsonb_build_object('accepted',0,'rejected',0,'disabled',true); END IF;
  IF _events IS NULL OR jsonb_typeof(_events) <> 'array' THEN RETURN jsonb_build_object('accepted',0,'rejected',0,'disabled',false); END IF;
  IF jsonb_array_length(_events) > 200 THEN RETURN jsonb_build_object('accepted',0,'rejected',jsonb_array_length(_events),'disabled',false); END IF;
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
         OR v_name IS NULL OR v_name NOT IN ('card_impression','card_open','save_set','save_unset')
         OR v_module IS NULL OR v_module NOT IN ('directory','marketplace','news','reels','tv','events','jobs','deals')
         OR v_surface IS NULL OR v_surface NOT IN ('home_rail','home_highlight','search_results')
         OR v_slot IS NULL OR v_slot < 0 OR v_slot > 199
         OR v_scope NOT IN ('none','state','city') OR v_qb NOT IN ('none','short','medium','long')
         OR (v_qp AND v_qb = 'none') OR (NOT v_qp AND v_qb <> 'none') THEN rejected := rejected+1; CONTINUE; END IF;
      IF v_name IN ('save_set','save_unset') AND uid IS NULL THEN rejected := rejected+1; CONTINUE; END IF;
      IF v_name <> 'save_unset' AND NOT public.saved_public_eligible_v1(v_module, v_entity) THEN rejected := rejected+1; CONTINUE; END IF;
      SELECT count(*) INTO recent FROM public.discovery_events_v1 WHERE session_id=v_session AND received_at > now()-interval '1 hour';
      IF recent >= 2000 THEN rejected := rejected+1; CONTINUE; END IF;
      IF v_ts IS NOT NULL AND (v_ts > now()+interval '5 minutes' OR v_ts < now()-interval '1 day') THEN v_ts := NULL; END IF;
      INSERT INTO public.discovery_events_v1(event_key,event_name,module,entity_id,surface,slot,ranking_policy_version,request_id,session_id,location_scope,query_present,query_len_bucket,user_id,environment,traffic_class,client_ts)
      VALUES (v_key,v_name,v_module,v_entity,v_surface,v_slot,v_policy,v_request,v_session,v_scope,v_qp,v_qb,uid,cfg.environment,cls,v_ts)
      ON CONFLICT (event_key) DO NOTHING;
      accepted := accepted+1;
    EXCEPTION WHEN others THEN rejected := rejected+1;
    END;
  END LOOP;
  RETURN jsonb_build_object('accepted',accepted,'rejected',rejected,'disabled',false);
END $$;
REVOKE ALL ON FUNCTION public.discovery_track_v1(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.discovery_track_v1(jsonb) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.discovery_weekly_leads_v1(_weeks integer DEFAULT 8)
RETURNS TABLE(week_start date, module text, owner_kind text, owner_ref uuid, qualified_leads bigint, contact_intent bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.analytics_is_measurement_staff_v1() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
  RETURN QUERY
  WITH since AS (SELECT (date_trunc('week', now()) - make_interval(weeks => greatest(1, least(coalesce(_weeks,8), 52)) - 1))::timestamptz AS t),
  q AS (
    SELECT date_trunc('week', l.created_at)::date w, 'directory'::text m, 'business'::text k, b.id o, 1 ql, 0 ci
      FROM public.leads l JOIN public.businesses b ON b.id=l.business_id, since
      WHERE l.created_at >= since.t AND b.owner_id IS NOT NULL
    UNION ALL
    SELECT date_trunc('week', i.created_at)::date, 'marketplace', 'listing', cl.id, 1, 0
      FROM public.marketplace_inquiries i JOIN public.classifieds_listings cl ON cl.id=i.listing_id, since
      WHERE i.created_at >= since.t AND coalesce(cl.is_test,false) = false
    UNION ALL
    SELECT date_trunc('week', a.applied_at)::date, 'jobs', 'employer', em.id, 1, 0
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

REVOKE ALL ON FUNCTION public.owner_weekly_leads_v1(integer) FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.owner_weekly_leads_v1(integer) IS 'H5: not exposed; owner-facing card deferred.';