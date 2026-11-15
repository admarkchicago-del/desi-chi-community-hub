DO $m$ DECLARE d text; BEGIN
 SELECT pg_get_functiondef('public.admin_claim_approve(uuid,text,boolean)'::regprocedure) INTO d;
 IF md5(d)<>'e1ba8f7b5fe6b3d72b730230e1d225d5' THEN RAISE EXCEPTION 'Unexpected claim definition'; END IF;
 d:=replace(d,'  IF NOT public.has_claim_permission(uid, ''approve_claims'') THEN','  IF public.has_claim_permission(uid, ''approve_claims'') IS DISTINCT FROM TRUE THEN');
 d:=replace(d,'    IF NOT _allow_transfer THEN','    IF _allow_transfer IS DISTINCT FROM TRUE THEN');
 d:=replace(d,'    IF NOT public.has_claim_permission(uid, ''revoke_business_ownership'') THEN','    IF public.has_claim_permission(uid, ''revoke_business_ownership'') IS DISTINCT FROM TRUE THEN');
 IF position('IF NOT public.has_claim_permission' IN d)>0 OR position('IF NOT _allow_transfer' IN d)>0 OR position('IF _allow_transfer IS DISTINCT FROM TRUE' IN d)=0 THEN RAISE EXCEPTION 'Claim predicates not fully replaced'; END IF;
 EXECUTE d;

 SELECT pg_get_functiondef('public.admin_transfer_business_ownership(uuid,uuid,text,uuid)'::regprocedure) INTO d;
 IF md5(d)<>'78d27504957a1eba2d7628ae7350bb26' THEN RAISE EXCEPTION 'Unexpected transfer definition'; END IF;
 d:=replace(d,'  IF NOT public.has_claim_permission(uid, ''revoke_business_ownership'') THEN','  IF public.has_claim_permission(uid, ''revoke_business_ownership'') IS DISTINCT FROM TRUE THEN');
 IF position('IF NOT public.has_claim_permission' IN d)>0 THEN RAISE EXCEPTION 'Transfer predicate not replaced'; END IF;
 EXECUTE d;

 SELECT pg_get_functiondef('public.admin_events_import_stage(jsonb,text)'::regprocedure) INTO d;
 IF md5(d)<>'324aabfbed29d2951cf7967317cff17b' THEN RAISE EXCEPTION 'Unexpected import definition'; END IF;
 d:=replace(d,' ORDER BY consumed_at DESC LIMIT 1;',' ORDER BY consumed_at DESC LIMIT 1;
 IF aid IS NULL THEN RAISE EXCEPTION ''Exact approved batch required'' USING ERRCODE=''42501''; END IF;');
 IF position('IF aid IS NULL' IN d)=0 THEN RAISE EXCEPTION 'Import approval check not inserted'; END IF;
 EXECUTE d;

 SELECT pg_get_functiondef('public.account_events_import_row_v1(jsonb)'::regprocedure) INTO d;
 IF md5(d)<>'b09727c2f055f57bb5e50f58be12ed3d' THEN RAISE EXCEPTION 'Unexpected import row definition'; END IF;
 d:=replace(d,'  IF NOT public.is_events_staff(auth.uid()) THEN','  IF public.is_events_staff(auth.uid()) IS DISTINCT FROM TRUE THEN');
 IF position('IF NOT public.is_events_staff' IN d)>0 THEN RAISE EXCEPTION 'Import row predicate not replaced'; END IF;
 EXECUTE d;

 SELECT pg_get_functiondef('public.marketplace_renew_listing(uuid)'::regprocedure) INTO d;
 IF md5(d)<>'907a6792f30dea13ab090caf39991a9f' THEN RAISE EXCEPTION 'Unexpected marketplace renewal'; END IF;
 d:=replace(d,'  IF l.seller_id <> uid AND NOT public.marketplace_permission(uid, ''review'') THEN','  IF l.seller_id IS DISTINCT FROM uid AND public.marketplace_permission(uid, ''review'') IS DISTINCT FROM TRUE THEN');
 IF position('AND NOT public.marketplace_permission' IN d)>0 THEN RAISE EXCEPTION 'Marketplace predicate not replaced'; END IF;
 EXECUTE d;

 SELECT pg_get_functiondef('public.jobs_renew(uuid,integer)'::regprocedure) INTO d;
 IF md5(d)<>'dbc2941dd0462f92fc7c3e6c6f27a426' THEN RAISE EXCEPTION 'Unexpected jobs renewal'; END IF;
 d:=replace(d,'  IF NOT (public.jobs_owns_employer(j.employer_id, uid) OR public.jobs_is_staff(uid)) THEN','  IF (public.jobs_owns_employer(j.employer_id, uid) OR public.jobs_is_staff(uid)) IS DISTINCT FROM TRUE THEN');
 IF position('IF NOT (public.jobs_owns_employer' IN d)>0 THEN RAISE EXCEPTION 'Jobs predicate not replaced'; END IF;
 EXECUTE d;
END $m$;