REVOKE EXECUTE ON FUNCTION public.news_delivery_state() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.news_delivery_state() TO service_role;