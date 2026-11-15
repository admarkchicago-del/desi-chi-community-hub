-- STAGING ONLY, actual PostgreSQL roles + synthetic claims, NOT provider MFA.
-- No auth.users/session/factor writes. Final report exception rolls back all fixtures.
DO $probe$
DECLARE actor uuid; staff boolean; denied boolean; org uuid; passed integer:=0;
BEGIN
 IF (SELECT count(*) FROM auth.users)<>1 OR (SELECT count(*) FROM public.user_roles)<>0 THEN RAISE EXCEPTION 'Unexpected baseline'; END IF;
 SELECT id INTO actor FROM auth.users;
 FOR staff IN SELECT unnest(ARRAY[false,true]) LOOP
  RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
  IF staff THEN INSERT INTO public.user_roles(user_id,role) VALUES(actor,'admin'); END IF;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.candidate_profiles(user_id,headline) VALUES(actor,'Synthetic owner') ON CONFLICT(user_id) DO UPDATE SET headline='Synthetic owner';
  UPDATE public.candidate_profiles SET headline='Edited owner' WHERE user_id=actor;
  IF NOT EXISTS(SELECT 1 FROM public.candidate_profiles WHERE user_id=actor AND headline='Edited owner') THEN RAISE EXCEPTION 'Owner profile not persisted'; END IF; passed:=passed+1;
  INSERT INTO public.user_media_preferences(user_id,reels_audio_on) VALUES(actor,true) ON CONFLICT(user_id) DO UPDATE SET reels_audio_on=true;
  UPDATE public.user_media_preferences SET reels_audio_on=false WHERE user_id=actor;
  IF NOT EXISTS(SELECT 1 FROM public.user_media_preferences WHERE user_id=actor AND NOT reels_audio_on) THEN RAISE EXCEPTION 'Owner audio preference not persisted'; END IF; passed:=passed+1;
  SELECT public.events_upsert_organizer(NULL,NULL,'M3 synthetic organizer',NULL,NULL,NULL,NULL,NULL,'{}') INTO org;
  PERFORM public.events_upsert_organizer(org,NULL,'M3 synthetic organizer edited',NULL,NULL,NULL,NULL,NULL,'{}');
  IF NOT EXISTS(SELECT 1 FROM public.event_organizers WHERE id=org AND name='M3 synthetic organizer edited' AND NOT verified) THEN RAISE EXCEPTION 'Owner organizer not persisted'; END IF; passed:=passed+1;
  denied:=false; BEGIN UPDATE public.event_organizers SET verified=true WHERE id=org; EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Direct organizer self-verify allowed'; END IF; passed:=passed+1;
  denied:=false; BEGIN PERFORM public.admin_events_set_organizer_verification(org,'verified',NULL); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'No-assurance verification allowed'; END IF; passed:=passed+1;
  denied:=false; BEGIN PERFORM public.marketplace_set_category_duration('b3300000-0000-4000-8000-000000000099',30); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Alternate staff operation allowed'; END IF; passed:=passed+1;
  denied:=false; BEGIN INSERT INTO public.event_orders(buyer_name,buyer_email) VALUES('Synthetic','probe@example.invalid'); EXCEPTION WHEN SQLSTATE '42501' THEN denied:=true; END;
  IF NOT denied THEN RAISE EXCEPTION 'Dormant ticket write allowed'; END IF; passed:=passed+1;
  RESET ROLE; PERFORM set_config('request.jwt.claims','{}',true);
 END LOOP;
 IF EXISTS(SELECT 1 FROM public.account_owner_operations_v1 WHERE user_id=actor) THEN RAISE EXCEPTION 'Owner scope leaked'; END IF; passed:=passed+1;
 RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE=format('M3_OWNER_ACTION_ROLLBACK: %s passed, 0 failed; owner profile/audio/organizer member+staff; direct/alternate/no-assurance/M0 denials; owner scopes clean. SQL synthetic claims, not provider MFA.',passed);
END $probe$;