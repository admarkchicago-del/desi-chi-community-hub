CREATE OR REPLACE FUNCTION public.analytics_set_ingest_v1(_enabled boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.analytics_is_measurement_staff_v1() THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
  IF _enabled IS NULL THEN RAISE EXCEPTION 'Invalid value' USING ERRCODE='22023'; END IF;
  UPDATE public.analytics_settings SET ingest_enabled=_enabled, updated_at=now(), updated_by=auth.uid() WHERE id;
  INSERT INTO public.admin_audit_log(actor_id, action, module, record_table, diff)
  VALUES (auth.uid(), CASE WHEN _enabled THEN 'analytics.ingest_enabled' ELSE 'analytics.ingest_disabled' END, 'analytics', 'analytics_settings', jsonb_build_object('ingest_enabled', _enabled));
  RETURN _enabled;
END $$;
REVOKE ALL ON FUNCTION public.analytics_set_ingest_v1(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.analytics_set_ingest_v1(boolean) TO authenticated;