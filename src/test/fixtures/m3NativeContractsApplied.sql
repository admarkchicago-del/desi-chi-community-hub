-- Applied staging definitions after 0024; LOCAL synthetic schema only, not provider MFA.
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
CREATE OR REPLACE FUNCTION public.account_security_actor_active_v1()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT EXISTS(SELECT 1 FROM auth.users WHERE id=auth.uid() AND (banned_until IS NULL OR banned_until<=now())); $function$

;
CREATE OR REPLACE FUNCTION public.account_security_require_v1()
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ BEGIN IF public.account_security_fresh_v1() IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Recent authenticator verification required' USING ERRCODE='42501'; END IF; END $function$

;
CREATE OR REPLACE FUNCTION public.account_security_action_tables_v1(_action text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ SELECT CASE _action
 WHEN 'admin_events_import_stage' THEN ARRAY['admin_audit_log','event_organizers','events','event_imports']::text[] WHEN 'admin_claim_approve' THEN ARRAY['admin_audit_log','business_claims','business_ownership_events','businesses','user_roles']::text[] WHEN 'admin_transfer_business_ownership' THEN ARRAY['admin_audit_log','business_ownership_events','businesses','user_roles']::text[] WHEN 'marketplace_renew_listing' THEN ARRAY['classifieds_listings','admin_audit_log']::text[] WHEN 'jobs_renew' THEN ARRAY['jobs','job_moderation_logs']::text[] WHEN 'admin_deals_assign_prospect' THEN ARRAY['admin_audit_log','deals_business_activation']::text[]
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
CREATE OR REPLACE FUNCTION public.account_security_write_guard_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$ DECLARE claims jsonb:=auth.jwt(); actor uuid:=auth.uid(); n jsonb; o jsonb; governed boolean; owner_allowed boolean; call_stack text; BEGIN GET DIAGNOSTICS call_stack = PG_CONTEXT;
 IF actor IS NOT NULL THEN
 IF public.account_security_actor_active_v1() IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 IF TG_TABLE_NAME='user_roles' AND claims->>'role'='authenticated' THEN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Role changes require a governed server workflow' USING ERRCODE='42501'; END IF;
 n:=to_jsonb(NEW);
 IF n->>'role' IS DISTINCT FROM 'business_owner' OR NOT EXISTS(SELECT 1 FROM public.account_claim_role_scope_v1 ctx JOIN public.businesses b ON b.id=ctx.business_id JOIN public.account_step_up_approvals_v1 a ON a.user_id=ctx.actor_id AND a.session_id=ctx.session_id AND a.action=ctx.action AND a.consumed_transaction=ctx.transaction_id AND a.consumed_at IS NOT NULL WHERE ctx.actor_id=actor AND ctx.session_id::text=claims->>'session_id' AND ctx.transaction_id=txid_current() AND ctx.new_owner_id::text=n->>'user_id' AND b.owner_id=ctx.new_owner_id AND position('PL/pgSQL function '||ctx.action||'(' IN call_stack)>0 AND ((ctx.action='admin_claim_approve' AND a.target->>'_claim_id'=ctx.claim_id::text AND EXISTS(SELECT 1 FROM public.business_claims c WHERE c.id=ctx.claim_id AND c.business_id=ctx.business_id AND c.user_id=ctx.new_owner_id AND c.status='approved' AND c.reviewed_by=actor) AND public.has_claim_permission(actor,'approve_claims') IS TRUE) OR (ctx.action='admin_transfer_business_ownership' AND a.target->>'_business_id'=ctx.business_id::text AND a.target->>'_new_owner_id'=ctx.new_owner_id::text AND public.has_claim_permission(actor,'revoke_business_ownership') IS TRUE))) THEN RAISE EXCEPTION 'Role changes require an exact native ownership effect' USING ERRCODE='42501'; END IF; PERFORM public.account_security_require_v1(); END IF;
 IF TG_OP<>'DELETE' THEN n:=to_jsonb(NEW); END IF; IF TG_OP<>'INSERT' THEN o:=to_jsonb(OLD); END IF;
 IF TG_TABLE_NAME NOT IN ('profiles','account_preferences_v1','account_privacy_requests_v1') AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=actor AND role::text IN ('admin','super_admin','moderator','content_manager','editor','sales_admin')) THEN
 governed:=EXISTS(SELECT 1 FROM public.account_step_up_approvals_v1 a WHERE a.user_id=actor AND a.session_id::text=claims->>'session_id' AND a.consumed_transaction=txid_current() AND a.consumed_at IS NOT NULL AND TG_TABLE_NAME=ANY(public.account_security_action_tables_v1(a.action)) AND position('PL/pgSQL function '||a.action||'(' IN call_stack)>0);
 owner_allowed:=public.account_security_owner_row_v1(TG_TABLE_NAME,TG_OP,n,o) OR (TG_TABLE_NAME='event_organizers' AND EXISTS(SELECT 1 FROM public.account_owner_operations_v1 ctx WHERE ctx.user_id=actor AND ctx.transaction_id=txid_current() AND ctx.action='events_upsert_organizer' AND (ctx.target->>'_organizer_id' IS NULL OR coalesce(n,o)->>'id'=ctx.target->>'_organizer_id') AND coalesce(n,o)->>'user_id'=actor::text) AND (TG_OP='INSERT' OR (n-ARRAY['name','bio','email','phone','website','avatar_url','social_links','updated_at'])=(o-ARRAY['name','bio','email','phone','website','avatar_url','social_links','updated_at'])));
 IF TG_TABLE_NAME='reels' AND TG_OP='UPDATE' AND position('PL/pgSQL function reels_bump_counter(' IN call_stack)>0 AND (n-ARRAY['likes_count','saves_count','updated_at'])=(o-ARRAY['likes_count','saves_count','updated_at']) THEN owner_allowed:=true; END IF; 
