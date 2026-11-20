CREATE TABLE public.reel_poster_policy_v1 (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 enforce_on_submit boolean NOT NULL DEFAULT false,
 enforce_on_approve boolean NOT NULL DEFAULT false
);
GRANT SELECT ON public.reel_poster_policy_v1 TO authenticated;
GRANT ALL ON public.reel_poster_policy_v1 TO service_role;
ALTER TABLE public.reel_poster_policy_v1 ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read poster policy" ON public.reel_poster_policy_v1 FOR SELECT TO authenticated USING (coalesce(public.reels_can_view(auth.uid()),false));
-- No seed needed: a missing singleton means both switches are OFF. No browser write grant.
CREATE TABLE public.reel_poster_provenance_v1 (
 asset_id uuid PRIMARY KEY REFERENCES public.media_assets(id),
 source text NOT NULL CHECK (source IN ('video_frame','uploaded_image')),
 selected_seconds numeric,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((source='uploaded_image' AND selected_seconds IS NULL) OR (source='video_frame' AND selected_seconds>=0 AND selected_seconds<86400))
);
GRANT SELECT ON public.reel_poster_provenance_v1 TO authenticated;
GRANT ALL ON public.reel_poster_provenance_v1 TO service_role;
ALTER TABLE public.reel_poster_provenance_v1 ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own poster provenance" ON public.reel_poster_provenance_v1 FOR SELECT TO authenticated USING (created_by=auth.uid() OR coalesce(public.reels_can_view(auth.uid()),false));

CREATE FUNCTION public.reel_poster_ready_v1(_asset uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM public.media_assets a WHERE a.id=_asset AND a.contract_version=1 AND a.source_module='reels' AND a.media_role='poster' AND a.source_record_id IS NOT NULL AND a.removed_at IS NULL AND a.moderation_state='approved' AND a.processing_state='ready' AND NOT EXISTS (
 SELECT 1 FROM (VALUES ('reel_poster'),('card_landscape'),('social_share')) n(name) WHERE jsonb_typeof(a.variants->n.name) IS DISTINCT FROM 'object' OR jsonb_typeof(a.variants->n.name->'path') IS DISTINCT FROM 'string' OR btrim(coalesce(a.variants->n.name->>'path',''))='' OR a.variants->n.name->>'version' IS DISTINCT FROM a.asset_version::text OR a.variants->n.name->>'path' ~* '(^|/)original([./]|$)|^(https?:|blob:|data:|media-asset:)'
 ))
$$;
REVOKE ALL ON FUNCTION public.reel_poster_ready_v1(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reel_poster_ready_v1(uuid) TO service_role;

CREATE FUNCTION public.reel_poster_state_v1(_reel uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE r public.reels; current_id uuid; candidates jsonb; submit_gate boolean; approve_gate boolean;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to view Reel posters' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.reels WHERE id=_reel;
 IF r.id IS NULL OR (r.user_id IS DISTINCT FROM auth.uid() AND NOT coalesce(public.reels_can_view(auth.uid()),false)) THEN RAISE EXCEPTION 'Reel poster unavailable' USING ERRCODE='42501'; END IF;
 SELECT a.id INTO current_id FROM public.media_assets a WHERE a.source_module='reels' AND a.source_record_id=_reel AND a.media_role='poster' AND a.contract_version=1 AND a.removed_at IS NULL AND a.moderation_state='approved' AND a.processing_state='ready' ORDER BY a.created_at DESC,a.id LIMIT 1;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'version',a.asset_version,'moderation',a.moderation_state,'processing',a.processing_state,'ready',public.reel_poster_ready_v1(a.id),'created_at',a.created_at,'source',p.source,'selected_seconds',p.selected_seconds,'can_cancel',a.uploaded_by=auth.uid() AND a.moderation_state IN ('pending','rejected')) ORDER BY a.created_at DESC,a.id),'[]'::jsonb) INTO candidates FROM public.media_assets a LEFT JOIN public.reel_poster_provenance_v1 p ON p.asset_id=a.id WHERE a.contract_version=1 AND a.source_module='reels' AND a.source_record_id=_reel AND a.media_role='poster' AND a.removed_at IS NULL;
 SELECT enforce_on_submit,enforce_on_approve INTO submit_gate,approve_gate FROM public.reel_poster_policy_v1 WHERE id;
 RETURN jsonb_build_object('reel_id',r.id,'status',r.status,'source_type',r.source_type,'current_id',current_id,'ready',coalesce(public.reel_poster_ready_v1(current_id),false),'can_mutate',coalesce(public.reels_can_review(auth.uid()),false) OR (r.user_id=auth.uid() AND r.status IN ('draft','rejected')),'enforce_on_submit',coalesce(submit_gate,false),'enforce_on_approve',coalesce(approve_gate,false),'candidates',candidates);
