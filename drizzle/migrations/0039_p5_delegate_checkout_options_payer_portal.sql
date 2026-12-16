CREATE FUNCTION private.billing_payer_subscription(_user uuid, _business uuid, _env public.billing_environment)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE n integer; s public.directory_subscriptions%ROWTYPE; BEGIN
  IF _user IS NULL OR _business IS NULL OR _env IS NULL THEN RETURN NULL; END IF;
  IF private.identity_user_active(_user) IS DISTINCT FROM TRUE THEN RETURN NULL; END IF;
  SELECT pg_catalog.count(*) INTO n FROM public.directory_subscriptions d
   WHERE d.business_id=_business AND d.environment=_env AND d.provider='stripe'
     AND d.billing_status IN ('trialing','active','past_due','grace','unpaid');
  IF n IS DISTINCT FROM 1 THEN RETURN NULL; END IF;
  SELECT d.* INTO s FROM public.directory_subscriptions d
   WHERE d.business_id=_business AND d.environment=_env AND d.provider='stripe'
     AND d.billing_status IN ('trialing','active','past_due','grace','unpaid');
  IF s.payer_user_id IS NULL OR s.payer_user_id IS DISTINCT FROM _user THEN RETURN NULL; END IF;
  IF s.provider_subscription_id IS NULL OR s.billing_customer_id IS NULL
     OR s.provider_customer_id IS NULL OR s.provider_customer_id='' THEN RETURN NULL; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.billing_customers c
                  WHERE c.id=s.billing_customer_id AND c.user_id=_user AND c.provider='stripe'
                    AND c.environment=_env AND c.provider_customer_id=s.provider_customer_id) THEN RETURN NULL; END IF;
  RETURN s.id;
END $f$;
REVOKE ALL ON FUNCTION private.billing_payer_subscription(uuid,uuid,public.billing_environment) FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON FUNCTION private.billing_payer_subscription(uuid,uuid,public.billing_environment) IS 'Portal eligibility: the single current directory subscription of this business in this exact environment whose recorded original payer is this active user, with a matching billing customer record. Never infers a payer from ownership, roles, staff permissions or another environment. NULL = not eligible.';

CREATE FUNCTION public.billing_authorize_portal_payer_v1(_user_id uuid, _business_id uuid, _environment public.billing_environment)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE sid uuid; cust text; BEGIN
  sid:=private.billing_payer_subscription(_user_id,_business_id,_environment);
  IF sid IS NULL THEN RAISE EXCEPTION 'Billing portal unavailable' USING ERRCODE='42501'; END IF;
  SELECT d.provider_customer_id INTO cust FROM public.directory_subscriptions d WHERE d.id=sid;
  IF cust IS NULL THEN RAISE EXCEPTION 'Billing portal unavailable' USING ERRCODE='42501'; END IF;
  RETURN pg_catalog.jsonb_build_object('business_id',_business_id,'environment',_environment,'provider_customer_id',cust);
END $f$;
REVOKE ALL ON FUNCTION public.billing_authorize_portal_payer_v1(uuid,uuid,public.billing_environment) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.billing_authorize_portal_payer_v1(uuid,uuid,public.billing_environment) TO service_role;

CREATE FUNCTION public.billing_my_payer_subscriptions_v1()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE uid uuid:=private.identity_gate(); BEGIN
  RETURN pg_catalog.jsonb_build_object('subscriptions', coalesce((
    SELECT pg_catalog.jsonb_agg(x.item ORDER BY x.label, x.business_id, x.environment) FROM (
      SELECT b.name AS label, d.business_id, d.environment, pg_catalog.jsonb_build_object(
               'business_id',d.business_id,'business',b.name,'plan_code',d.plan_code,
               'billing_interval',d.billing_interval,'billing_status',d.billing_status,'environment',d.environment,
               'current_period_end',d.current_period_end,'cancel_at_period_end',d.cancel_at_period_end) AS item
        FROM public.directory_subscriptions d JOIN public.businesses b ON b.id=d.business_id
       WHERE d.payer_user_id=uid
         AND private.billing_payer_subscription(uid,d.business_id,d.environment)=d.id
       ORDER BY b.name, d.business_id, d.environment LIMIT 50) x), '[]'::jsonb));