IF TG_TABLE_NAME='events' AND TG_OP='UPDATE' AND position('PL/pgSQL function events_confirm_organizer_event(' IN call_stack)>0 AND n->>'id'=o->>'id' AND (n-ARRAY['organizer_confirmed_at','updated_at'])=(o-ARRAY['organizer_confirmed_at','updated_at']) AND EXISTS(SELECT 1 FROM public.events e WHERE e.id::text=o->>'id' AND (e.submitter_id=actor OR EXISTS(SELECT 1 FROM public.event_organizers eo WHERE eo.id=e.organizer_id AND eo.user_id=actor))) THEN owner_allowed:=true; END IF;
IF TG_TABLE_NAME='jobs' AND TG_OP='UPDATE' AND position('PL/pgSQL function jobs_submit_for_review(' IN call_stack)>0 AND o->>'status' IN ('draft','rejected') AND n->>'status'='pending' AND n->>'moderation_status'='pending' AND n->>'rejection_reason' IS NULL AND (n-ARRAY['status','moderation_status','rejection_reason','updated_at'])=(o-ARRAY['status','moderation_status','rejection_reason','updated_at']) AND public.jobs_owns_employer((o->>'employer_id')::uuid,actor) IS TRUE THEN owner_allowed:=true; END IF;
IF TG_TABLE_NAME='job_moderation_logs' AND TG_OP='INSERT' AND position('PL/pgSQL function jobs_submit_for_review(' IN call_stack)>0 AND n->>'actor_id'=actor::text AND n->>'action'='submitted_for_review' AND EXISTS(SELECT 1 FROM public.jobs j WHERE j.id::text=n->>'job_id' AND j.status='pending' AND j.moderation_status='pending' AND public.jobs_owns_employer(j.employer_id,actor) IS TRUE) THEN owner_allowed:=true; END IF;

 IF TG_TABLE_NAME='classifieds_listings' AND TG_OP='UPDATE' AND position('PL/pgSQL function marketplace_renew_listing(' IN call_stack)>0 AND o->>'seller_id'=actor::text AND n->>'seller_id'=actor::text AND o->>'status' IN ('expired','active') AND o->>'published_at' IS NOT NULL AND n->>'status'='active' AND n->>'expired_at' IS NULL AND (n->>'renewal_count')::int=(o->>'renewal_count')::int+1 AND (n-ARRAY['status','expires_at','expired_at','renewed_at','renewal_count','updated_at','search_vector'])=(o-ARRAY['status','expires_at','expired_at','renewed_at','renewal_count','updated_at','search_vector']) THEN owner_allowed:=true; END IF;
 IF TG_TABLE_NAME='admin_audit_log' AND TG_OP='INSERT' AND position('PL/pgSQL function marketplace_renew_listing(' IN call_stack)>0 AND n->>'actor_id'=actor::text AND n->>'action'='marketplace_renew' AND n->>'module'='marketplace' AND n->>'record_table'='classifieds_listings' AND EXISTS(SELECT 1 FROM public.classifieds_listings l WHERE l.id::text=n->>'record_id' AND l.seller_id=actor AND l.status='active' AND l.renewed_at=now()) THEN owner_allowed:=true; END IF;
 IF TG_TABLE_NAME='jobs' AND TG_OP='UPDATE' AND position('PL/pgSQL function jobs_renew(' IN call_stack)>0 AND public.jobs_owns_employer((o->>'employer_id')::uuid,actor) IS TRUE AND o->>'status' IN ('approved','expired') AND n->>'status'='approved' AND (n->>'renew_count')::int=coalesce((o->>'renew_count')::int,0)+1 AND (n-ARRAY['expires_at','status','renewed_at','renew_count','updated_at'])=(o-ARRAY['expires_at','status','renewed_at','renew_count','updated_at']) THEN owner_allowed:=true; END IF;
 IF TG_TABLE_NAME='job_moderation_logs' AND TG_OP='INSERT' AND position('PL/pgSQL function jobs_renew(' IN call_stack)>0 AND n->>'actor_id'=actor::text AND n->>'action'='renew' AND EXISTS(SELECT 1 FROM public.jobs j WHERE j.id::text=n->>'job_id' AND public.jobs_owns_employer(j.employer_id,actor) IS TRUE AND j.renewed_at=now()) THEN owner_allowed:=true; END IF;
 IF owner_allowed IS DISTINCT FROM TRUE AND NOT governed THEN RAISE EXCEPTION 'This write has no reviewed owner or exact-action mapping; use the governed workflow' USING ERRCODE='42501'; END IF;
 IF governed THEN PERFORM public.account_security_require_v1(); END IF;
 END IF;
 ELSIF claims->>'role' IN ('anon','authenticated') THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $function$

