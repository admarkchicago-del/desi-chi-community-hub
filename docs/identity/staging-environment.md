# Identity security staging environment (STAGING-ONLY)

Project cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0 (unpublished). Backend ref aixgvkpakcwjudcrofxb, API host c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud. Forbidden source ref bcimdzwqgpkrfexutmoo. Verified 2026-11-14 UTC.

## Target evidence
- .env and supabase/config.toml name aixgvkpakcwjudcrofxb; this copy's publishable key is accepted by the host above (Auth settings 200, REST 42501 denials from this schema). Agent SQL tools are bound to the same ref.
- auth.users 0, storage.objects 0, events 0: schema-only remix. Drizzle journal was empty; new migrations start at 0000.
- Secrets present (names only): LOVABLE_API_KEY, LOVABLE_CRON_SECRET, QA_M6_TOKEN, QA_NEWS_CANARY_TOKEN, QA_RESET_TOKEN, YOUTUBE_API_KEY, YOUTUBE_CHANNEL_ID. No payment/email provider secrets. Values were not read or updated (secure form unavailable in this run).
- Origin allowlist for tests: only the host above. `scripts/staging/preflight.sh` fails closed on any other ref/host.

## External effects found and neutralized
- `email_queue_dispatch()` / `email_queue_wake()` posted to the SOURCE project's process-email-queue using a vault secret. No triggers attached and no schedules seen; neutralized anyway by staging-only migration 0001. Originals preserved below.
- Edge Functions are copied in source but were NOT deployed or invoked by this stage; deployment inventory of this backend remains unverified. No guards were deployed. Do not deploy functions until each has a staging guard.
- Sitemap predev/prebuild reads VITE_SUPABASE_URL (this backend), not production.
- Staging indicator banner (`StagingBanner`) and `noindex` meta added — staging-only, do not promote.

## Limitations
- No network-level air gap; isolation is configuration + preflight only.
- Ordinary-member/organizer/admin session probes not executed: creating a test Auth user requires an approval unavailable in this run. Authenticated denials are catalog-evidenced only.
- Scheduled jobs: agent SQL cannot read cron internals; no HTTP schedules created.

## Original source definitions (do not reapply in staging)
```
] map[anon_x:false args: auth_x:false proname:email_queue_dispatch prosecdef:true prosrc:
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pgmq.q_auth_emails)
     AND NOT EXISTS (SELECT 1 FROM pgmq.q_transactional_emails) THEN
    BEGIN
      -- Serialize disarm against email_queue_wake on a shared advisory lock, then
      -- re-read under it: an enqueue racing the unschedule either committed (we
      -- see its row and leave the cron) or waits and re-arms after we commit.
      PERFORM pg_catalog.pg_advisory_xact_lock(7700000000000001);
      IF EXISTS (SELECT 1 FROM pgmq.q_auth_emails)
         OR EXISTS (SELECT 1 FROM pgmq.q_transactional_emails) THEN
        RETURN;
      END IF;
      PERFORM cron.unschedule('process-email-queue');
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'email_queue_dispatch: cron unschedule failed: %', SQLERRM;
    END;
    RETURN;
  END IF;

  IF (SELECT retry_after_until FROM public.email_send_state WHERE id = 1) > now() THEN
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := 'https://bcimdzwqgpkrfexutmoo.supabase.co/functions/v1/process-email-queue',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Lovable-Context', 'cron',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key'
      )
    ),
    body := '{}'::jsonb
  );
END;
] map[anon_x:false args: auth_x:false proname:email_queue_wake prosecdef:true prosrc:
BEGIN
  -- Runs inside the enqueue transaction; the outer handler guarantees nothing
  -- below can roll back the customer's email. Shared advisory lock serializes
  -- arming against email_queue_dispatch's disarm.
  PERFORM pg_catalog.pg_advisory_xact_lock(7700000000000001);
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-email-queue') THEN
    BEGIN
      PERFORM cron.schedule('process-email-queue', '5 seconds', $cron$ SELECT public.email_queue_dispatch(); $cron$);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'email_queue_wake: cron schedule failed: %', SQLERRM;
    END;
  END IF;

  BEGIN
    PERFORM net.http_post(
      url := 'https://bcimdzwqgpkrfexutmoo.supabase.co/functions/v1/process-email-queue',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Lovable-Context', 'cron',
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key'
        )
      ),
      body := '{}'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'email_queue_wake failed (enqueue preserved): %', SQLERRM;
  RETURN NULL;
END;
```
