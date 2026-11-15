CREATE TABLE public.account_owner_operations_v1(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,transaction_id bigint NOT NULL,action text NOT NULL,target jsonb NOT NULL);
GRANT ALL ON public.account_owner_operations_v1 TO service_role;
ALTER TABLE public.account_owner_operations_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_owner_operations_v1 FROM anon,authenticated;
CREATE OR REPLACE FUNCTION public.account_security_action_tables_v1(_action text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path=public,pg_temp AS $$ SELECT CASE _action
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
 ELSE NULL::text[] END $$;
REVOKE ALL ON FUNCTION public.account_security_action_tables_v1(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.account_security_action_tables_v1(text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.account_security_owner_row_v1(_table text,_op text,_new jsonb,_old jsonb) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$ SELECT COALESCE(auth.uid() IS NOT NULL AND _table IN ('content_saves_v1','deal_saves','saved_jobs','saved_listings','user_media_preferences') AND CASE WHEN _op='INSERT' THEN _new->>'user_id'=auth.uid()::text WHEN _op='DELETE' THEN _old->>'user_id'=auth.uid()::text ELSE _old->>'user_id'=auth.uid()::text AND _new->>'user_id'=auth.uid()::text AND (_new-'updated_at'-'created_at')=(_old-'updated_at'-'created_at') END,false); $$;
REVOKE ALL ON FUNCTION public.account_security_owner_row_v1(text,text,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.account_security_owner_row_v1(text,text,jsonb,jsonb) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.account_security_write_guard_v1() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE claims jsonb:=auth.jwt(); actor uuid:=auth.uid(); n jsonb; o jsonb; governed boolean; owner_allowed boolean; BEGIN
 IF actor IS NOT NULL THEN
 IF public.account_security_actor_active_v1() IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 IF TG_TABLE_NAME='user_roles' AND claims->>'role'='authenticated' THEN RAISE EXCEPTION 'Role changes require a governed server workflow' USING ERRCODE='42501'; END IF;
 IF TG_OP<>'DELETE' THEN n:=to_jsonb(NEW); END IF; IF TG_OP<>'INSERT' THEN o:=to_jsonb(OLD); END IF;
 IF TG_TABLE_NAME NOT IN ('profiles','account_preferences_v1','account_privacy_requests_v1') AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=actor AND role::text IN ('admin','super_admin','moderator','content_manager','editor','sales_admin')) THEN
 governed:=EXISTS(SELECT 1 FROM public.account_step_up_approvals_v1 a WHERE a.user_id=actor AND a.session_id::text=claims->>'session_id' AND a.consumed_transaction=txid_current() AND a.consumed_at IS NOT NULL AND TG_TABLE_NAME=ANY(public.account_security_action_tables_v1(a.action)));
 owner_allowed:=public.account_security_owner_row_v1(TG_TABLE_NAME,TG_OP,n,o) OR (TG_TABLE_NAME='event_organizers' AND EXISTS(SELECT 1 FROM public.account_owner_operations_v1 ctx WHERE ctx.user_id=actor AND ctx.transaction_id=txid_current() AND ctx.action='events_upsert_organizer' AND (ctx.target->>'_organizer_id' IS NULL OR coalesce(n,o)->>'id'=ctx.target->>'_organizer_id') AND coalesce(n,o)->>'user_id'=actor::text) AND (TG_OP='INSERT' OR (n-ARRAY['name','bio','email','phone','website','avatar_url','social_links','updated_at'])=(o-ARRAY['name','bio','email','phone','website','avatar_url','social_links','updated_at'])));
 IF owner_allowed IS DISTINCT FROM TRUE AND NOT governed THEN RAISE EXCEPTION 'This write has no reviewed owner or exact-action mapping; use the governed workflow' USING ERRCODE='42501'; END IF;
 IF governed THEN PERFORM public.account_security_require_v1(); END IF;
 END IF;
 ELSIF claims->>'role' IN ('anon','authenticated') THEN RAISE EXCEPTION 'Active account required' USING ERRCODE='42501'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
DO $adapt$ DECLARE f record; d text; BEGIN
 FOR f IN SELECT p.oid,p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname = ANY(ARRAY['admin_billing_simulate_payment_failure','admin_claim_approve','admin_deals_assign_prospect','admin_deals_invite_business','admin_deals_log_outreach','admin_deals_set_launch_settings','admin_events_import_stage','admin_events_invite_organizer','admin_events_retry_notification','admin_grant_complimentary_access','admin_grant_service_recovery','admin_marketplace_grant_promotion','admin_marketplace_set_launch_state','admin_marketplace_set_launch_switch','admin_reels_create_invitation','admin_reels_grant_promotion','admin_reels_set_pilot_settings','admin_set_launch_switch','admin_transfer_business_ownership','admin_video_apply_provider_metadata','admin_video_mark_provider_sync_failed','deals_audit','event_admin_review','jobs_admin_clear_featured','jobs_admin_create_draft_for_employer','jobs_admin_invite_employer','jobs_admin_record_outreach','jobs_admin_resolve_report','jobs_admin_review','jobs_admin_revoke_invitation','jobs_admin_set_featured','jobs_admin_set_founding_pilot','jobs_admin_set_pilot_state','jobs_admin_upsert_prospect','marketplace_moderate_listing','marketplace_reset_report_count','marketplace_resolve_listing_reports','marketplace_resolve_report','marketplace_set_category_duration','marketplace_set_featured','marketplace_set_seller_trust','news_admin_subscriber_action','news_campaign_prepare','news_campaign_send','news_campaign_set_articles','news_campaign_set_status','news_campaign_upsert','news_hard_delete','news_ops_add_contributor_note','news_ops_convert_assignment','news_ops_log_outreach','news_ops_set_primary_editor','reserve_featured_campaign']) LOOP
 d:=pg_get_functiondef(f.oid); d:=regexp_replace(d,'\mBEGIN\M','BEGIN RAISE EXCEPTION USING ERRCODE=''42501'',MESSAGE=''This operation is unavailable pending exact-action, nested effect or staging activation review'';','i'); EXECUTE d;
 END LOOP;
 d:=pg_get_functiondef('public.events_upsert_organizer(uuid,uuid,text,text,text,text,text,text,jsonb)'::regprocedure);
 d:=replace(d,'uid uuid := auth.uid();','uid uuid := auth.uid(); owner_scope uuid;');
 d:=replace(d,'BEGIN'||chr(10)||'  IF uid IS NULL','BEGIN IF public.account_security_actor_active_v1() IS DISTINCT FROM TRUE THEN RAISE EXCEPTION USING ERRCODE=''42501'',MESSAGE=''Active account required''; END IF; INSERT INTO public.account_owner_operations_v1(user_id,transaction_id,action,target) VALUES(uid,txid_current(),''events_upsert_organizer'',jsonb_build_object(''_organizer_id'',_organizer_id)) RETURNING id INTO owner_scope;'||chr(10)||' IF uid IS NULL');
 d:=replace(d,'RETURN oid;','DELETE FROM public.account_owner_operations_v1 WHERE id=owner_scope; RETURN oid;'); EXECUTE d;
 FOR f IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('account_security_approve_v1','account_security_consume_v1') LOOP d:=pg_get_functiondef(f.oid); d:=replace(d,'BEGIN PERFORM public.account_security_require_v1();','BEGIN IF public.account_security_action_tables_v1(_action) IS NULL THEN RAISE EXCEPTION USING ERRCODE=''42501'',MESSAGE=''This action is unavailable pending exact-action review''; END IF; PERFORM public.account_security_require_v1();'); EXECUTE d; END LOOP;
END $adapt$;