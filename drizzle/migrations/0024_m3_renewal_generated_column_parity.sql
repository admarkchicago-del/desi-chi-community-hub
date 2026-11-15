DO $m$ DECLARE d text; BEGIN
 SELECT pg_get_functiondef('public.account_security_write_guard_v1()'::regprocedure) INTO d;
 IF md5(d)<>'ab89cf7e19b04d02069d5fe9416bcd71' THEN RAISE EXCEPTION 'Unexpected guard definition'; END IF;
 IF (length(d)-length(replace(d,'ARRAY[''status'',''expires_at'',''expired_at'',''renewed_at'',''renewal_count'',''updated_at'']','')))/length('ARRAY[''status'',''expires_at'',''expired_at'',''renewed_at'',''renewal_count'',''updated_at'']')<>2 THEN RAISE EXCEPTION 'Unexpected renewal delta occurrences'; END IF;
 d:=replace(d,'ARRAY[''status'',''expires_at'',''expired_at'',''renewed_at'',''renewal_count'',''updated_at'']','ARRAY[''status'',''expires_at'',''expired_at'',''renewed_at'',''renewal_count'',''updated_at'',''search_vector'']');
 EXECUTE d;
END $m$;