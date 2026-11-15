CREATE OR REPLACE FUNCTION public.account_deals_ensure_prospect_v1(_business_id uuid, _stage text DEFAULT NULL::text, _priority integer DEFAULT NULL::integer, _note text DEFAULT NULL::text, _source text DEFAULT 'directory'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := public.deals_require_staff(); a record; prev text;
BEGIN

 DECLARE stack text; BEGIN
 GET DIAGNOSTICS stack = PG_CONTEXT;
 PERFORM public.deals_require_staff(); PERFORM public.account_security_require_v1();
 IF _stage IS NOT NULL OR _priority IS NOT NULL OR _note IS NOT NULL OR _source IS DISTINCT FROM 'directory' THEN RAISE EXCEPTION 'Invalid child effects' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.account_step_up_approvals_v1 approval_row WHERE approval_row.user_id=auth.uid() AND approval_row.session_id::text=auth.jwt()->>'session_id' AND approval_row.consumed_transaction=txid_current() AND approval_row.consumed_at IS NOT NULL AND approval_row.action IN ('admin_deals_assign_prospect','admin_deals_log_outreach') AND approval_row.target->>'_business_id'=_business_id::text AND position('PL/pgSQL function '||approval_row.action||'(' IN stack)>0) THEN RAISE EXCEPTION 'Exact executing parent required' USING ERRCODE='42501'; END IF;
 END;

  IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = _business_id) THEN
    RAISE EXCEPTION 'Business not found'; END IF;

  INSERT INTO public.deals_business_activation (business_id, stage, source, created_by, priority)
  VALUES (_business_id, coalesce(_stage::public.deals_activation_stage,'identified'), _source, uid, coalesce(_priority,2))
  ON CONFLICT (business_id) DO NOTHING;

  SELECT stage::text INTO prev FROM public.deals_business_activation WHERE business_id = _business_id;

  UPDATE public.deals_business_activation
     SET stage = coalesce(_stage::public.deals_activation_stage, stage),
         priority = coalesce(_priority, priority),
         internal_note = coalesce(_note, internal_note),
         updated_at = now()
   WHERE business_id = _business_id
   RETURNING * INTO a;

  PERFORM public.deals_activation_audit(
    CASE WHEN _stage IS NULL THEN 'deals.prospect.created' ELSE 'deals.activation.stage_changed' END,
    _business_id, uid, jsonb_build_object('from', prev, 'to', a.stage::text));
  RETURN to_jsonb(a);
END $function$


;
CREATE OR REPLACE FUNCTION public.admin_deals_assign_prospect(_business_id uuid, _assignee uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := public.deals_require_staff(); a record;
BEGIN
 PERFORM public.account_security_consume_v1('admin_deals_assign_prospect',jsonb_build_object('_business_id',_business_id,'_assignee',_assignee));
  IF _assignee IS NOT NULL AND NOT public.deals_is_staff(_assignee) THEN
    RAISE EXCEPTION 'Assignee must be a staff member'; END IF;
  PERFORM public.account_deals_ensure_prospect_v1(_business_id, NULL, NULL, NULL, 'directory');
  UPDATE public.deals_business_activation
     SET assigned_to = _assignee, assigned_at = CASE WHEN _assignee IS NULL THEN NULL ELSE now() END,
         updated_at = now()
   WHERE business_id = _business_id RETURNING * INTO a;
  PERFORM public.deals_activation_audit('deals.prospect.assigned', _business_id, uid,
          jsonb_build_object('assigned_to', _assignee));
  RETURN to_jsonb(a);
END $function$

;
CREATE OR REPLACE FUNCTION public.admin_deals_log_outreach(_business_id uuid, _channel text, _outcome text, _note text DEFAULT NULL::text, _next_follow_up timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := public.deals_require_staff(); a record; log_row record;
BEGIN
 PERFORM public.account_security_consume_v1('admin_deals_log_outreach',jsonb_build_object('_business_id',_business_id,'_channel',_channel,'_outcome',_outcome,'_note',_note,'_next_follow_up',_next_follow_up));
  PERFORM public.account_deals_ensure_prospect_v1(_business_id, NULL, NULL, NULL, 'directory');
  SELECT * INTO a FROM public.deals_business_activation WHERE business_id = _business_id;

  INSERT INTO public.deals_outreach_log (business_id, activation_id, actor_id, channel, outcome, note, next_follow_up_at)
  VALUES (_business_id, a.id, uid, _channel::public.deals_outreach_channel,
          _outcome::public.deals_outreach_outcome, nullif(btrim(_note),''), _next_follow_up)
  RETURNING * INTO log_row;

  UPDATE public.deals_business_activation
     SET first_contacted_at = coalesce(first_contacted_at, now()),
         last_contacted_at = now(),
         next_follow_up_at = _next_follow_up,
         stage = CASE
           WHEN _outcome = 'not_interested' THEN 'not_interested'::public.deals_activation_stage
           WHEN _outcome = 'invalid_contact' THEN 'unresponsive'::public.deals_activation_stage
           WHEN public.deals_stage_rank(stage) BETWEEN 1 AND 2 THEN 'contacted'::public.deals_activation_stage
           WHEN public.deals_stage_rank(stage) = 0 THEN 'contacted'::public.deals_activation_stage
           ELSE stage END,
         updated_at = now()
   WHERE business_id = _business_id;

  PERFORM public.deals_activation_audit('deals.prospect.outreach', _business_id, uid,
          jsonb_build_object('channel', _channel, 'outcome', _outcome));
  RETURN to_jsonb(log_row);
END $function$

;
CREATE OR REPLACE FUNCTION public.deals_activation_audit(_action text, _business_id uuid, _actor uuid, _meta jsonb DEFAULT '{}'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.admin_audit_log (actor_id, action, module, record_table, record_id, diff)
  VALUES (_actor, _action, 'deals', 'deals_business_activation', _business_id::text,
          coalesce(_meta,'{}'::jsonb) || jsonb_build_object('business_id', _business_id));
END $function$

;
CREATE OR REPLACE FUNCTION public.deals_is_staff(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(public.is_admin_user(_user_id), false)
$function$

;
CREATE OR REPLACE FUNCTION public.deals_require_staff()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT public.deals_is_staff(uid) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  RETURN uid;
END $function$

;
CREATE OR REPLACE FUNCTION public.deals_stage_rank(_s deals_activation_stage)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE _s
    WHEN 'identified' THEN 1 WHEN 'qualified' THEN 2 WHEN 'contacted' THEN 3
    WHEN 'invited' THEN 4 WHEN 'accepted' THEN 5 WHEN 'deal_started' THEN 6
    WHEN 'deal_submitted' THEN 7 WHEN 'activated' THEN 8 ELSE 0 END
$function$
;