;
CREATE OR REPLACE FUNCTION public.has_claim_permission(_user_id uuid, _permission text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = _user_id
      AND ur.role::text = ANY (
        CASE _permission
          WHEN 'view_claims'                THEN ARRAY['admin','super_admin','moderator','sales_admin']
          WHEN 'review_claims'              THEN ARRAY['admin','super_admin','moderator','sales_admin']
          WHEN 'approve_claims'             THEN ARRAY['admin','super_admin','moderator']
          WHEN 'revoke_business_ownership'  THEN ARRAY['admin','super_admin']
          ELSE ARRAY[]::text[]
        END
      )
  )
$function$

;
CREATE OR REPLACE FUNCTION public.jobs_owns_employer(_employer_id uuid, _uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.employers e WHERE e.id = _employer_id AND e.owner_id = _uid);
$function$

;
CREATE OR REPLACE FUNCTION public.jobs_is_staff(_uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _uid AND role IN ('admin','super_admin','moderator'));
$function$

;
CREATE OR REPLACE FUNCTION public.marketplace_permission(_user_id uuid, _permission text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = _user_id
      AND ur.role::text = ANY (
        CASE _permission
          WHEN 'view'            THEN ARRAY['admin','super_admin','moderator','content_manager','editor','sales_admin']
          WHEN 'review'          THEN ARRAY['admin','super_admin','moderator','content_manager']
          WHEN 'approve'         THEN ARRAY['admin','super_admin','moderator','content_manager']
          WHEN 'reject'          THEN ARRAY['admin','super_admin','moderator','content_manager']
          WHEN 'suspend'         THEN ARRAY['admin','super_admin','moderator']
          WHEN 'manage_featured' THEN ARRAY['admin','super_admin','sales_admin']
          WHEN 'manage_settings' THEN ARRAY['admin','super_admin']
          ELSE ARRAY[]::text[]
        END
      )
  )
