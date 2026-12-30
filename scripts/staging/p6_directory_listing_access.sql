-- Isolated Prompt 6 candidate. Apply separately from the managed migration journal.
BEGIN;

CREATE FUNCTION private.directory_listing_normalize_day_hours_v1(_value jsonb)
RETURNS text LANGUAGE plpgsql STABLE SET search_path = '' AS $function$
DECLARE
  value_text text;
  parts text[];
  opening_hour integer;
  closing_hour integer;
  opening_time time;
  closing_time time;
BEGIN
  IF pg_catalog.jsonb_typeof(_value) IS DISTINCT FROM 'string' THEN RETURN NULL; END IF;
  value_text := pg_catalog.lower(pg_catalog.btrim(_value #>> '{}'));
  IF value_text = 'closed' THEN RETURN 'Closed'; END IF;

  -- Accept legacy 24-hour times and en dashes, then emit the editor's canonical format.
  parts := pg_catalog.regexp_match(value_text,
    '^([0-9]{1,2})(?::([0-5][0-9]))?[[:space:]]*(am|pm)?[[:space:]]*[-–][[:space:]]*([0-9]{1,2})(?::([0-5][0-9]))?[[:space:]]*(am|pm)?$');
  IF parts IS NULL THEN RETURN NULL; END IF;

  opening_hour := parts[1]::integer;
  closing_hour := parts[4]::integer;
  IF opening_hour > 23 OR closing_hour > 23
     OR (parts[3] IS NOT NULL AND opening_hour NOT BETWEEN 1 AND 12)
     OR (parts[6] IS NOT NULL AND closing_hour NOT BETWEEN 1 AND 12) THEN
    RETURN NULL;
  END IF;
  IF parts[3] IS NOT NULL THEN
    opening_hour := opening_hour % 12 + CASE WHEN parts[3] = 'pm' THEN 12 ELSE 0 END;
  END IF;
  IF parts[6] IS NOT NULL THEN
    closing_hour := closing_hour % 12 + CASE WHEN parts[6] = 'pm' THEN 12 ELSE 0 END;
  END IF;
  opening_time := pg_catalog.make_time(opening_hour, coalesce(parts[2]::integer, 0), 0);
  closing_time := pg_catalog.make_time(closing_hour, coalesce(parts[5]::integer, 0), 0);
  IF opening_time >= closing_time THEN RETURN NULL; END IF;
  RETURN pg_catalog.to_char(date '2000-01-01' + opening_time, 'FMHH12:MI AM') || ' - '
    || pg_catalog.to_char(date '2000-01-01' + closing_time, 'FMHH12:MI AM');
END;
$function$;

CREATE FUNCTION private.directory_listing_editor_projection_v1(_listing public.businesses)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = '' AS $function$
  WITH weekdays(day) AS (
    VALUES ('monday'), ('tuesday'), ('wednesday'), ('thursday'), ('friday'), ('saturday'), ('sunday')
  ), schedule AS (
    SELECT day, coalesce(
      private.directory_listing_normalize_day_hours_v1(_listing.hours->day),
      private.directory_listing_normalize_day_hours_v1(_listing.hours->pg_catalog.initcap(day))
    ) AS hours FROM weekdays
  )
  SELECT pg_catalog.jsonb_build_object(
    'id', _listing.id, 'name', _listing.name, 'status', _listing.status,
    'description', _listing.description,
    'hours', coalesce(pg_catalog.jsonb_object_agg(day, hours) FILTER (WHERE hours IS NOT NULL), '{}'::jsonb),
    'revision', _listing.updated_at
  ) FROM schedule;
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
         OR private.directory_listing_normalize_day_hours_v1(hours_entry.value) IS DISTINCT FROM (hours_entry.value #>> '{}')
         OR pg_catalog.jsonb_typeof(hours_entry.value) IS DISTINCT FROM 'string' THEN
        RAISE EXCEPTION 'Invalid directory hours' USING ERRCODE = '22023';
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

REVOKE ALL ON FUNCTION private.directory_listing_normalize_day_hours_v1(jsonb),
  private.directory_listing_editor_projection_v1(public.businesses),
  private.directory_listing_require_editor_v1(uuid,public.businesses) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.directory_listing_read_v1(uuid),
  public.directory_listing_update_v1(uuid,timestamptz,jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.directory_listing_read_v1(uuid),
  public.directory_listing_update_v1(uuid,timestamptz,jsonb) TO authenticated;

COMMIT;
