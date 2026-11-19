REVOKE EXECUTE ON FUNCTION public.account_security_target_v1(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.account_security_target_v1(text, jsonb) TO service_role;