-- Keep the stale-owner/version check under the existing locks and map it to HTTP 409 in PostgREST.
DO $migration$
DECLARE
  definition text := pg_catalog.pg_get_functiondef(
    'private.entity_transfer_core(uuid,uuid,uuid,uuid,uuid,bigint,uuid,text)'::pg_catalog.regprocedure
  );
  stale_error CONSTANT text := $error$'Stale ownership: expected owner or version no longer current' USING ERRCODE='P0409'$error$;
BEGIN
  IF pg_catalog.strpos(definition, stale_error) = 0 THEN
    RAISE EXCEPTION 'Expected stale-ownership error not found in entity_transfer_core';
  END IF;

  EXECUTE pg_catalog.replace(definition, stale_error, pg_catalog.replace(stale_error, 'P0409', 'PT409'));
END $migration$;
