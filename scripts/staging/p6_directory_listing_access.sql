-- Isolated Prompt 6 candidate. Apply separately from the managed migration journal.
BEGIN;

CREATE FUNCTION private.directory_listing_editor_projection_v1(_listing public.businesses)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $function$
  SELECT pg_catalog.jsonb_build_object(
    'id', _listing.id, 'name', _listing.name, 'status', _listing.status,
    'description', _listing.description, 'hours', _listing.hours, 'revision', _listing.updated_at
  );
$function$;

CREATE FUNCTION private.directory_listing_require_editor_v1(_caller uuid, _listing public.businesses)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = '' AS $function$
BEGIN
  IF _listing.id IS NULL OR _listing.owner_id IS NULL
     OR (_listing.status::text IN ('draft', 'pending', 'pending_review', 'submitted', 'approved', 'published')) IS DISTINCT FROM TRUE
     OR (_listing.entity_id IS NOT NULL AND private.identity_entity_eligible(_listing.entity_id) IS DISTINCT FROM TRUE)
     OR (_listing.owner_id IS DISTINCT FROM _caller
         AND private.identity_decide(_caller, 'business.profile.edit', 'business', _listing.id) IS DISTINCT FROM 'allow') THEN
    RAISE EXCEPTION 'Directory listing unavailable' USING ERRCODE = '42501';
  END IF;
END;
$function$;

CREATE FUNCTION public.directory_listing_read_v1(_business_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  caller uuid := private.identity_gate();
  listing public.businesses;
BEGIN
  SELECT * INTO listing FROM public.businesses WHERE id = _business_id;
  PERFORM private.directory_listing_require_editor_v1(caller, listing);
  RETURN private.directory_listing_editor_projection_v1(listing);
END;
$function$;

CREATE FUNCTION public.directory_listing_update_v1(_business_id uuid, _expected_revision timestamptz, _patch jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  caller uuid := private.identity_gate();
  scope_entity uuid;
  listing public.businesses;
  hours_entry record;
BEGIN
  SELECT * INTO listing FROM public.businesses WHERE id = _business_id;
  PERFORM private.directory_listing_require_editor_v1(caller, listing);
  scope_entity := listing.entity_id;

  -- Use the ownership transfer lock order. The entity lock also serializes against
  -- governed membership changes before evaluating the current business decision.
  IF scope_entity IS NOT NULL THEN
    PERFORM 1 FROM public.entities WHERE id = scope_entity FOR UPDATE;
  END IF;
  SELECT * INTO listing FROM public.businesses WHERE id = _business_id FOR UPDATE;
  IF listing.entity_id IS DISTINCT FROM scope_entity THEN
    RAISE EXCEPTION 'Directory listing unavailable' USING ERRCODE = '42501';
  END IF;
  PERFORM private.directory_listing_require_editor_v1(caller, listing);

  IF _expected_revision IS NULL OR _expected_revision IS DISTINCT FROM listing.updated_at THEN
    RAISE EXCEPTION 'Directory listing changed. Reload before saving.' USING ERRCODE = 'PT409';
  END IF;
  IF pg_catalog.jsonb_typeof(_patch) IS DISTINCT FROM 'object' OR _patch = '{}'::jsonb
     OR _patch - ARRAY['description', 'hours'] <> '{}'::jsonb OR pg_catalog.pg_column_size(_patch) > 20000 THEN
    RAISE EXCEPTION 'Only listing description and hours may be edited' USING ERRCODE = '22023';
  END IF;

  IF _patch ? 'description' THEN
    IF pg_catalog.jsonb_typeof(_patch->'description') NOT IN ('null', 'string') THEN
      RAISE EXCEPTION 'Description must be text or null' USING ERRCODE = '22023';
    END IF;
    IF pg_catalog.length(_patch->>'description') > least(4000,
        coalesce(public.business_entitlement_int(listing.id, 'profile.description_limit', 800), 800)) THEN
      RAISE EXCEPTION 'Description exceeds the listing feature limit' USING ERRCODE = '23514';
    END IF;
  END IF;

  IF _patch ? 'hours' THEN
    IF pg_catalog.jsonb_typeof(_patch->'hours') IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Hours must be an object' USING ERRCODE = '22023';
    END IF;
    FOR hours_entry IN SELECT key, value FROM pg_catalog.jsonb_each(_patch->'hours') LOOP
      IF hours_entry.key NOT IN ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')
         OR pg_catalog.jsonb_typeof(hours_entry.value) IS DISTINCT FROM 'string' THEN
        RAISE EXCEPTION 'Invalid directory hours' USING ERRCODE = '22023';
      END IF;
      IF hours_entry.value #>> '{}' = 'Closed' THEN CONTINUE; END IF;
      IF (hours_entry.value #>> '{}') !~ '^(1[0-2]|[1-9]):[0-5][0-9] (AM|PM) - (1[0-2]|[1-9]):[0-5][0-9] (AM|PM)$' THEN
        RAISE EXCEPTION 'Invalid directory hours' USING ERRCODE = '22023';
      END IF;
      IF pg_catalog.split_part(hours_entry.value #>> '{}', ' - ', 1)::time >=
         pg_catalog.split_part(hours_entry.value #>> '{}', ' - ', 2)::time THEN
        RAISE EXCEPTION 'Closing time must follow opening time' USING ERRCODE = '22023';
      END IF;
    END LOOP;
  END IF;

  UPDATE public.businesses
  SET description = CASE WHEN _patch ? 'description' THEN _patch->>'description' ELSE listing.description END,
      hours = CASE WHEN _patch ? 'hours' THEN _patch->'hours' ELSE listing.hours END
  WHERE id = listing.id
  RETURNING * INTO listing;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Directory listing unavailable' USING ERRCODE = '42501';
  END IF;
  RETURN private.directory_listing_editor_projection_v1(listing);
END;
$function$;

REVOKE ALL ON FUNCTION private.directory_listing_editor_projection_v1(public.businesses),
  private.directory_listing_require_editor_v1(uuid,public.businesses) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.directory_listing_read_v1(uuid),
  public.directory_listing_update_v1(uuid,timestamptz,jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.directory_listing_read_v1(uuid),
  public.directory_listing_update_v1(uuid,timestamptz,jsonb) TO authenticated;

COMMIT;