$function$

;
CREATE OR REPLACE FUNCTION public.is_events_staff(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.has_role(_user_id, 'admin'::app_role)
      OR public.has_role(_user_id, 'super_admin'::app_role)
      OR public.has_role(_user_id, 'moderator'::app_role)
      OR public.has_role(_user_id, 'content_manager'::app_role)
      OR public.has_role(_user_id, 'editor'::app_role)
$function$

;
CREATE OR REPLACE FUNCTION public.admin_claim_approve(_claim_id uuid, _notes text DEFAULT NULL::text, _allow_transfer boolean DEFAULT false)
 RETURNS business_claims
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  c public.business_claims%ROWTYPE;
  b public.businesses%ROWTYPE;
  prev_owner uuid; prior_business text:=current_setting('app.bypass_business_guard',true); prior_claim text:=current_setting('app.claim_rpc',true);
BEGIN
 PERFORM public.account_security_consume_v1('admin_claim_approve',jsonb_build_object('_claim_id',_claim_id,'_notes',_notes,'_allow_transfer',_allow_transfer));
  IF public.has_claim_permission(uid, 'approve_claims') IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'not authorized'; END IF;

  SELECT business_id INTO prev_owner FROM public.business_claims WHERE id=_claim_id; PERFORM 1 FROM public.businesses WHERE id=prev_owner FOR UPDATE; PERFORM 1 FROM public.business_claims WHERE business_id=prev_owner ORDER BY id FOR UPDATE; SELECT * INTO c FROM public.business_claims WHERE id=_claim_id FOR UPDATE; IF c.business_id IS DISTINCT FROM prev_owner THEN RAISE EXCEPTION 'Claim graph changed' USING ERRCODE='42501'; END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'claim not found'; END IF;
  IF c.status NOT IN ('pending','under_review','verification_required') THEN
    RAISE EXCEPTION 'claim is no longer open (status: %)', c.status;
  END IF;

  SELECT * INTO b FROM public.businesses WHERE id = c.business_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'business no longer exists'; END IF;

  prev_owner := b.owner_id;

  IF prev_owner IS NOT NULL AND prev_owner <> c.user_id THEN
    IF _allow_transfer IS DISTINCT FROM TRUE THEN
      RAISE EXCEPTION 'business already has an owner; approve as an explicit ownership transfer';
    END IF;
    IF public.has_claim_permission(uid, 'revoke_business_ownership') IS DISTINCT FROM TRUE THEN
      RAISE EXCEPTION 'ownership transfer requires a senior administrator';
    END IF;
  END IF;

  PERFORM set_config('app.bypass_business_guard', 'on', true);
  UPDATE public.businesses SET owner_id = c.user_id WHERE id = c.business_id;
  PERFORM set_config('app.bypass_business_guard', 'off', true);

  PERFORM set_config('app.claim_rpc', 'on', true);
  UPDATE public.business_claims
     SET status = 'approved', reviewed_by = uid, reviewed_at = now(),
         staff_findings = coalesce(_notes, staff_findings), decision_reason = coalesce(_notes, decision_reason)
   WHERE id = _claim_id RETURNING * INTO c;

  -- Close competing open claims on the same business
  UPDATE public.business_claims
     SET status = 'rejected', reviewed_by = uid, reviewed_at = now(),
         decision_reason = 'Another claim for this business was approved'
   WHERE business_id = c.business_id AND id <> _claim_id
     AND status IN ('pending','under_review','verification_required');
  PERFORM set_config('app.claim_rpc', 'off', true);

  INSERT INTO public.account_claim_role_scope_v1 VALUES(uid,(auth.jwt()->>'session_id')::uuid,txid_current(),'admin_claim_approve',c.business_id,c.id,c.user_id); INSERT INTO public.user_roles (user_id, role)
  VALUES (c.user_id, 'business_owner'::app_role) ON CONFLICT DO NOTHING;

  INSERT INTO public.business_ownership_events
    (business_id, claim_id, action, previous_owner_id, new_owner_id, reason, actor_id)
  VALUES (c.business_id, c.id,
          CASE WHEN prev_owner IS NOT NULL AND prev_owner <> c.user_id THEN 'transferred' ELSE 'granted' END,
          prev_owner, c.user_id, coalesce(_notes, 'Claim approved'), uid);

  INSERT INTO public.admin_audit_log (actor_id, action, module, record_table, record_id, diff)
  VALUES (uid, 'claim_approved', 'directory', 'businesses', c.business_id,
          jsonb_build_object('claim_id', c.id, 'previous_owner', prev_owner, 'new_owner', c.user_id));

  DELETE FROM public.account_claim_role_scope_v1 WHERE actor_id=uid AND session_id::text=auth.jwt()->>'session_id' AND transaction_id=txid_current(); PERFORM set_config('app.bypass_business_guard',coalesce(prior_business,''),true); PERFORM set_config('app.claim_rpc',coalesce(prior_claim,''),true); RETURN c;
END $function$

;
CREATE OR REPLACE FUNCTION public.admin_transfer_business_ownership(_business_id uuid, _new_owner_id uuid, _reason text, _claim_id uuid DEFAULT NULL::uuid)
 RETURNS businesses
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid(); b public.businesses%ROWTYPE; prev uuid; prior_business text:=current_setting('app.bypass_business_guard',true);
BEGIN
 PERFORM public.account_security_consume_v1('admin_transfer_business_ownership',jsonb_build_object('_business_id',_business_id,'_new_owner_id',_new_owner_id,'_reason',_reason,'_claim_id',_claim_id));
  IF public.has_claim_permission(uid, 'revoke_business_ownership') IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'not authorized'; END IF;
  IF length(coalesce(trim(_reason),'')) < 5 THEN RAISE EXCEPTION 'a reason is required'; END IF;
  IF _new_owner_id IS NULL THEN RAISE EXCEPTION 'new owner required'; END IF;

  SELECT * INTO b FROM public.businesses WHERE id = _business_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'business not found'; END IF;
  PERFORM 1 FROM public.business_claims WHERE business_id=_business_id ORDER BY id FOR UPDATE; IF _claim_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.business_claims WHERE id=_claim_id AND business_id=_business_id AND user_id=_new_owner_id) THEN RAISE EXCEPTION 'Claim graph mismatch' USING ERRCODE='42501'; END IF; prev := b.owner_id;
  IF prev = _new_owner_id THEN RAISE EXCEPTION 'user already owns this business'; END IF;

  PERFORM set_config('app.bypass_business_guard', 'on', true);
  UPDATE public.businesses SET owner_id = _new_owner_id WHERE id = _business_id RETURNING * INTO b;
  PERFORM set_config('app.bypass_business_guard', 'off', true);

  INSERT INTO public.account_claim_role_scope_v1 VALUES(uid,(auth.jwt()->>'session_id')::uuid,txid_current(),'admin_transfer_business_ownership',_business_id,_claim_id,_new_owner_id); INSERT INTO public.user_roles (user_id, role)
  VALUES (_new_owner_id, 'business_owner'::app_role) ON CONFLICT DO NOTHING;

  INSERT INTO public.business_ownership_events
    (business_id, claim_id, action, previous_owner_id, new_owner_id, reason, actor_id)
  VALUES (_business_id, _claim_id, 'transferred', prev, _new_owner_id, _reason, uid);

  INSERT INTO public.admin_audit_log (actor_id, action, module, record_table, record_id, diff)
  VALUES (uid, 'ownership_transferred', 'directory', 'businesses', _business_id,
          jsonb_build_object('previous_owner', prev, 'new_owner', _new_owner_id, 'reason', _reason));
  DELETE FROM public.account_claim_role_scope_v1 WHERE actor_id=uid AND session_id::text=auth.jwt()->>'session_id' AND transaction_id=txid_current(); PERFORM set_config('app.bypass_business_guard',coalesce(prior_business,''),true); RETURN b;
