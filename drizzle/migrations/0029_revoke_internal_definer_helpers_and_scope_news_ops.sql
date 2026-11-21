REVOKE EXECUTE ON FUNCTION public.reels_market_for(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.news_build_search_doc(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.directory_upgrade_score(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_effective_business_entitlements(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.business_market(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.compute_claim_risk_flags(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.directory_checkout_gate(text, public.billing_environment) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reels_market_for(uuid), public.news_build_search_doc(uuid), public.directory_upgrade_score(uuid, integer),
  public.get_effective_business_entitlements(uuid), public.business_market(uuid), public.compute_claim_risk_flags(uuid),
  public.directory_checkout_gate(text, public.billing_environment) TO service_role;

CREATE OR REPLACE FUNCTION public.news_ops_settings_get()
 RETURNS public.news_ops_settings
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT * FROM public.news_ops_settings WHERE id AND public.news_is_editor(auth.uid());
$function$;
REVOKE EXECUTE ON FUNCTION public.news_ops_settings_get() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.news_ops_settings_get() TO authenticated, service_role;