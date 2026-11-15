-- Applied staging definitions; LOCAL synthetic schema only, not provider MFA.
CREATE OR REPLACE FUNCTION public.account_security_session_valid_v1()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT EXISTS(SELECT 1 FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id WHERE s.id::text=auth.jwt()->>'session_id' AND s.user_id=auth.uid() AND (s.not_after IS NULL OR s.not_after>now()) AND (u.banned_until IS NULL OR u.banned_until<=now())); $function$

;
CREATE OR REPLACE FUNCTION public.account_security_fresh_v1()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
 SELECT COALESCE(
 public.account_security_session_valid_v1()
 AND jsonb_typeof(auth.jwt()->'aal')='string' AND auth.jwt()->>'aal'='aal2'
 AND jsonb_typeof(auth.jwt()->'session_id')='string'
 AND EXISTS(SELECT 1 FROM auth.sessions s JOIN auth.mfa_factors f ON f.id=s.factor_id WHERE s.id::text=auth.jwt()->>'session_id' AND s.user_id=auth.uid() AND s.aal::text='aal2' AND f.user_id=auth.uid() AND f.status::text='verified')
 AND EXISTS(SELECT 1 FROM auth.mfa_amr_claims a JOIN auth.sessions s ON s.id=a.session_id WHERE s.id::text=auth.jwt()->>'session_id' AND s.user_id=auth.uid() AND a.authentication_method='totp' AND a.updated_at BETWEEN now()-interval '10 minutes' AND now())
 AND EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(auth.jwt()->'amr')='array' THEN auth.jwt()->'amr' ELSE '[]'::jsonb END) a WHERE jsonb_typeof(a)='object' AND a->>'method'='totp' AND CASE WHEN jsonb_typeof(a->'timestamp')='number' AND a->>'timestamp' ~ '^[0-9]{1,20}$' THEN (a->>'timestamp')::numeric BETWEEN extract(epoch FROM now())-600 AND extract(epoch FROM now()) ELSE false END), false);
$function$

;
CREATE OR REPLACE FUNCTION public.account_security_require_v1()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ BEGIN IF public.account_security_fresh_v1() IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Recent authenticator verification required' USING ERRCODE='42501'; END IF; END $function$

;
CREATE OR REPLACE FUNCTION public.account_security_actor_active_v1()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid() AND (banned_until IS NULL OR banned_until<=now())); $function$

