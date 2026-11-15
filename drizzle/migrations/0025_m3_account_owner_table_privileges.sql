REVOKE ALL ON public.account_preferences_v1, public.account_privacy_requests_v1 FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.account_preferences_v1 TO authenticated;
GRANT SELECT ON public.account_privacy_requests_v1 TO authenticated;
GRANT ALL ON public.account_preferences_v1, public.account_privacy_requests_v1 TO service_role;
COMMENT ON TABLE public.account_preferences_v1 IS 'Owner-RLS; authenticated SELECT/INSERT/UPDATE only. New tables need explicit ACL revocation.';
COMMENT ON TABLE public.account_privacy_requests_v1 IS 'Owner SELECT only; writes via account_privacy_request_v1 RPC.';