END $function$

;
CREATE OR REPLACE FUNCTION public.account_events_import_row_v1(_payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  org_id uuid := nullif(_payload->>'organizer_id', '')::uuid;
  base_slug text; final_slug text; n int := 0; new_id uuid;
  starts timestamptz := (_payload->>'starts_at')::timestamptz;
  dup uuid; prior_workflow text := current_setting('app.events_workflow',true);
BEGIN
 DECLARE stack text; BEGIN GET DIAGNOSTICS stack = PG_CONTEXT;
 PERFORM public.account_security_require_v1();
 IF position('PL/pgSQL function admin_events_import_stage(' IN stack)=0 OR NOT EXISTS(SELECT 1 FROM public.account_event_import_scope_v1 s JOIN public.account_step_up_approvals_v1 a ON a.id=s.approval_id WHERE s.actor_id=auth.uid() AND s.session_id::text=auth.jwt()->>'session_id' AND s.transaction_id=txid_current() AND s.payload=_payload AND a.user_id=s.actor_id AND a.session_id=s.session_id AND a.action='admin_events_import_stage' AND a.consumed_transaction=txid_current() AND a.consumed_at IS NOT NULL AND s.payload=(a.target->'_rows'->s.row_index)||jsonb_build_object('source','approved_import')) THEN RAISE EXCEPTION 'Exact executing batch row required' USING ERRCODE='42501'; END IF; END;
  IF public.is_events_staff(auth.uid()) IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF coalesce(trim(_payload->>'title'), '') = '' THEN RAISE EXCEPTION 'Title is required'; END IF;
  IF starts IS NULL THEN RAISE EXCEPTION 'Start date and time are required'; END IF;

  IF org_id IS NULL AND coalesce(trim(_payload->>'organizer_name'), '') <> '' THEN
    base_slug := coalesce(nullif(public.events_slugify(_payload->>'organizer_name'), ''), 'organizer');
    final_slug := base_slug;
    WHILE EXISTS (SELECT 1 FROM public.event_organizers WHERE slug = final_slug) LOOP
      n := n + 1; final_slug := base_slug || '-' || n;
    END LOOP;
    INSERT INTO public.event_organizers (user_id, name, slug, email, is_active, invited_by)
    VALUES (NULL, trim(_payload->>'organizer_name'), final_slug, nullif(_payload->>'organizer_email',''), true, auth.uid())
    RETURNING id INTO org_id;
  END IF;

  SELECT d.id INTO dup FROM public.events_duplicate_candidates(
    _payload->>'title', starts, nullif(_payload->>'city','')) d LIMIT 1;

  PERFORM set_config('app.events_workflow', 'on', true);

  INSERT INTO public.events (
    title, description, description_long, starts_at, ends_at, timezone,
    location, address, city, state, zip, category, cover_image, external_url,
    is_free, is_virtual, price_from_cents, organizer_id, business_id,
    status, moderation_status, source, created_by_staff, submitter_id,
    organizer_confirmed_at, duplicate_of, duplicate_checked_at, is_test, slug)
  VALUES (
    trim(_payload->>'title'), nullif(_payload->>'description',''), nullif(_payload->>'description_long',''),
    starts, nullif(_payload->>'ends_at','')::timestamptz, coalesce(nullif(_payload->>'timezone',''), 'America/Chicago'),
    nullif(_payload->>'location',''), nullif(_payload->>'address',''), nullif(_payload->>'city',''),
    nullif(_payload->>'state',''), nullif(_payload->>'zip',''),
    coalesce(nullif(_payload->>'category','')::event_category, 'community'::event_category),
    nullif(_payload->>'cover_image',''), nullif(_payload->>'external_url',''),
    coalesce((_payload->>'is_free')::boolean, true), coalesce((_payload->>'is_virtual')::boolean, false),
    nullif(_payload->>'price_from_cents','')::int, org_id, nullif(_payload->>'business_id','')::uuid,
    'draft'::content_status, 'draft',
    coalesce(nullif(_payload->>'source','')::event_source, 'staff_assisted'::event_source),
    auth.uid(), auth.uid(), NULL, dup, now(), coalesce((_payload->>'is_test')::boolean, false), '')
  RETURNING id INTO new_id;

  INSERT INTO public.admin_audit_log (actor_id, action, module, record_table, record_id, diff)
  VALUES (auth.uid(), 'events.staff_created', 'events', 'event', new_id,
          jsonb_build_object('title', _payload->>'title', 'duplicate_of', dup));

  PERFORM set_config('app.events_workflow', coalesce(prior_workflow,''), true); RETURN new_id;
END;
$function$

;
CREATE OR REPLACE FUNCTION public.admin_events_import_stage(_rows jsonb, _source text DEFAULT 'manual'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE new_id uuid; results jsonb:='[]'; created int:=0; skipped int:=0; flagged int:=0; dup uuid; job_id uuid; aid uuid; row_json jsonb; idx int:=0; source_kind public.event_import_source;
BEGIN
 PERFORM public.account_security_consume_v1('admin_events_import_stage',jsonb_build_object('_rows',_rows,'_source',_source));
 IF public.is_events_staff(auth.uid()) IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(_rows)>200 THEN RAISE EXCEPTION 'Invalid batch' USING ERRCODE='22023'; END IF;
 IF (_source = ANY(enum_range(NULL::public.event_import_source)::text[])) IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Invalid import source' USING ERRCODE='22023'; END IF; source_kind:=_source::public.event_import_source;
 SELECT id INTO aid FROM public.account_step_up_approvals_v1 WHERE user_id=auth.uid() AND session_id::text=auth.jwt()->>'session_id' AND action='admin_events_import_stage' AND target=jsonb_build_object('_rows',_rows,'_source',_source) AND consumed_transaction=txid_current() ORDER BY consumed_at DESC LIMIT 1;
 IF aid IS NULL THEN RAISE EXCEPTION 'Exact approved batch required' USING ERRCODE='42501'; END IF;
 FOR row_json IN SELECT jsonb_array_elements(_rows) LOOP
  BEGIN
   IF jsonb_typeof(row_json) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid row' USING ERRCODE='22023'; END IF;
   INSERT INTO public.account_event_import_scope_v1 VALUES(aid,auth.uid(),(auth.jwt()->>'session_id')::uuid,txid_current(),idx,row_json||jsonb_build_object('source','approved_import'));
   new_id:=public.account_events_import_row_v1(row_json||jsonb_build_object('source','approved_import'));
   DELETE FROM public.account_event_import_scope_v1 WHERE approval_id=aid;
   SELECT duplicate_of INTO dup FROM public.events WHERE id=new_id;
   created:=created+1; IF dup IS NOT NULL THEN flagged:=flagged+1; END IF;
   results:=results||jsonb_build_object('index',idx,'id',new_id,'ok',true,'duplicate',dup IS NOT NULL);
  EXCEPTION WHEN OTHERS THEN
   skipped:=skipped+1; results:=results||jsonb_build_object('index',idx,'ok',false,'error','This event could not be imported. Review its details and permissions.');
  END;
  idx:=idx+1;
 END LOOP;
 INSERT INTO public.event_imports(user_id,source,payload,status,imported_count) VALUES(auth.uid(),source_kind,jsonb_build_object('results',results),'completed',created) RETURNING id INTO job_id;
 RETURN jsonb_build_object('job_id',job_id,'created',created,'skipped',skipped,'duplicates_flagged',flagged,'results',results);
END $function$

;
CREATE OR REPLACE FUNCTION public.marketplace_renew_listing(_listing_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  l public.classifieds_listings;
  v_days int;
  v_new timestamptz;
  v_status classified_status; prior_context text:=current_setting('app.bypass_marketplace_guard',true);
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT * INTO l FROM public.classifieds_listings WHERE id = _listing_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_found', 'error', 'Listing not found.');
  END IF;

  IF l.seller_id IS DISTINCT FROM uid AND public.marketplace_permission(uid, 'review') IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Not authorized.' USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF l.seller_id IS DISTINCT FROM uid THEN PERFORM public.account_security_consume_v1('marketplace_renew_listing',jsonb_build_object('_listing_id',_listing_id)); END IF; IF l.status NOT IN ('expired','active') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'lifecycle',
      'error', 'Only expired listings, or active listings close to expiry, can be renewed.');
  END IF;

  -- Early-renewal window: an active listing may only be renewed inside 7 days of expiry.
  IF l.status = 'active'
     AND (l.expires_at IS NULL OR l.expires_at > now() + interval '7 days') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'too_early',
      'error', 'You can renew this listing within 7 days of its expiry date.');
  END IF;

  -- A listing that never passed moderation cannot be renewed into public view.
  IF l.published_at IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'never_published',
      'error', 'This listing has not been approved yet. Submit it for review instead.');
  END IF;

  v_days := public.marketplace_listing_duration_days(_listing_id);
  v_new := greatest(COALESCE(l.expires_at, now()), now()) + make_interval(days => v_days);
  v_status := 'active'::classified_status;

  PERFORM set_config('app.bypass_marketplace_guard', 'on', true);
  UPDATE public.classifieds_listings
     SET status = v_status,
         expires_at = v_new,
         expired_at = NULL,
         renewed_at = now(),
         renewal_count = renewal_count + 1,
         updated_at = now()
   WHERE id = _listing_id;
  PERFORM set_config('app.bypass_marketplace_guard', 'off', true);

  INSERT INTO public.admin_audit_log (actor_id, action, module, record_table, record_id, diff)
  VALUES (uid, 'marketplace_renew', 'marketplace', 'classifieds_listings', _listing_id::text,
          jsonb_build_object('from', l.status, 'to', v_status, 'expires_at', v_new,
                             'renewal_count', l.renewal_count + 1));

  PERFORM set_config('app.bypass_marketplace_guard',coalesce(prior_context,''),true); RETURN jsonb_build_object('ok', true, 'id', _listing_id, 'status', v_status, 'expires_at', v_new);
