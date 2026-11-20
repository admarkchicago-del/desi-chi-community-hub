CREATE OR REPLACE FUNCTION public.deals_has_review_photo_v1(_deal uuid, _owner uuid, _approved boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM public.deals d JOIN storage.objects o ON o.bucket_id='deal-media' AND o.name=d.image_path WHERE d.id=_deal AND nullif(btrim(d.image_path),'') IS NOT NULL)
 OR EXISTS(SELECT 1 FROM public.media_assets a WHERE a.contract_version=1 AND a.source_module='deals' AND a.source_record_id=_deal AND a.media_role='cover' AND a.uploaded_by=_owner AND a.removed_at IS NULL AND a.moderation_state IN ('pending','approved') AND a.processing_state IN ('uploaded','ready') AND (NOT _approved OR (a.moderation_state='approved' AND a.processing_state='ready' AND a.variants ? 'social_share' AND a.variants ? 'card_landscape')))
$$;
REVOKE ALL ON FUNCTION public.deals_has_review_photo_v1(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.deals_has_review_photo_v1(uuid,uuid,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.deals_submit(_deal_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE uid uuid := auth.uid(); d record;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Please sign in to manage deals'; END IF;
 SELECT * INTO d FROM public.deals WHERE id=_deal_id FOR UPDATE;
 IF d IS NULL THEN RAISE EXCEPTION 'Deal not found'; END IF;
 IF NOT public.deals_owns_business(d.business_id,uid) THEN RAISE EXCEPTION 'You are not authorized to manage this business'; END IF;
 IF d.status NOT IN ('draft','rejected') THEN RAISE EXCEPTION 'Only draft or rejected deals can be submitted for review'; END IF;
 IF coalesce(length(trim(d.title)),0)<6 THEN RAISE EXCEPTION 'Add a deal title of at least 6 characters'; END IF;
 IF coalesce(length(trim(coalesce(d.description,''))),0)<20 THEN RAISE EXCEPTION 'Add a description of at least 20 characters'; END IF;
 IF d.category_slug IS NULL THEN RAISE EXCEPTION 'Select a deal category'; END IF;
 IF d.deal_type IS NULL THEN RAISE EXCEPTION 'Select a deal type'; END IF;
 IF NOT public.deals_has_review_photo_v1(_deal_id,uid,false) THEN RAISE EXCEPTION 'Add a valid deal photo before submitting'; END IF;
 IF coalesce(trim(coalesce(d.discount_label,'')),'')='' AND d.price_cents IS NULL AND d.discount_pct IS NULL THEN RAISE EXCEPTION 'Add the offer details (discount label or pricing)'; END IF;
 IF d.ends_at IS NULL THEN RAISE EXCEPTION 'Add an end date for this deal'; END IF;
 IF d.starts_at IS NOT NULL AND d.ends_at<=d.starts_at THEN RAISE EXCEPTION 'The end date must be after the start date'; END IF;
 IF d.ends_at<=now() THEN RAISE EXCEPTION 'This deal has already ended — update the end date before submitting'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.businesses b WHERE b.id=d.business_id AND b.status IN ('approved','published')) THEN RAISE EXCEPTION 'Your business listing must be approved before deals can be published'; END IF;
 PERFORM set_config('app.deals_privileged','on',true);
 UPDATE public.deals SET status='pending',submitted_at=now(),rejection_reason=NULL,updated_at=now() WHERE id=_deal_id;
 PERFORM public.deals_audit('deals.submitted',_deal_id,d.business_id,uid,d.status::text,'pending');
END $$;
REVOKE ALL ON FUNCTION public.deals_submit(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.deals_submit(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.admin_deals_approve(_deal_id uuid,_note text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE uid uuid := auth.uid(); d record;
BEGIN
 IF NOT public.deals_is_staff(uid) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT * INTO d FROM public.deals WHERE id=_deal_id FOR UPDATE;
 IF d IS NULL THEN RAISE EXCEPTION 'Deal not found'; END IF;
 IF d.status<>'pending' THEN RAISE EXCEPTION 'Only deals awaiting review can be approved'; END IF;
 IF d.ends_at IS NULL OR d.ends_at<=now() THEN RAISE EXCEPTION 'This deal has no valid end date in the future'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.media_assets a WHERE a.source_module='deals' AND a.source_record_id=_deal_id AND a.media_role='cover' AND a.contract_version=1 AND a.removed_at IS NULL AND a.moderation_state='approved' AND a.processing_state='ready' AND a.variants ? 'social_share' AND a.variants ? 'card_landscape' AND public.deals_owns_business(d.business_id,a.uploaded_by)) AND NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='deal-media' AND o.name=d.image_path) THEN RAISE EXCEPTION 'Approve and prepare the deal cover before publishing'; END IF;
 PERFORM set_config('app.deals_privileged','on',true);
 UPDATE public.deals SET status='active',published_at=now(),reviewed_at=now(),reviewed_by=uid,starts_at=coalesce(starts_at,now()),rejection_reason=NULL,updated_at=now() WHERE id=_deal_id;
 PERFORM public.deals_audit('deals.approved',_deal_id,d.business_id,uid,'pending','active',_note);
END $$;
REVOKE ALL ON FUNCTION public.admin_deals_approve(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_deals_approve(uuid,text) TO authenticated,service_role;