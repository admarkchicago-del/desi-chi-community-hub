-- Isolated Directory media candidate. Keep outside the managed journal until reviewed.
BEGIN;

-- Existing bearer links remain usable under the storage service's own expiry rules.
-- Browser object reads and fresh signatures require the legacy owner/staff boundary.
CREATE OR REPLACE FUNCTION public.storage_business_media_readable(_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id::text = (storage.foldername(_name))[1]
      AND (b.owner_id = auth.uid() OR public.is_admin_user(auth.uid()) IS TRUE)
  );
$function$;

ALTER POLICY "business media read" ON storage.objects TO authenticated
  USING (bucket_id = 'business-media' AND public.storage_business_media_readable(name));

-- Count legacy slots and active versioned gallery attachments once, even when
-- a listing also contains an exact reference to one of its attached assets.
CREATE FUNCTION private.directory_gallery_usage_v1(_business_id uuid, _gallery jsonb)
RETURNS bigint LANGUAGE sql STABLE SET search_path = '' AS $function$
  WITH legacy AS (
    SELECT CASE WHEN pg_catalog.jsonb_typeof(_gallery) = 'array' THEN _gallery ELSE '[]'::jsonb END AS slots
  )
  SELECT pg_catalog.jsonb_array_length(legacy.slots) + (
    SELECT count(*)
    FROM public.media_assets a
    WHERE a.source_module = 'directory' AND a.source_record_id = _business_id
      AND a.contract_version = 1 AND a.media_role = 'gallery'
      AND a.removed_at IS NULL AND a.moderation_state IN ('pending', 'approved')
      AND NOT (legacy.slots ? ('media-asset:' || a.id::text))
  ) FROM legacy;
$function$;

CREATE FUNCTION private.directory_attachment_entitlements_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  listing_gallery jsonb;
  gallery_limit integer;
BEGIN
  IF NEW.contract_version IS DISTINCT FROM 1 OR NEW.source_module IS DISTINCT FROM 'directory'
     OR NEW.source_record_id IS NULL OR NEW.media_role IS NULL OR NEW.media_role NOT IN ('gallery', 'cover')
     OR NEW.removed_at IS NOT NULL OR NEW.moderation_state IS NULL
     OR NEW.moderation_state NOT IN ('pending', 'approved') THEN
    RETURN NEW;
  END IF;

  -- Idempotent retries, version edits and pending-to-approved reviews already
  -- occupy their slot. Removals and rejections returned above release it.
  IF TG_OP = 'UPDATE' AND OLD.contract_version = 1 AND OLD.source_module = 'directory'
     AND OLD.source_record_id = NEW.source_record_id AND OLD.media_role = NEW.media_role
     AND OLD.removed_at IS NULL AND OLD.moderation_state IN ('pending', 'approved') THEN
    RETURN NEW;
  END IF;

  -- Normal writers take the listing lock first. A direct write that already
  -- holds the asset lock must return a lock conflict instead of waiting here.
  SELECT pg_catalog.to_jsonb(b.gallery) INTO listing_gallery
  FROM public.businesses b WHERE b.id = NEW.source_record_id FOR NO KEY UPDATE NOWAIT;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Directory listing unavailable' USING ERRCODE = '42501';
  END IF;

  IF NEW.media_role = 'cover' THEN
    IF public.business_entitlement_bool(NEW.source_record_id, 'profile.cover_image') IS DISTINCT FROM TRUE THEN
      RAISE EXCEPTION 'A cover image is not included in your current plan' USING ERRCODE = '23514';
    END IF;
  ELSE
    gallery_limit := greatest(0, coalesce(public.business_entitlement_int(NEW.source_record_id, 'profile.gallery_limit', 5), 5));
    -- A pre-existing legacy reference to this exact asset already consumes a
    -- slot. Attaching it swaps representation without growing the gallery.
    IF NOT coalesce(pg_catalog.jsonb_typeof(listing_gallery) = 'array'
                    AND listing_gallery ? ('media-asset:' || NEW.id::text), false)
       AND private.directory_gallery_usage_v1(NEW.source_record_id, listing_gallery) >= gallery_limit THEN
      RAISE EXCEPTION 'Your plan allows up to % gallery photos', gallery_limit USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE FUNCTION private.directory_legacy_gallery_entitlements_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  old_usage bigint;
  new_usage bigint;
  gallery_limit integer;