END
$function$

;
CREATE OR REPLACE FUNCTION public.jobs_renew(_job_id uuid, _days integer DEFAULT NULL::integer)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE uid uuid := auth.uid(); j record; d integer; new_exp timestamptz; prior_context text:=current_setting('app.jobs_privileged',true);
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO j FROM public.jobs WHERE id = _job_id FOR UPDATE;
  IF j IS NULL THEN RAISE EXCEPTION 'Job not found'; END IF;
  IF (public.jobs_owns_employer(j.employer_id, uid) OR public.jobs_is_staff(uid)) IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Not authorized for this job'; END IF;
  IF public.jobs_owns_employer(j.employer_id,uid) IS DISTINCT FROM TRUE THEN PERFORM public.account_security_consume_v1('jobs_renew',jsonb_build_object('_job_id',_job_id,'_days',_days)); END IF; IF j.status NOT IN ('approved','expired') THEN
    RAISE EXCEPTION 'Only published or expired jobs can be renewed'; END IF;
  SELECT coalesce(_days, default_job_duration_days) INTO d FROM public.jobs_launch_settings WHERE id;
  d := greatest(1, least(coalesce(d,30), 90));
  new_exp := greatest(now(), coalesce(j.expires_at, now())) + make_interval(days => d);
  PERFORM set_config('app.jobs_privileged','on',true);
  UPDATE public.jobs
     SET expires_at = new_exp, status = 'approved', renewed_at = now(),
         renew_count = coalesce(renew_count,0) + 1, updated_at = now()
   WHERE id = _job_id;
  INSERT INTO public.job_moderation_logs (job_id, actor_id, action, notes)
  VALUES (_job_id, uid, 'renew', 'Renewed for ' || d || ' days');
  PERFORM set_config('app.jobs_privileged',coalesce(prior_context,''),true); RETURN new_exp;
END; $function$

;
