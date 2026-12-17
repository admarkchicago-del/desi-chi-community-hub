-- Prompt 5 follow-up: release a checkout slot as soon as Stripe's signed expiry is on record.
-- Forward-only replacement of public.billing_reserve_directory_checkout_v1 (same signature, owner,
-- SECURITY DEFINER, empty search_path, advisory lock, margin, reuse, subscription check and
-- legacy fallback). The only change is the extra AND NOT (...) on the blocking-candidate query.
-- No row, deadline, index, grant or other function changes.
CREATE OR REPLACE FUNCTION public.billing_reserve_directory_checkout_v1(
  _user_id uuid, _business_id uuid, _environment public.billing_environment,
  _plan_code text, _billing_interval public.billing_interval, _provider_price_id text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $f$
DECLARE
  current_time_at_lock timestamptz;
  candidate record;
  reservation_id uuid;
  provider_expiry bigint;
BEGIN
  IF _user_id IS NULL OR _business_id IS NULL OR _environment IS NULL
     OR _plan_code IS NULL OR _billing_interval IS NULL
     OR coalesce(_provider_price_id, '') = '' THEN
    RAISE EXCEPTION 'Invalid checkout reservation' USING ERRCODE = '22023';
  END IF;
  -- No database locks are held across provider calls. The committed row is the reservation.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(_business_id::text || ':' || _environment::text, 0)
  );
  current_time_at_lock := pg_catalog.clock_timestamp();

  SELECT s.*, count(*) OVER () AS candidates INTO candidate
  FROM public.directory_checkout_sessions s
  WHERE s.business_id = _business_id AND s.environment = _environment
    AND (
      s.provider_expires_at + interval '1 minute' > current_time_at_lock
      OR (s.provider_expires_at IS NULL AND s.status <> 'complete'
          AND s.provider_session_id IS NOT NULL
          AND greatest(s.expires_at, s.created_at + interval '24 hours') + interval '1 minute' > current_time_at_lock)
    )
    -- A session Stripe itself reported expired can no longer be open. Release it early only on
    -- that proof: the recorded row is already 'expired' AND the webhook ledger holds a
    -- successfully processed checkout.session.expired for this exact session and environment.
    AND NOT (
      s.status = 'expired' AND s.provider = 'stripe' AND s.provider_session_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.billing_webhook_events e
        WHERE e.provider = 'stripe' AND e.environment = s.environment
          AND e.event_type = 'checkout.session.expired'
          AND e.object_id = s.provider_session_id
          AND e.processing_status = 'processed' AND e.processed_at IS NOT NULL AND e.error IS NULL
      )
    )
  ORDER BY s.created_at DESC, s.id LIMIT 1;
  IF FOUND THEN
    IF candidate.candidates = 1 AND candidate.status = 'open' AND candidate.provider = 'stripe'
       AND candidate.user_id = _user_id AND candidate.plan_code = _plan_code
       AND candidate.billing_interval = _billing_interval
       AND candidate.provider_price_id = _provider_price_id
       AND candidate.provider_session_id IS NOT NULL THEN
      RETURN pg_catalog.jsonb_build_object('kind', 'reuse', 'provider_session_id', candidate.provider_session_id);
    END IF;
    RETURN pg_catalog.jsonb_build_object('kind', 'busy');
  END IF;

  -- A prior request might have completed while its provider event was being recorded.
  IF EXISTS (
    SELECT 1 FROM public.directory_subscriptions s
    WHERE s.business_id = _business_id AND s.environment = _environment
      AND s.billing_status IN ('trialing', 'active', 'past_due', 'grace', 'unpaid')
  ) THEN
    RETURN pg_catalog.jsonb_build_object('kind', 'busy');
  END IF;

  UPDATE public.directory_checkout_sessions s SET status = 'expired', updated_at = current_time_at_lock
  WHERE s.business_id = _business_id AND s.environment = _environment
    AND s.status = 'open' AND s.provider_expires_at + interval '1 minute' <= current_time_at_lock;

  -- Send this exact expiry to Stripe. An ambiguous create or save failure keeps the slot
  -- occupied until the provider session can no longer be open, with a clock-skew margin.
  provider_expiry := floor(extract(epoch FROM current_time_at_lock + interval '1 hour'))::bigint;
  INSERT INTO public.directory_checkout_sessions (
    business_id, user_id, environment, plan_code, billing_interval, provider, provider_price_id,
    status, expires_at, provider_expires_at
  ) VALUES (
    _business_id, _user_id, _environment, _plan_code, _billing_interval, 'stripe', _provider_price_id,
    'open', pg_catalog.to_timestamp(provider_expiry), pg_catalog.to_timestamp(provider_expiry)
  ) RETURNING id INTO reservation_id;
  RETURN pg_catalog.jsonb_build_object('kind', 'reserved', 'id', reservation_id, 'expires_at', provider_expiry);
END $f$;

REVOKE ALL ON FUNCTION public.billing_reserve_directory_checkout_v1(uuid,uuid,public.billing_environment,text,public.billing_interval,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.billing_reserve_directory_checkout_v1(uuid,uuid,public.billing_environment,text,public.billing_interval,text) TO service_role;
NOTIFY pgrst, 'reload schema';
