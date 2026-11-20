CREATE OR REPLACE FUNCTION public.reel_poster_policy_guard_v1() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE submit_gate boolean; approve_gate boolean; candidate uuid;
BEGIN
 SELECT enforce_on_submit,enforce_on_approve INTO submit_gate,approve_gate FROM public.reel_poster_policy_v1 WHERE id;
 IF NOT coalesce(submit_gate,false) AND NOT coalesce(approve_gate,false) THEN RETURN NEW; END IF;
 IF NEW.source_type IS DISTINCT FROM 'upload'::public.reel_source THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF; END IF;
 IF NEW.status='pending' AND coalesce(submit_gate,false) THEN
  PERFORM a.id FROM public.media_assets a WHERE a.source_module='reels' AND a.source_record_id=NEW.id AND a.media_role='poster' ORDER BY a.id FOR SHARE;
  IF NOT EXISTS(SELECT 1 FROM public.media_assets a WHERE a.contract_version=1 AND a.source_module='reels' AND a.source_record_id=NEW.id AND a.media_role='poster' AND a.removed_at IS NULL AND a.moderation_state IN ('pending','approved')) THEN RAISE EXCEPTION 'Attach a Reel poster before submitting' USING ERRCODE='23514'; END IF;
 END IF;
 IF NEW.status='approved' AND coalesce(approve_gate,false) THEN
  PERFORM a.id FROM public.media_assets a WHERE a.source_module='reels' AND a.source_record_id=NEW.id AND a.media_role='poster' ORDER BY a.id FOR SHARE;
  SELECT a.id INTO candidate FROM public.media_assets a WHERE a.contract_version=1 AND a.source_module='reels' AND a.source_record_id=NEW.id AND a.media_role='poster' AND a.removed_at IS NULL AND a.moderation_state='approved' AND a.processing_state='ready' ORDER BY a.created_at DESC,a.id LIMIT 1;
  IF NOT coalesce(public.reel_poster_ready_v1(candidate),false) THEN RAISE EXCEPTION 'Approve and prepare a Reel poster before publishing' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;