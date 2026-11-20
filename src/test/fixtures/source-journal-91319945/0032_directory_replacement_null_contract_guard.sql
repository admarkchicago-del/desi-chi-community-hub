CREATE OR REPLACE FUNCTION public.admin_directory_assign_replacement_v1(
 _listing uuid, _role text, _candidate uuid, _asset_version integer,
 _expected_revision timestamptz, _expected_status text, _expected_reference text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE b public.businesses; old_asset public.media_assets; candidate public.media_assets; old_id uuid; ref text; required text; v jsonb; result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.is_admin_user(auth.uid()),false) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Staff image assignment permission required'; END IF;
 IF _role IS NULL OR _role NOT IN ('logo','cover') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Choose a logo or cover slot'; END IF;
 SELECT * INTO b FROM public.businesses WHERE id=_listing FOR UPDATE;
 IF b.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Directory listing unavailable'; END IF;
 IF b.status::text NOT IN ('draft','submitted','pending_review','pending','rejected') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Only a reviewable nonpublic listing can receive a replacement'; END IF;
 ref=CASE WHEN _role='logo' THEN b.logo ELSE b.cover_image END;
 IF _expected_revision IS NULL OR b.updated_at IS DISTINCT FROM _expected_revision OR b.status::text IS DISTINCT FROM _expected_status OR ref IS DISTINCT FROM _expected_reference THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Listing changed; refresh and reselect the replacement'; END IF;
 IF ref IS NULL OR ref !~ '^media-asset:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='The slot must reference a rejected versioned image'; END IF;
 old_id=substring(ref FROM 13)::uuid;
 IF _candidate IS NULL OR _candidate=old_id THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Choose a different approved replacement'; END IF;
 PERFORM id FROM public.media_assets WHERE id IN (old_id,_candidate) ORDER BY id FOR UPDATE;
 SELECT * INTO old_asset FROM public.media_assets WHERE id=old_id;
 SELECT * INTO candidate FROM public.media_assets WHERE id=_candidate;
 IF old_asset.id IS NULL OR old_asset.contract_version IS DISTINCT FROM 1 OR old_asset.removed_at IS NOT NULL OR old_asset.source_module IS DISTINCT FROM 'directory' OR old_asset.media_role IS DISTINCT FROM _role OR (old_asset.source_record_id IS NOT NULL AND old_asset.source_record_id<>b.id) OR old_asset.moderation_state IS DISTINCT FROM 'rejected' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Referenced image is no longer a rejected image for this slot'; END IF;
 IF candidate.id IS NULL OR candidate.contract_version IS DISTINCT FROM 1 OR candidate.removed_at IS NOT NULL OR candidate.source_module IS DISTINCT FROM 'directory' OR candidate.source_record_id IS DISTINCT FROM b.id OR candidate.media_role IS DISTINCT FROM _role OR candidate.moderation_state IS DISTINCT FROM 'approved' OR candidate.processing_state IS DISTINCT FROM 'ready' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Replacement must be an approved ready image attached to this listing and slot'; END IF;
 IF _asset_version IS NULL OR candidate.asset_version IS DISTINCT FROM _asset_version THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Replacement changed; refresh and reselect it'; END IF;
 FOREACH required IN ARRAY CASE WHEN _role='logo' THEN ARRAY['logo_square'] ELSE ARRAY['card_landscape','social_share'] END LOOP
  v=candidate.variants->required;
  IF v IS NULL OR jsonb_typeof(v)<>'object' OR jsonb_typeof(v->'path') IS DISTINCT FROM 'string' OR btrim(coalesce(v->>'path',''))='' OR v->>'version' IS DISTINCT FROM candidate.asset_version::text OR v->>'path' ~* '(^|/)original([./]|$)' OR v->>'path' ~* '^(https?:|media-asset:)' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Replacement needs complete current-version display variants'; END IF;
 END LOOP;
 IF _role='logo' THEN UPDATE public.businesses SET logo='media-asset:'||candidate.id::text,updated_at=clock_timestamp() WHERE id=b.id RETURNING jsonb_build_object('id',id,'logo',logo,'cover_image',cover_image,'status',status::text,'updated_at',updated_at) INTO result;
 ELSE UPDATE public.businesses SET cover_image='media-asset:'||candidate.id::text,updated_at=clock_timestamp() WHERE id=b.id RETURNING jsonb_build_object('id',id,'logo',logo,'cover_image',cover_image,'status',status::text,'updated_at',updated_at) INTO result; END IF;
 INSERT INTO public.admin_audit_log(actor_id,action,module,record_table,record_id,diff) VALUES(auth.uid(),'image_slot_replacement_assigned','directory','businesses',b.id::text,jsonb_build_object('role',_role,'old_reference',ref,'new_reference','media-asset:'||candidate.id::text));
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_directory_assign_replacement_v1(uuid,text,uuid,integer,timestamptz,text,text) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.admin_directory_assign_replacement_v1(uuid,text,uuid,integer,timestamptz,text,text) TO authenticated;
COMMENT ON FUNCTION public.admin_directory_assign_replacement_v1(uuid,text,uuid,integer,timestamptz,text,text) IS 'Staff-only atomic rejected Directory slot recovery; never changes listing status, publication guards, media history or storage.';