BEGIN
  -- Match the existing native listing trigger's administrative exceptions.
  IF NEW.gallery IS NOT DISTINCT FROM OLD.gallery OR auth.uid() IS NULL
     OR pg_catalog.current_setting('app.bypass_business_guard', true) = 'on'
     OR public.is_admin_user(auth.uid()) IS TRUE THEN
    RETURN NEW;
  END IF;
  old_usage := private.directory_gallery_usage_v1(NEW.id, pg_catalog.to_jsonb(OLD.gallery));
  new_usage := private.directory_gallery_usage_v1(NEW.id, pg_catalog.to_jsonb(NEW.gallery));
  gallery_limit := greatest(0, coalesce(public.business_entitlement_int(NEW.id, 'profile.gallery_limit', 5), 5));
  IF new_usage > old_usage AND new_usage > gallery_limit THEN
    RAISE EXCEPTION 'Your plan allows up to % gallery photos', gallery_limit USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;

-- Maintain the same listing-before-asset lock order as staff slot assignment.
-- Retain the shared RPC's current uploader and record-authorization checks.
CREATE OR REPLACE FUNCTION public.media_attach_v1(_asset uuid, _record uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  a public.media_assets;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.media_assets
    WHERE id = _asset AND source_module = 'directory' AND uploaded_by = auth.uid()
      AND contract_version = 1 AND removed_at IS NULL
      AND source_record_id IS NULL
  ) AND public.media_can_manage_record_v1('directory', _record) IS TRUE THEN
    PERFORM id FROM public.businesses WHERE id = _record FOR NO KEY UPDATE;
  END IF;

  SELECT * INTO a FROM public.media_assets WHERE id = _asset FOR UPDATE;
  IF a.id IS NULL OR a.contract_version IS DISTINCT FROM 1 OR a.removed_at IS NOT NULL
     OR auth.uid() IS NULL OR a.uploaded_by IS DISTINCT FROM auth.uid()
     OR public.media_can_manage_record_v1(a.source_module, _record) IS DISTINCT FROM TRUE
     OR (a.source_record_id IS NOT NULL AND a.source_record_id IS DISTINCT FROM _record) THEN
    RAISE EXCEPTION 'Not authorized to attach this asset';
  END IF;
  UPDATE public.media_assets SET source_record_id = _record,
    intent_expires_at = NULL, updated_at = pg_catalog.now() WHERE id = _asset;
  RETURN _asset;
END;
$function$;

-- Keep the native module and publication checks. A Directory owner may retain
-- an approved cover already assigned to this exact listing without owning its upload.
CREATE OR REPLACE FUNCTION public.media_reference_guard_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $function$
DECLARE
  module text;
  field text;
  ref text;
  a public.media_assets;
  is_public boolean;
  retained_cover boolean;
BEGIN
  module := CASE TG_TABLE_NAME WHEN 'businesses' THEN 'directory' WHEN 'news_articles' THEN 'news'
    WHEN 'events' THEN 'events' WHEN 'videos' THEN 'tv' WHEN 'employers' THEN 'jobs' ELSE NULL END;
  is_public := coalesce(to_jsonb(NEW)->>'status', '') IN ('approved', 'published');

  FOREACH field IN ARRAY ARRAY['cover_image', 'logo', 'thumbnail'] LOOP
    ref := to_jsonb(NEW)->>field;
    IF ref LIKE 'media-asset:%' THEN
      SELECT * INTO a FROM public.media_assets WHERE id = substring(ref FROM 13)::uuid;
      retained_cover := false;
      IF TG_TABLE_SCHEMA = 'public' AND TG_TABLE_NAME = 'businesses' AND TG_OP = 'UPDATE' AND field = 'cover_image' THEN
        retained_cover := coalesce(NEW.owner_id = auth.uid() AND OLD.owner_id = NEW.owner_id AND OLD.cover_image = ref
          AND a.contract_version = 1 AND a.source_module = 'directory' AND a.media_role = 'cover'
          AND a.source_record_id = NEW.id AND a.moderation_state = 'approved' AND a.processing_state = 'ready', false);
      END IF;
      IF a.id IS NULL OR a.contract_version <> 1 OR a.removed_at IS NOT NULL OR a.source_module <> module
         OR (auth.uid() IS NOT NULL AND NOT public.is_admin_user(auth.uid())
             AND a.uploaded_by IS DISTINCT FROM auth.uid() AND NOT retained_cover)
         OR (a.source_record_id IS NOT NULL AND a.source_record_id <> NEW.id) THEN
        RAISE EXCEPTION 'Invalid or cross-owner media reference';
      END IF;
      IF is_public AND (a.moderation_state <> 'approved' OR a.processing_state <> 'ready'
                        OR NOT a.variants ? CASE WHEN field = 'logo' THEN 'logo_square' ELSE 'social_share' END) THEN
        RAISE EXCEPTION 'Approved media variants required before publication';
      END IF;
    END IF;
  END LOOP;
  RETURN NEW;
END;
$function$;

