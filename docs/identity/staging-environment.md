# Identity security staging environment (STAGING-ONLY)

Project cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0 (unpublished). Approved backend ref `aixgvkpakcwjudcrofxb`, approved origin `https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud` (the word "prod" is the managed host label, not source identity). Forbidden source ref `bcimdzwqgpkrfexutmoo`. Updated 2026-11-14 UTC.

## Target evidence
- `.env`/`supabase/config.toml` name the approved ref; the copy's publishable key is accepted by the approved origin; agent SQL tools are bound to the same ref. Schema-only remix: auth.users, events, organizers, orders, tickets, tiers, storage.objects all 0 (re-verified after test cleanup).
- Drizzle journal was empty at remix; this stage applied 0000-0002.
- Secret names present only: LOVABLE_API_KEY, LOVABLE_CRON_SECRET, QA_M6_TOKEN, QA_NEWS_CANARY_TOKEN, QA_RESET_TOKEN, YOUTUBE_API_KEY, YOUTUBE_CHANNEL_ID. Deliberately NOT configured or updated: QA_*, YouTube, Maps, billing, email or provider secrets (unnecessary; would weaken isolation).

## Fail-closed controls (all STAGING-ONLY, strip from portable patch)
| Control | Path | Evidence |
| --- | --- | --- |
| Exact-origin preflight (parsed URL; https; no userinfo/port/path; exact origin + ref; every `.env*` mode file; process-env overrides; config.toml) | scripts/staging/preflight.py, preflight.sh | preflight_selftest.py 12/12: approved accepted; prod ref, prod URL, arbitrary host, other lovable.cloud, userinfo, http, alt mode file, process override, missing .env/URL/config rejected |
| predev, prebuild and test run preflight first; vitest excludes jobsCategoryPosting/jobsWriteContract (connected writers) | package.json, vitest.config.ts | test run: preflight OK |
| HTTP harness: outbound allowlist = approved origin only; redirects never followed (3xx raises) | scripts/staging/m0_http_probe.py | evidence/m0-http-anon-probe-2026-11-14.txt (source + example.com egress blocked) |
| Frontend transport guard (first import in main.tsx): aborts if configured URL/ref not exact; wraps fetch, XHR, sendBeacon, WebSocket to block source ref and other supabase/lovable.cloud/telemetry/Stripe hosts | src/lib/staging/*, src/test/stagingTransportGuard.test.ts | 2/2 unit tests; browser: 0 forbidden-ref requests |
| Edge guard: every copied function imports `_shared/staging_guard.ts` first, replacing Deno.serve with constant 503 `staging_disabled` | supabase/functions/_shared/staging_guard.ts | deployed to THIS backend only; evidence/edge-guard-probe-2026-11-14.txt: 21/21 guarded 503; 4 legacy email functions 404 |
| SQL email_queue_dispatch/wake neutralized (originals below) | drizzle 0001 | inventory: no public functions with HTTP/dblink/backend hosts, no foreign servers, no webhook triggers, 0 HTTP schedules |
| Source Stripe publishable token removed | .env.development | n/a |
| Staging banner + noindex meta | StagingBanner.tsx, index.html | screenshots |

## Limitations
- No network air gap. The browser guard cannot stop script/img/iframe loads or fetch redirects. Google Maps (maps.googleapis.com, maps.gstatic.com, www.google.com) and Google Fonts still load because the remix .env carries a Maps browser key; Maps server calls cannot run (functions guarded).
- Edge guard prevents handler execution; it runs after imports. Platform inventory beyond the 25 probed names is not enumerable with available tools.
- pg_cron SQL-only jobs are not listable by agent SQL; HTTP schedule list is empty. Auth hook configuration is not readable; auth-email-hook is guarded, so any wired hook fails closed.
- Real Auth sessions: the sandbox test-user mint (create-test-user mode) returned exactly "Creating a test user requires user approval, which is unavailable in this context." No Auth admin API is exposed (service key unavailable on this platform). Signed-in checks therefore use database role tests, not Auth/HTTP end-to-end.

## Test harnesses
- scripts/staging/m0_sql_harness.sql: synthetic .invalid users/roles/organizers/events/tiers/orders/tickets; real SET LOCAL ROLE anon|authenticated|service_role + request.jwt.claims; each probe isolated in a subtransaction; final RAISE rolls back all fixtures. 116/116 (evidence/m0-sql-harness-2026-11-14.txt).
- scripts/staging/m0_http_probe.py: real anon REST/RPC against approved origin, 16/16.
- Browser: gated routes and synthetic published/draft event list/detail/registration (evidence/m0-browser-2026-11-14.txt); fixtures deleted afterwards.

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