END $$;
REVOKE ALL ON FUNCTION public.reel_poster_state_v1(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reel_poster_state_v1(uuid) TO authenticated;

CREATE FUNCTION public.reel_poster_provenance_set_v1(_reel uuid,_asset uuid,_version integer,_source text,_seconds numeric DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE r public.reels; a public.media_assets;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to save poster source' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.reels WHERE id=_reel FOR UPDATE;
 IF r.id IS NULL OR NOT (coalesce(public.reels_can_review(auth.uid()),false) OR (r.user_id=auth.uid() AND r.status IN ('draft','rejected'))) THEN RAISE EXCEPTION 'Poster write permission required' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.media_assets WHERE id=_asset FOR UPDATE;
 IF a.id IS NULL OR a.contract_version IS DISTINCT FROM 1 OR a.source_module IS DISTINCT FROM 'reels' OR a.source_record_id IS DISTINCT FROM _reel OR a.media_role IS DISTINCT FROM 'poster' OR a.uploaded_by IS DISTINCT FROM auth.uid() OR a.removed_at IS NOT NULL OR a.asset_version IS DISTINCT FROM _version OR a.moderation_state IS DISTINCT FROM 'pending' THEN RAISE EXCEPTION 'Poster changed; refresh before retrying' USING ERRCODE='40001'; END IF;
 IF _source IS NULL OR _source NOT IN ('video_frame','uploaded_image') OR (_source='uploaded_image' AND _seconds IS NOT NULL) OR (_source='video_frame' AND (_seconds IS NULL OR _seconds<0 OR _seconds>=86400 OR _seconds::text='NaN')) THEN RAISE EXCEPTION 'Invalid poster source' USING ERRCODE='22023'; END IF;
 INSERT INTO public.reel_poster_provenance_v1(asset_id,source,selected_seconds,created_by) VALUES(_asset,_source,_seconds,auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.reel_poster_provenance_set_v1(uuid,uuid,integer,text,numeric) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reel_poster_provenance_set_v1(uuid,uuid,integer,text,numeric) TO authenticated;

CREATE FUNCTION public.reel_poster_cancel_v1(_reel uuid,_asset uuid,_version integer,_moderation text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE r public.reels; a public.media_assets;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to cancel a poster' USING ERRCODE='42501'; END IF;
 SELECT * INTO r FROM public.reels WHERE id=_reel FOR UPDATE;
 IF r.id IS NULL OR NOT (coalesce(public.reels_can_review(auth.uid()),false) OR (r.user_id=auth.uid() AND r.status IN ('draft','rejected'))) THEN RAISE EXCEPTION 'Poster write permission required' USING ERRCODE='42501'; END IF;
 SELECT * INTO a FROM public.media_assets WHERE id=_asset FOR UPDATE;
 IF a.id IS NULL OR a.contract_version IS DISTINCT FROM 1 OR a.source_module IS DISTINCT FROM 'reels' OR a.source_record_id IS DISTINCT FROM _reel OR a.media_role IS DISTINCT FROM 'poster' OR a.uploaded_by IS DISTINCT FROM auth.uid() OR a.removed_at IS NOT NULL OR a.asset_version IS DISTINCT FROM _version OR a.moderation_state IS DISTINCT FROM _moderation OR a.moderation_state NOT IN ('pending','rejected') THEN RAISE EXCEPTION 'Poster changed; refresh before canceling' USING ERRCODE='40001'; END IF;
 UPDATE public.media_assets SET removed_at=now(),asset_version=asset_version+1,updated_at=now() WHERE id=_asset;
END $$;
REVOKE ALL ON FUNCTION public.reel_poster_cancel_v1(uuid,uuid,integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reel_poster_cancel_v1(uuid,uuid,integer,text) TO authenticated;

CREATE FUNCTION public.admin_reels_missing_posters_v1(_q text DEFAULT NULL,_category text DEFAULT NULL,_city text DEFAULT NULL,_state text DEFAULT NULL,_limit integer DEFAULT 20,_offset integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.reels_can_view(auth.uid()),false) THEN RAISE EXCEPTION 'Reel staff permission required' USING ERRCODE='42501'; END IF;
 WITH missing AS (SELECT r.id,r.title,r.slug,r.status,r.source_type,r.city,r.state,r.category,r.updated_at FROM public.reels r WHERE r.status='approved' AND r.source_type='upload' AND NOT coalesce(public.reel_poster_ready_v1(public.media_public_asset_v1('reels',r.id,'poster')),false)), filtered AS (SELECT * FROM missing WHERE (_q IS NULL OR title ILIKE '%'||_q||'%') AND (_category IS NULL OR category::text=_category) AND (_city IS NULL OR city=_city) AND (_state IS NULL OR state=_state))
 SELECT jsonb_build_object('missing_count',(SELECT count(*) FROM missing),'total',(SELECT count(*) FROM filtered),'items',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT * FROM filtered ORDER BY updated_at DESC NULLS LAST,id LIMIT greatest(1,least(100,coalesce(_limit,20))) OFFSET greatest(0,coalesce(_offset,0))) x),'[]'::jsonb)) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_reels_missing_posters_v1(text,text,text,text,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_reels_missing_posters_v1(text,text,text,text,integer,integer) TO authenticated;

CREATE FUNCTION public.reel_poster_policy_guard_v1() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE submit_gate boolean; approve_gate boolean; candidate uuid;
BEGIN
 SELECT enforce_on_submit,enforce_on_approve INTO submit_gate,approve_gate FROM public.reel_poster_policy_v1 WHERE id;
 IF NOT coalesce(submit_gate,false) AND NOT coalesce(approve_gate,false) THEN RETURN NEW; END IF;
 IF NEW.source_type IS DISTINCT FROM 'upload'::public.reel_source THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF; END IF;
 IF NEW.status='pending' AND coalesce(submit_gate,false) THEN
  PERFORM a.id FROM public.media_assets a WHERE a.source_module='reels' AND a.source_record_id=NEW.id AND a.media_role='poster' ORDER BY a.id FOR SHARE;
  IF NOT EXISTS(SELECT 1 FROM public.media_assets a WHERE a.contract_version=1 AND a.source_module='reels' AND a.source_record_id=NEW.id AND a.media_role='poster' AND a.removed_at IS NULL) THEN RAISE EXCEPTION 'Attach a Reel poster before submitting' USING ERRCODE='23514'; END IF;
 END IF;
 IF NEW.status='approved' AND coalesce(approve_gate,false) THEN
  PERFORM a.id FROM public.media_assets a WHERE a.source_module='reels' AND a.source_record_id=NEW.id AND a.media_role='poster' ORDER BY a.id FOR SHARE;
  SELECT a.id INTO candidate FROM public.media_assets a WHERE a.contract_version=1 AND a.source_module='reels' AND a.source_record_id=NEW.id AND a.media_role='poster' AND a.removed_at IS NULL AND a.moderation_state='approved' AND a.processing_state='ready' ORDER BY a.created_at DESC,a.id LIMIT 1;
  IF NOT coalesce(public.reel_poster_ready_v1(candidate),false) THEN RAISE EXCEPTION 'Approve and prepare a Reel poster before publishing' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.reel_poster_policy_guard_v1() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER reel_poster_policy_guard_v1 BEFORE INSERT OR UPDATE OF status ON public.reels FOR EACH ROW EXECUTE FUNCTION public.reel_poster_policy_guard_v1();
COMMENT ON TABLE public.reel_poster_policy_v1 IS 'Staged poster gates: absent singleton and defaults are OFF. No backfill and no public eligibility changes. Activation requires separate authorization.';