-- Reject stale submissions before an attachment can become eligible for display.
-- Listing ownership and normal table policies still apply to the mutation.
CREATE FUNCTION public.directory_listing_submit_media_v1(
  _listing uuid, _expected_cover text, _expected_logo text, _cover text, _logo text
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $function$
DECLARE
  saved_cover text;
  saved_logo text;
  slot record;
  asset_id uuid;
BEGIN
  SELECT cover_image, logo INTO saved_cover, saved_logo
  FROM public.businesses WHERE id = _listing AND owner_id = auth.uid() FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Directory listing unavailable' USING ERRCODE = '42501';
  END IF;
  IF saved_cover IS DISTINCT FROM _expected_cover OR saved_logo IS DISTINCT FROM _expected_logo THEN
    RETURN false;
  END IF;

  FOR slot IN SELECT * FROM (VALUES ('cover', _cover), ('logo', _logo)) AS slots(role, reference) LOOP
    IF slot.reference ILIKE 'media-asset:%' THEN
      IF slot.reference !~* '^media-asset:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN
        RAISE EXCEPTION 'Invalid Directory image reference' USING ERRCODE = '22023';
      END IF;
      asset_id := pg_catalog.substr(slot.reference, 13)::uuid;
      -- Leave an unchanged cover in place during a logo-only edit. An owner
      -- upload that still needs its first attachment must use the normal path.
      IF slot.role = 'cover' AND slot.reference = saved_cover AND saved_logo IS DISTINCT FROM _logo
         AND NOT EXISTS (SELECT 1 FROM public.media_assets
           WHERE id = asset_id AND uploaded_by = auth.uid() AND source_record_id IS NULL) THEN
        CONTINUE;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM public.media_assets
        WHERE id = asset_id AND source_module = 'directory' AND media_role = slot.role) THEN
        RAISE EXCEPTION 'Directory image unavailable for this slot' USING ERRCODE = '42501';
      END IF;
      PERFORM public.media_attach_v1(asset_id, _listing);
    END IF;
  END LOOP;

  IF saved_cover IS DISTINCT FROM _cover OR saved_logo IS DISTINCT FROM _logo THEN
    UPDATE public.businesses SET cover_image = _cover, logo = _logo WHERE id = _listing
      RETURNING cover_image, logo INTO saved_cover, saved_logo;
    IF NOT FOUND OR saved_cover IS DISTINCT FROM _cover OR saved_logo IS DISTINCT FROM _logo THEN
      RAISE EXCEPTION 'The listing image changes could not be confirmed';
    END IF;
  END IF;
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.directory_listing_submit_media_v1(uuid,text,text,text,text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.directory_listing_submit_media_v1(uuid,text,text,text,text) TO authenticated;

-- Staff approval compares the same snapshot used to prepare variants. Take
-- the listing lock before the UPDATE takes the asset lock, as replacement does.
CREATE FUNCTION public.directory_media_approve_v1(
  _asset uuid, _record uuid, _role text, _version integer, _moderation text,
  _processing text, _variants jsonb, _approved_variants jsonb
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $function$
BEGIN
  IF _record IS NOT NULL THEN
    PERFORM id FROM public.businesses WHERE id = _record FOR NO KEY UPDATE;
    IF NOT FOUND THEN RETURN false; END IF;
  END IF;

  UPDATE public.media_assets SET moderation_state = 'approved', processing_state = 'ready', variants = _approved_variants
  WHERE id = _asset AND contract_version = 1 AND source_module = 'directory'
    AND media_role = _role AND media_role IN ('cover', 'gallery')
    AND source_record_id IS NOT DISTINCT FROM _record AND removed_at IS NULL
    AND asset_version = _version AND moderation_state = _moderation
    AND processing_state = _processing AND variants = _variants;
  RETURN FOUND;
END;
$function$;

REVOKE ALL ON FUNCTION public.directory_media_approve_v1(uuid,uuid,text,integer,text,text,jsonb,jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.directory_media_approve_v1(uuid,uuid,text,integer,text,text,jsonb,jsonb)
  TO service_role;

REVOKE ALL ON FUNCTION private.directory_gallery_usage_v1(uuid,jsonb),
  private.directory_attachment_entitlements_v1(), private.directory_legacy_gallery_entitlements_v1()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER directory_attachment_entitlements_v1
  BEFORE INSERT OR UPDATE OF contract_version, source_module, source_record_id, media_role, removed_at, moderation_state
  ON public.media_assets FOR EACH ROW EXECUTE FUNCTION private.directory_attachment_entitlements_v1();

CREATE TRIGGER directory_legacy_gallery_entitlements_v1
  BEFORE UPDATE OF gallery ON public.businesses FOR EACH ROW EXECUTE FUNCTION private.directory_legacy_gallery_entitlements_v1();

COMMIT;
