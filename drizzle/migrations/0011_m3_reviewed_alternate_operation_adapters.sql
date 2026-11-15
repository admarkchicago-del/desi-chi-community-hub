DO $alternates$ DECLARE f record; d text; target text; a text; extra text; BEGIN
extra:=$map$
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
$map$;
d:=pg_get_functiondef('public.account_security_action_tables_v1(text)'::regprocedure); d:=replace(d,' ELSE NULL::text[] END',extra||' ELSE NULL::text[] END'); EXECUTE d;
FOR f IN SELECT p.oid,p.proname,p.proargnames FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname=ANY(ARRAY['event_admin_review','jobs_admin_clear_featured','jobs_admin_create_draft_for_employer','jobs_admin_record_outreach','jobs_admin_resolve_report','jobs_admin_revoke_invitation','jobs_admin_set_featured','jobs_admin_set_founding_pilot','jobs_admin_upsert_prospect','marketplace_moderate_listing','marketplace_reset_report_count','marketplace_resolve_listing_reports','marketplace_set_category_duration','marketplace_set_featured','marketplace_set_seller_trust','news_ops_add_contributor_note']) LOOP
d:=pg_get_functiondef(f.oid); d:=replace(d,'BEGIN RAISE EXCEPTION USING ERRCODE=''42501'',MESSAGE=''This operation is unavailable pending exact-action, nested effect or staging activation review'';','BEGIN'); target:='jsonb_build_object('; FOREACH a IN ARRAY f.proargnames LOOP IF target<>'jsonb_build_object(' THEN target:=target||','; END IF; target:=target||quote_literal(a)||','||quote_ident(a); END LOOP; target:=target||')'; d:=regexp_replace(d,'\mBEGIN\M','BEGIN PERFORM public.account_security_consume_v1('||quote_literal(f.proname)||','||target||');','i'); EXECUTE d;
END LOOP; END $alternates$;