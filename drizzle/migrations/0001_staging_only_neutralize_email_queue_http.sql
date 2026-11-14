-- STAGING-ONLY (identity security staging copy). DO NOT PROMOTE to source/live.
-- Originals of public.email_queue_dispatch() and public.email_queue_wake() posted to the
-- source project's process-email-queue endpoint; preserved verbatim in
-- docs/identity/staging-environment.md. Here they become inert no-ops.
CREATE OR REPLACE FUNCTION public.email_queue_dispatch()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  RAISE WARNING 'staging: email_queue_dispatch disabled (no outbound email)';
  RETURN;
END;
$$;
CREATE OR REPLACE FUNCTION public.email_queue_wake()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.email_queue_dispatch() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.email_queue_wake() FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.email_queue_dispatch() IS 'STAGING-ONLY neutralized; original in docs/identity/staging-environment.md';
COMMENT ON FUNCTION public.email_queue_wake() IS 'STAGING-ONLY neutralized; original in docs/identity/staging-environment.md';