;
CREATE OR REPLACE FUNCTION public.account_security_action_tables_v1(_action text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT CASE _action
 WHEN 'admin_deals_assign_prospect' THEN ARRAY['admin_audit_log','deals_business_activation']::text[]
 WHEN 'admin_deals_log_outreach' THEN ARRAY['admin_audit_log','deals_business_activation','deals_outreach_log']::text[]
 WHEN 'admin_claim_begin_review' THEN ARRAY['admin_audit_log','business_claims']::text[]
 WHEN 'admin_claim_cancel' THEN ARRAY['admin_audit_log','business_claims']::text[]
 WHEN 'admin_claim_reject' THEN ARRAY['admin_audit_log','business_claims']::text[]
 WHEN 'admin_claim_request_verification' THEN ARRAY['admin_audit_log','business_claims']::text[]
 WHEN 'admin_create_support_ticket' THEN ARRAY['admin_audit_log','directory_support_tickets']::text[]
 WHEN 'admin_deals_approve' THEN ARRAY['admin_audit_log','deals']::text[]
 WHEN 'admin_deals_archive' THEN ARRAY['admin_audit_log','deals']::text[]
 WHEN 'admin_deals_expire' THEN ARRAY['admin_audit_log','deals']::text[]
 WHEN 'admin_deals_reject' THEN ARRAY['admin_audit_log','deals']::text[]
 WHEN 'admin_deals_revoke_invitation' THEN ARRAY['admin_audit_log','deals_business_invitations']::text[]
 WHEN 'admin_deals_set_featured' THEN ARRAY['admin_audit_log','deals']::text[]
 WHEN 'admin_deals_upsert_prospect' THEN ARRAY['admin_audit_log','deals_business_activation']::text[]
 WHEN 'admin_directory_assign_replacement_v1' THEN ARRAY['admin_audit_log','businesses']::text[]
 WHEN 'admin_enroll_founding_business' THEN ARRAY['admin_audit_log','founding_members']::text[]
 WHEN 'admin_event_clear_featured' THEN ARRAY['admin_audit_log','events']::text[]
 WHEN 'admin_event_set_featured' THEN ARRAY['admin_audit_log','events']::text[]
 WHEN 'admin_events_create_event' THEN ARRAY['admin_audit_log','event_organizers','events']::text[]
 WHEN 'admin_events_revoke_invitation' THEN ARRAY['event_organizer_invitations']::text[]
 WHEN 'admin_events_set_organizer_verification' THEN ARRAY['admin_audit_log','event_organizers']::text[]
 WHEN 'admin_events_set_promotion_status' THEN ARRAY['event_promotion_interest']::text[]
 WHEN 'admin_grant_business_entitlement' THEN ARRAY['admin_audit_log','business_entitlement_overrides','business_plan_history']::text[]
 WHEN 'admin_jobs_set_targets' THEN ARRAY['jobs_launch_settings']::text[]
 WHEN 'admin_log_opportunity_activity' THEN ARRAY['admin_audit_log','directory_opportunities','directory_opportunity_activities']::text[]
 WHEN 'admin_marketplace_set_placement_inventory' THEN ARRAY['admin_audit_log','marketplace_placement_inventory']::text[]
 WHEN 'admin_marketplace_set_seller_cohort' THEN ARRAY['admin_audit_log','seller_profiles']::text[]
 WHEN 'admin_news_submission_convert' THEN ARRAY['admin_audit_log','news_articles','news_story_submissions']::text[]
 WHEN 'admin_news_submission_review' THEN ARRAY['admin_audit_log','news_story_submissions']::text[]
 WHEN 'admin_record_launch_baseline' THEN ARRAY['admin_audit_log','directory_launch_baseline']::text[]
 WHEN 'admin_reels_add_note' THEN ARRAY['admin_audit_log','reel_moderation_notes']::text[]
 WHEN 'admin_reels_approve' THEN ARRAY['admin_audit_log','reel_moderation_notes','reels']::text[]
 WHEN 'admin_reels_archive' THEN ARRAY['admin_audit_log','reel_moderation_notes','reels']::text[]
 WHEN 'admin_reels_delete_prospect' THEN ARRAY['admin_audit_log','reel_creator_prospects']::text[]
 WHEN 'admin_reels_editorial_update' THEN ARRAY['admin_audit_log','reels']::text[]
 WHEN 'admin_reels_link_entities' THEN ARRAY['admin_audit_log','reels']::text[]
 WHEN 'admin_reels_log_outreach' THEN ARRAY['reel_creator_outreach','reel_creator_prospects']::text[]
 WHEN 'admin_reels_reject' THEN ARRAY['admin_audit_log','reel_moderation_notes','reels']::text[]
 WHEN 'admin_reels_resolve_report' THEN ARRAY['admin_audit_log','reel_reports']::text[]
 WHEN 'admin_reels_revoke_invitation' THEN ARRAY['admin_audit_log','reel_creator_invitations']::text[]
 WHEN 'admin_reels_set_featured' THEN ARRAY['admin_audit_log','reels']::text[]
 WHEN 'admin_reels_set_placement_inventory' THEN ARRAY['admin_audit_log','reel_placement_inventory']::text[]
 WHEN 'admin_reels_set_sponsored' THEN ARRAY['admin_audit_log','reels']::text[]
 WHEN 'admin_reels_upsert_prospect' THEN ARRAY['admin_audit_log','reel_creator_prospects']::text[]
 WHEN 'admin_revoke_business_entitlement' THEN ARRAY['admin_audit_log','business_entitlement_overrides','business_plan_history']::text[]
 WHEN 'admin_revoke_business_ownership' THEN ARRAY['admin_audit_log','business_claims','business_ownership_events','businesses']::text[]
 WHEN 'admin_set_business_featured' THEN ARRAY['admin_audit_log','business_plan_history','businesses']::text[]
 WHEN 'admin_set_business_plan' THEN ARRAY['admin_audit_log','business_plan_history','businesses']::text[]
 WHEN 'admin_set_commercial_market' THEN ARRAY['admin_audit_log','directory_commercial_markets']::text[]
 WHEN 'admin_set_featured_market' THEN ARRAY['admin_audit_log','featured_markets']::text[]
 WHEN 'admin_set_founding_program' THEN ARRAY['admin_audit_log','founding_program']::text[]
 WHEN 'admin_set_launch_checklist_item' THEN ARRAY['admin_audit_log','directory_launch_checklist']::text[]
 WHEN 'admin_set_launch_target' THEN ARRAY['admin_audit_log','directory_launch_targets']::text[]
 WHEN 'admin_set_opportunity_status' THEN ARRAY['admin_audit_log','directory_opportunities','directory_opportunity_activities']::text[]
 WHEN 'admin_update_support_ticket' THEN ARRAY['admin_audit_log','directory_support_tickets']::text[]
 WHEN 'admin_video_approve' THEN ARRAY['video_moderation_logs','videos']::text[]
 WHEN 'admin_video_editorial_update' THEN ARRAY['video_moderation_logs','videos']::text[]
 WHEN 'admin_video_reject' THEN ARRAY['video_moderation_logs','videos']::text[]
 WHEN 'admin_video_set_featured' THEN ARRAY['video_moderation_logs','videos']::text[]
 WHEN 'admin_video_set_sponsored' THEN ARRAY['video_moderation_logs','videos']::text[]

 WHEN 'event_admin_review' THEN ARRAY['event_moderation_logs','events']::text[]
 WHEN 'jobs_admin_clear_featured' THEN ARRAY['job_moderation_logs','jobs']::text[]
 WHEN 'jobs_admin_create_draft_for_employer' THEN ARRAY['admin_audit_log','jobs']::text[]
 WHEN 'jobs_admin_record_outreach' THEN ARRAY['admin_audit_log','job_employer_prospects']::text[]
 WHEN 'jobs_admin_resolve_report' THEN ARRAY['job_moderation_logs','job_reports','jobs']::text[]
 WHEN 'jobs_admin_revoke_invitation' THEN ARRAY['job_employer_invitations']::text[]
 WHEN 'jobs_admin_set_featured' THEN ARRAY['job_moderation_logs','jobs']::text[]
 WHEN 'jobs_admin_set_founding_pilot' THEN ARRAY['admin_audit_log','employers']::text[]
 WHEN 'jobs_admin_upsert_prospect' THEN ARRAY['job_employer_prospects']::text[]
 WHEN 'marketplace_moderate_listing' THEN ARRAY['admin_audit_log','classifieds_listings']::text[]
 WHEN 'marketplace_reset_report_count' THEN ARRAY['admin_audit_log','classifieds_listings']::text[]
 WHEN 'marketplace_resolve_listing_reports' THEN ARRAY['admin_audit_log','classified_reports']::text[]
 WHEN 'marketplace_set_category_duration' THEN ARRAY['admin_audit_log','marketplace_categories']::text[]
 WHEN 'marketplace_set_featured' THEN ARRAY['admin_audit_log','classifieds_listings']::text[]
 WHEN 'marketplace_set_seller_trust' THEN ARRAY['admin_audit_log','seller_profiles']::text[]
 WHEN 'news_ops_add_contributor_note' THEN ARRAY['news_contributor_notes']::text[]
 ELSE NULL::text[] END $function$

;
CREATE OR REPLACE FUNCTION public.account_security_owner_row_v1(_table text, _op text, _new jsonb, _old jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE actor text:=auth.uid()::text; row_new jsonb:=_new; row_old jsonb:=_old; allowed text[]; owner_key text:='user_id'; BEGIN
 IF actor IS NULL THEN RETURN false; END IF;
 IF _table IN ('content_saves_v1','deal_saves','saved_jobs','saved_listings','reel_saves','reel_likes') THEN RETURN COALESCE(CASE WHEN _op='INSERT' THEN row_new->>'user_id'=actor WHEN _op='DELETE' THEN row_old->>'user_id'=actor ELSE row_old->>'user_id'=actor AND row_new->>'user_id'=actor AND row_new=row_old END,false); END IF;
 CASE _table
 WHEN 'user_media_preferences' THEN allowed:=ARRAY['reels_audio_on','updated_at'];
 WHEN 'candidate_profiles' THEN allowed:=ARRAY['headline','summary','city','state','skills','languages','experience_years','open_to_work','work_authorization','visa_status','links','phone','email','updated_at'];
 WHEN 'job_alerts' THEN allowed:=ARRAY['keyword','category_slug','city','frequency','is_active'];
 WHEN 'resumes' THEN allowed:=ARRAY['file_url','file_name','is_primary'];
 WHEN 'seller_profiles' THEN allowed:=ARRAY['display_name','avatar_url','bio','city','state','updated_at'];
 WHEN 'employers' THEN owner_key:='owner_id'; allowed:=ARRAY['name','about','logo','website','email','phone','updated_at'];
 WHEN 'businesses' THEN owner_key:='owner_id'; allowed:=ARRAY['name','description','address','city','neighborhood','state','zip','phone','website','email','cover_image','logo','gallery','hours','social_links','tags','price_range','updated_at'];
 WHEN 'business_hours' THEN IF _op='INSERT' THEN RETURN EXISTS(SELECT 1 FROM public.businesses b WHERE b.id::text=row_new->>'business_id' AND b.owner_id::text=actor); ELSIF _op='DELETE' THEN RETURN EXISTS(SELECT 1 FROM public.businesses b WHERE b.id::text=row_old->>'business_id' AND b.owner_id::text=actor); ELSE RETURN COALESCE(row_new->>'business_id'=row_old->>'business_id' AND EXISTS(SELECT 1 FROM public.businesses b WHERE b.id::text=row_new->>'business_id' AND b.owner_id::text=actor),false); END IF;
 ELSE RETURN false;
 END CASE;
 IF _op='INSERT' AND _table IN ('user_media_preferences','candidate_profiles','job_alerts','resumes') THEN RETURN COALESCE(row_new->>owner_key=actor,false); END IF;
 IF _op='DELETE' AND _table IN ('job_alerts','resumes') THEN RETURN COALESCE(row_old->>owner_key=actor,false); END IF;
 RETURN COALESCE(_op='UPDATE' AND row_new->>owner_key=actor AND row_old->>owner_key=actor AND (row_new-allowed)=(row_old-allowed),false);
 END $function$

;
CREATE OR REPLACE FUNCTION public.account_security_target_v1(_action text, _target jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE f record; cols text:=''; pairs text:=''; i int; result jsonb; k text; BEGIN
 IF public.account_security_action_tables_v1(_action) IS NULL OR jsonb_typeof(_target) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Unavailable action or invalid target'; END IF;
 SELECT p.oid,p.proargnames,p.proargtypes,p.pronargs INTO f FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname=_action;
 IF f.oid IS NULL OR f.proargnames IS NULL OR (SELECT count(*) FROM jsonb_object_keys(_target))<>f.pronargs THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Exact canonical arguments required'; END IF;
 FOR i IN 1..f.pronargs LOOP k:=f.proargnames[i]; IF NOT (_target ? k) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Missing canonical argument'; END IF; IF i>1 THEN cols:=cols||','; pairs:=pairs||','; END IF; cols:=cols||format('%I %s',k,format_type(f.proargtypes[i-1],NULL)); pairs:=pairs||format('%L,x.%I',k,k); END LOOP;
 EXECUTE 'SELECT jsonb_build_object('||pairs||') FROM jsonb_to_record($1) AS x('||cols||')' INTO result USING _target; RETURN result;
END $function$

;
CREATE OR REPLACE FUNCTION public.account_security_approve_v1(_action text, _target jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE result uuid; BEGIN IF public.account_security_action_tables_v1(_action) IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='This action is unavailable pending exact-action review'; END IF; PERFORM public.account_security_require_v1(); IF (jsonb_typeof(_target)='object' AND pg_column_size(_target)<=8192) IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Invalid approval target' USING ERRCODE='22023'; END IF; IF NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role::text IN ('admin','super_admin','moderator','content_manager','editor','sales_admin')) THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF; _target:=public.account_security_target_v1(_action,_target);
 PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||(auth.jwt()->>'session_id')||':'||_action||':'||_target::text,0));
 UPDATE public.account_step_up_approvals_v1 SET expires_at=now() WHERE user_id=auth.uid() AND session_id::text=auth.jwt()->>'session_id' AND action=_action AND target=_target AND consumed_at IS NULL;
 INSERT INTO public.account_step_up_approvals_v1(user_id,session_id,action,target,expires_at) VALUES(auth.uid(),(auth.jwt()->>'session_id')::uuid,_action,_target,now()+interval '2 minutes') RETURNING id INTO result; RETURN result; END $function$

;
CREATE OR REPLACE FUNCTION public.account_security_consume_v1(_action text, _target jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE approval uuid; BEGIN IF public.account_security_action_tables_v1(_action) IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='This action is unavailable pending exact-action review'; END IF; PERFORM public.account_security_require_v1(); SELECT id INTO approval FROM public.account_step_up_approvals_v1 WHERE user_id=auth.uid() AND session_id::text=auth.jwt()->>'session_id' AND action=_action AND target=_target AND consumed_at IS NULL AND expires_at>now() ORDER BY expires_at DESC LIMIT 1 FOR UPDATE; IF approval IS NULL THEN RAISE EXCEPTION 'Single-use approval required for exact action and target' USING ERRCODE='42501'; END IF; UPDATE public.account_step_up_approvals_v1 SET consumed_at=now(),consumed_transaction=txid_current() WHERE id=approval; END $function$

;
CREATE OR REPLACE FUNCTION public.account_security_write_guard_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE claims jsonb:=auth.jwt(); actor uuid:=auth.uid(); n jsonb; o jsonb; governed boolean; owner_allowed boolean; call_stack text; BEGIN GET DIAGNOSTICS call_stack = PG_CONTEXT;
 IF actor IS NOT NULL THEN
 IF public.account_security_actor_active_v1() IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 IF TG_TABLE_NAME='user_roles' AND claims->>'role'='authenticated' THEN RAISE EXCEPTION 'Role changes require a governed server workflow' USING ERRCODE='42501'; END IF;
 IF TG_OP<>'DELETE' THEN n:=to_jsonb(NEW); END IF; IF TG_OP<>'INSERT' THEN o:=to_jsonb(OLD); END IF;
 IF TG_TABLE_NAME NOT IN ('profiles','account_preferences_v1','account_privacy_requests_v1') AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=actor AND role::text IN ('admin','super_admin','moderator','content_manager','editor','sales_admin')) THEN
 governed:=EXISTS(SELECT 1 FROM public.account_step_up_approvals_v1 a WHERE a.user_id=actor AND a.session_id::text=claims->>'session_id' AND a.consumed_transaction=txid_current() AND a.consumed_at IS NOT NULL AND TG_TABLE_NAME=ANY(public.account_security_action_tables_v1(a.action)) AND position('PL/pgSQL function '||a.action||'(' IN call_stack)>0);
 owner_allowed:=public.account_security_owner_row_v1(TG_TABLE_NAME,TG_OP,n,o) OR (TG_TABLE_NAME='event_organizers' AND EXISTS(SELECT 1 FROM public.account_owner_operations_v1 ctx WHERE ctx.user_id=actor AND ctx.transaction_id=txid_current() AND ctx.action='events_upsert_organizer' AND (ctx.target->>'_organizer_id' IS NULL OR coalesce(n,o)->>'id'=ctx.target->>'_organizer_id') AND coalesce(n,o)->>'user_id'=actor::text) AND (TG_OP='INSERT' OR (n-ARRAY['name','bio','email','phone','website','avatar_url','social_links','updated_at'])=(o-ARRAY['name','bio','email','phone','website','avatar_url','social_links','updated_at'])));
 IF TG_TABLE_NAME='reels' AND TG_OP='UPDATE' AND position('PL/pgSQL function reels_bump_counter(' IN call_stack)>0 AND (n-ARRAY['likes_count','saves_count','updated_at'])=(o-ARRAY['likes_count','saves_count','updated_at']) THEN owner_allowed:=true; END IF;
IF TG_TABLE_NAME='events' AND TG_OP='UPDATE' AND position('PL/pgSQL function events_confirm_organizer_event(' IN call_stack)>0 AND n->>'id'=o->>'id' AND (n-ARRAY['organizer_confirmed_at','updated_at'])=(o-ARRAY['organizer_confirmed_at','updated_at']) AND EXISTS(SELECT 1 FROM public.events e WHERE e.id::text=o->>'id' AND (e.submitter_id=actor OR EXISTS(SELECT 1 FROM public.event_organizers eo WHERE eo.id=e.organizer_id AND eo.user_id=actor))) THEN owner_allowed:=true; END IF;
IF TG_TABLE_NAME='jobs' AND TG_OP='UPDATE' AND position('PL/pgSQL function jobs_submit_for_review(' IN call_stack)>0 AND o->>'status' IN ('draft','rejected') AND n->>'status'='pending' AND n->>'moderation_status'='pending' AND n->>'rejection_reason' IS NULL AND (n-ARRAY['status','moderation_status','rejection_reason','updated_at'])=(o-ARRAY['status','moderation_status','rejection_reason','updated_at']) AND public.jobs_owns_employer((o->>'employer_id')::uuid,actor) IS TRUE THEN owner_allowed:=true; END IF;
IF TG_TABLE_NAME='job_moderation_logs' AND TG_OP='INSERT' AND position('PL/pgSQL function jobs_submit_for_review(' IN call_stack)>0 AND n->>'actor_id'=actor::text AND n->>'action'='submitted_for_review' AND EXISTS(SELECT 1 FROM public.jobs j WHERE j.id::text=n->>'job_id' AND j.status='pending' AND j.moderation_status='pending' AND public.jobs_owns_employer(j.employer_id,actor) IS TRUE) THEN owner_allowed:=true; END IF;
IF owner_allowed IS DISTINCT FROM TRUE AND NOT governed THEN RAISE EXCEPTION 'This write has no reviewed owner or exact-action mapping; use the governed workflow' USING ERRCODE='42501'; END IF;
 IF governed THEN PERFORM public.account_security_require_v1(); END IF;
 END IF;
 ELSIF claims->>'role' IN ('anon','authenticated') THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $function$


;
