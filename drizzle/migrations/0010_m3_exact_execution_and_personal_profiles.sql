CREATE OR REPLACE FUNCTION public.account_security_owner_row_v1(_table text,_op text,_new jsonb,_old jsonb) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE actor text:=auth.uid()::text; row_new jsonb:=_new; row_old jsonb:=_old; allowed text[]; owner_key text:='user_id'; BEGIN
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
 END $$;
DO $exact$ DECLARE d text; BEGIN
 d:=pg_get_functiondef('public.account_security_write_guard_v1()'::regprocedure);
 d:=replace(d,'owner_allowed boolean;','owner_allowed boolean; call_stack text;');
 d:=replace(d,'BEGIN'||chr(10)||' IF actor','BEGIN GET DIAGNOSTICS call_stack = PG_CONTEXT;'||chr(10)||' IF actor');
 d:=replace(d,'AND TG_TABLE_NAME=ANY(public.account_security_action_tables_v1(a.action))','AND TG_TABLE_NAME=ANY(public.account_security_action_tables_v1(a.action)) AND position(''PL/pgSQL function ''||a.action||''('' IN call_stack)>0');
 d:=replace(d,'owner_allowed:=public.account_security_owner_row_v1','owner_allowed:=public.account_security_owner_row_v1');
 d:=replace(d,'IF owner_allowed IS DISTINCT FROM TRUE AND NOT governed THEN','IF TG_TABLE_NAME=''reels'' AND TG_OP=''UPDATE'' AND position(''PL/pgSQL function reels_bump_counter('' IN call_stack)>0 AND (n-ARRAY[''likes_count'',''saves_count'',''updated_at''])=(o-ARRAY[''likes_count'',''saves_count'',''updated_at'']) THEN owner_allowed:=true; END IF; IF owner_allowed IS DISTINCT FROM TRUE AND NOT governed THEN');
 EXECUTE d;
END $exact$;
CREATE OR REPLACE FUNCTION public.deals_audit(_action text,_deal_id uuid,_business_id uuid,_actor uuid,_old text,_new text,_reason text DEFAULT NULL::text,_meta jsonb DEFAULT '{}'::jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE call_stack text; BEGIN GET DIAGNOSTICS call_stack=PG_CONTEXT;
 IF NOT EXISTS(SELECT 1 FROM public.account_step_up_approvals_v1 a WHERE a.user_id=auth.uid() AND a.session_id::text=auth.jwt()->>'session_id' AND a.consumed_transaction=txid_current() AND a.consumed_at IS NOT NULL AND a.action IN ('admin_deals_approve','admin_deals_archive','admin_deals_expire','admin_deals_reject','admin_deals_set_featured') AND position('PL/pgSQL function '||a.action||'(' IN call_stack)>0) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Audit writes require the exact governed canonical action'; END IF;
 INSERT INTO public.admin_audit_log(actor_id,action,module,record_table,record_id,diff) VALUES(_actor,_action,'deals','deals',_deal_id::text,jsonb_build_object('business_id',_business_id,'actor_role',CASE WHEN public.deals_is_staff(_actor) THEN 'staff' ELSE 'owner' END,'from_status',_old,'to_status',_new,'reason',_reason)||coalesce(_meta,'{}'::jsonb)); END $$;
REVOKE ALL ON FUNCTION public.deals_audit(text,uuid,uuid,uuid,text,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.deals_audit(text,uuid,uuid,uuid,text,text,text,jsonb) TO service_role;