END $f$;
REVOKE ALL ON FUNCTION public.billing_my_payer_subscriptions_v1() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.billing_my_payer_subscriptions_v1() TO authenticated;

CREATE FUNCTION public.billing_delegate_checkout_options_v1()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE uid uuid:=private.identity_gate(); env public.billing_environment; BEGIN
  IF private.identity_flag('professional_workspaces') IS DISTINCT FROM TRUE THEN
    RETURN pg_catalog.jsonb_build_object('enabled',false,'businesses','[]'::jsonb,'prices','[]'::jsonb,'gates','{}'::jsonb);
  END IF;
  SELECT (CASE WHEN l.live_billing_enabled THEN 'live' ELSE 'test' END)::public.billing_environment INTO env
    FROM public.directory_launch_settings l WHERE l.id;
  env:=coalesce(env,'test'::public.billing_environment);
  RETURN pg_catalog.jsonb_build_object(
    'enabled',true,
    'businesses',coalesce((
      SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('business_id',x.id,'business',x.name,'decision',x.reason) ORDER BY x.name, x.id) FROM (
        SELECT b.id, b.name, private.identity_decide(uid,'billing.manage','business',b.id) AS reason
          FROM (SELECT r.facet_id FROM public.entity_member_role_bindings r JOIN public.entity_members m ON m.id=r.member_id
                 WHERE m.user_id=uid AND m.state='active' AND r.state='active' AND r.facet_kind='business'
                UNION
                SELECT g.facet_id FROM public.entity_member_grants g JOIN public.entity_members m ON m.id=g.member_id
                 WHERE m.user_id=uid AND m.state='active' AND g.state='active' AND g.source_kind='exception'
                   AND g.capability='billing.manage' AND g.facet_kind='business') c
          JOIN public.businesses b ON b.id=c.facet_id
         WHERE b.owner_id IS NOT NULL AND b.owner_id IS DISTINCT FROM uid
         ORDER BY b.name, b.id LIMIT 50) x
       WHERE x.reason IN ('allow','assurance_required')),'[]'::jsonb),
    'prices',coalesce((
      SELECT pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('plan_code',p.plan_code,'billing_interval',p.billing_interval,
               'unit_amount_cents',p.unit_amount_cents,'currency',p.currency,
               'purchasable',p.purchasable AND p.provider_price_id IS NOT NULL) ORDER BY p.plan_code, p.billing_interval)
        FROM public.directory_billing_prices p
       WHERE p.active AND p.environment=env AND p.provider='stripe' AND p.plan_code IN ('premium','featured')),'[]'::jsonb),
    'gates',pg_catalog.jsonb_build_object(
      'premium',(SELECT pg_catalog.jsonb_build_object('allowed',(g->>'allowed')::boolean IS TRUE,'reason',g->'reason') FROM (SELECT public.directory_checkout_gate('premium',env) AS g) q),
      'featured',(SELECT pg_catalog.jsonb_build_object('allowed',(g->>'allowed')::boolean IS TRUE,'reason',g->'reason') FROM (SELECT public.directory_checkout_gate('featured',env) AS g) q)));
END $f$;
REVOKE ALL ON FUNCTION public.billing_delegate_checkout_options_v1() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.billing_delegate_checkout_options_v1() TO authenticated;

REVOKE ALL ON FUNCTION public.billing_authorize_portal(uuid,uuid) FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON FUNCTION public.billing_authorize_portal(uuid,uuid) IS 'DEPRECATED: replaced by billing_authorize_portal_payer_v1 (original payer only, exact environment). No role may execute this function.';
NOTIFY pgrst, 'reload schema';