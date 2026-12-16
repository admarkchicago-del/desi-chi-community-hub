CREATE FUNCTION private.identity_entitled(_cap text, _kind text, _scope uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
  SELECT CASE
    WHEN _cap='billing.manage' AND _kind='business' AND _scope IS NOT NULL THEN
      EXISTS (SELECT 1 FROM public.businesses b WHERE b.id=_scope AND b.owner_id IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM public.directory_subscriptions s
                       WHERE s.business_id=_scope
                         AND s.billing_status IN ('trialing','active','past_due','grace'))
    ELSE false
  END $f$;
REVOKE ALL ON FUNCTION private.identity_entitled(text,text,uuid) FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON FUNCTION private.identity_entitled(text,text,uuid) IS 'Capability-specific product eligibility. Only billing.manage on a business facet is mapped: directory subscription CHECKOUT eligibility (no trialing/active/past_due/grace subscription in any environment). It confers no portal, price, plan or payment authority. Every other capability/kind is false.';

CREATE OR REPLACE FUNCTION private.identity_decide(_user uuid, _cap text, _kind text, _scope uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c private.identity_capabilities%ROWTYPE; ent uuid; org uuid; ok boolean:=false; BEGIN
  IF _user IS NULL THEN RETURN 'unauthenticated'; END IF;
  IF private.identity_user_active(_user) IS DISTINCT FROM TRUE THEN RETURN 'account_inactive'; END IF;
  SELECT * INTO c FROM private.identity_capabilities WHERE capability=_cap;
  IF NOT FOUND OR _kind IS NULL OR NOT (_kind=ANY(c.scope_kinds)) OR _scope IS NULL THEN RETURN 'unknown_capability_or_scope'; END IF;
  IF private.identity_flag('professional_workspaces') IS DISTINCT FROM TRUE THEN RETURN 'launch_disabled'; END IF;
  IF _kind='event' THEN
    SELECT e.organizer_id INTO org FROM public.events e WHERE e.id=_scope;
    ent:=private.identity_facet_entity('organizer',org);
    IF ent IS NULL OR NOT private.identity_entity_eligible(ent) THEN RETURN 'scope_ineligible'; END IF;
    ok:=EXISTS (SELECT 1 FROM public.event_assignments a WHERE a.event_id=_scope AND a.user_id=_user AND a.capability=_cap
                 AND a.revoked_at IS NULL AND a.valid_from<=now() AND a.expires_at>now())
        OR ('organizer'=ANY(c.scope_kinds) AND private.identity_holds(_user,_cap,'organizer',org));
  ELSE
    ent:=private.identity_facet_entity(_kind,_scope);
    IF ent IS NULL OR NOT private.identity_entity_eligible(ent) THEN RETURN 'scope_ineligible'; END IF;
    ok:=private.identity_holds(_user,_cap,_kind,_scope);
  END IF;
  IF EXISTS (SELECT 1 FROM public.entity_members
             WHERE entity_id=ent AND user_id=_user AND state='suspended') THEN
    RETURN 'membership_suspended';
  END IF;
  IF NOT ok THEN RETURN 'no_grant'; END IF;
  IF c.requires_entitlement AND private.identity_entitled(_cap,_kind,_scope) IS NOT TRUE THEN RETURN 'entitlement_unverified'; END IF;
  IF c.requires_assurance THEN
    IF _user IS DISTINCT FROM auth.uid() THEN RETURN 'assurance_unavailable'; END IF;
    IF public.account_security_fresh_v1() IS DISTINCT FROM TRUE THEN RETURN 'assurance_required'; END IF;
  END IF;
  RETURN 'allow';
END $function$;
REVOKE ALL ON FUNCTION private.identity_decide(uuid,text,text,uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.billing_authorize_checkout_delegated_v1(_business_id uuid, _plan_code text, _billing_interval public.billing_interval, _environment public.billing_environment)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE uid uuid:=private.identity_gate(); owner uuid; r jsonb; BEGIN
  IF _business_id IS NULL OR _plan_code IS NULL OR _billing_interval IS NULL OR _environment IS NULL THEN
    RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  -- One exact scoped decision for the current caller: launch gate, active actor, exact business
  -- facet role, suspended membership, checkout eligibility and fresh MFA.
  PERFORM private.identity_require(uid,'billing.manage','business',_business_id);
  SELECT b.owner_id INTO owner FROM public.businesses b WHERE b.id=_business_id;
  IF owner IS NULL THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  -- Exact native plan/price/environment/gate/subscription validation, unchanged. It is evaluated
  -- against the canonical owner only to reuse those checks; no owner or payer data is returned.
  r:=public.billing_authorize_checkout(owner,_business_id,_plan_code,_billing_interval,_environment);
  IF r IS NULL OR r->>'provider_price_id' IS NULL THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
  RETURN pg_catalog.jsonb_build_object(
    'business_id',_business_id,'plan_code',_plan_code,'billing_interval',_billing_interval,'environment',_environment,
    'provider_price_id',r->'provider_price_id','unit_amount_cents',r->'unit_amount_cents','currency',r->'currency');
END $f$;
REVOKE ALL ON FUNCTION public.billing_authorize_checkout_delegated_v1(uuid,text,public.billing_interval,public.billing_environment) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.billing_authorize_checkout_delegated_v1(uuid,text,public.billing_interval,public.billing_environment) TO authenticated;
NOTIFY pgrst, 'reload schema';