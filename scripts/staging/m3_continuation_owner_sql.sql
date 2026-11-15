-- Staging populated PostgreSQL authorization, synthetic low-assurance claims only.
-- Never writes managed Auth; deliberate report exception rolls all fixtures back.
DO $probe$
DECLARE actor uuid; staff boolean; emp uuid; job uuid; event uuid; business uuid; denied boolean; passed int:=0;
BEGIN
 IF (SELECT count(*) FROM auth.users)<>1 OR EXISTS(SELECT 1 FROM public.user_roles) THEN RAISE EXCEPTION 'Unexpected retained baseline'; END IF;
 SELECT id INTO actor FROM auth.users;
 FOR staff IN SELECT unnest(ARRAY[false,true]) LOOP
 RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
 IF staff THEN INSERT INTO public.user_roles(user_id,role) VALUES(actor,'admin'); END IF;
 INSERT INTO public.employers(owner_id,name,slug) VALUES(actor,'M3 continuation owner','m3-continuation-'||gen_random_uuid()) RETURNING id INTO emp;
 INSERT INTO public.jobs(employer_id,title,slug,category_slug,description,type,work_mode,application_method,status,moderation_status)
 VALUES(emp,'Synthetic owner draft','m3-continuation-'||gen_random_uuid(),'engineering','Synthetic review-only description','full_time','remote','easy_apply','draft','pending') RETURNING id INTO job;
 INSERT INTO public.events(submitter_id,title,slug,starts_at,status) VALUES(actor,'Synthetic confirmation','m3-continuation-'||gen_random_uuid(),now()+interval '1 day','draft') RETURNING id INTO event;
 INSERT INTO public.businesses(name,slug,category) VALUES('Synthetic prospect','m3-continuation-'||gen_random_uuid(),'synthetic') RETURNING id INTO business;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true); SET LOCAL ROLE authenticated;
 PERFORM public.jobs_submit_for_review(job);
 IF NOT EXISTS(SELECT 1 FROM public.jobs WHERE id=job AND status='pending' AND moderation_status='pending') THEN RAISE EXCEPTION 'Owner review transition absent'; END IF; passed:=passed+1;
 PERFORM public.events_confirm_organizer_event(event);
 IF NOT EXISTS(SELECT 1 FROM public.events WHERE id=event AND organizer_confirmed_at IS NOT NULL) THEN RAISE EXCEPTION 'Owner confirmation absent'; END IF; passed:=passed+1;
 denied:=false; BEGIN UPDATE public.jobs SET status='approved' WHERE id=job; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; WHEN OTHERS THEN IF SQLERRM='Only draft or rejected jobs can be edited directly' THEN denied:=true; ELSE RAISE; END IF; END;
 RESET ROLE; IF EXISTS(SELECT 1 FROM public.jobs WHERE id=job AND status='approved') THEN RAISE EXCEPTION 'Direct publication accepted'; END IF; SET LOCAL ROLE authenticated; passed:=passed+1;
 denied:=false; BEGIN PERFORM public.admin_deals_assign_prospect(business,NULL); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; WHEN OTHERS THEN IF SQLERRM='Not authorized' AND NOT staff THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'Low assurance parent accepted'; END IF; passed:=passed+1;
 denied:=false; BEGIN PERFORM public.account_deals_ensure_prospect_v1(business,NULL,NULL,NULL,'directory'); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Standalone child accepted'; END IF; passed:=passed+1;
 RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
 UPDATE public.employers SET owner_id=NULL WHERE id=emp;
 UPDATE public.events SET submitter_id=NULL WHERE id=event;
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true); SET LOCAL ROLE authenticated;
 denied:=false; BEGIN PERFORM public.jobs_submit_for_review(job); EXCEPTION WHEN OTHERS THEN IF SQLERRM='Not authorized' THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'Revoked employer ownership accepted'; END IF; passed:=passed+1;
 denied:=false; BEGIN PERFORM public.events_confirm_organizer_event(event); EXCEPTION WHEN OTHERS THEN IF SQLERRM='You do not manage this event' THEN denied:=true; ELSE RAISE; END IF; END;
 IF NOT denied THEN RAISE EXCEPTION 'Revoked event ownership accepted'; END IF; passed:=passed+1;
 RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.deals_business_activation WHERE business_id=business) THEN RAISE EXCEPTION 'Denied parent left effects'; END IF; passed:=passed+1;
 RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE=format('M3_CONTINUATION_OWNER_ROLLBACK: %s passed, 0 failed; actual populated owner/member+staff native lifecycle and revoked ownership/direct/parent/child denials; no managed Auth writes.',passed);
END $probe$;