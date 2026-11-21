# Identity security staging environment (STAGING-ONLY)

Project cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0 (unpublished). Approved backend ref `aixgvkpakcwjudcrofxb`, approved origin `https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud` (the word "prod" is the managed host label, not source identity). Forbidden source ref `bcimdzwqgpkrfexutmoo`. Updated 2026-11-14 UTC.

## Target evidence
- `.env`/`supabase/config.toml` name the approved ref; the copy's publishable key is accepted by the approved origin; agent SQL tools are bound to the same ref. Schema-only remix: auth.users, events, organizers, orders, tickets, tiers, storage.objects all 0 (re-verified after test cleanup).
- Drizzle journal was empty at remix; this stage applied 0000-0002.
- Secret names present only: LOVABLE_API_KEY, LOVABLE_CRON_SECRET, QA_M6_TOKEN, QA_NEWS_CANARY_TOKEN, QA_RESET_TOKEN, YOUTUBE_API_KEY, YOUTUBE_CHANNEL_ID. Deliberately NOT configured or updated: QA_*, YouTube, Maps, billing, email or provider secrets (unnecessary; would weaken isolation).

## Prompt 3 update — 2026-11-15
Explicitly authorized staging-only authentication/account security, not Prompt 4. Applied migrations 0004–0006 after preserved user 0003. Evidence: evidence/m3-account-security-2026-11-15.md and redacted m3-* result files. No Edge deployment, provider/secret change, source mutation or publication.

Public hosted settings observed email/Google enabled, anonymous/phone disabled, signup enabled, auto-confirm already true. Idempotent enable-email call reported already enabled; no confirmation change. Hosted redirects retain wildcard/inherited entries; app callback uses exact staging preview origin, localhost only for local checks. Delivery return allowlist and hooks remain provider-review dependencies.

Supported current-account bridge getUser works but its JWT omits session_id/aal/amr. Basic account can load; session review reports unavailable and privileged operations deny 42501. Disposable-user command returned the actual unavailable-approval error recorded in M3 evidence; no Auth SQL workaround. Retained user/session unchanged 1/1; roles/factors zero. Missing profile repaired 0→1 through existing handler/id mapping; preference test row and synthetic organizer/role removed, approvals/privacy requests zero. No retained account credential/MFA/revocation tests performed.

Existing exact network/CSP/Edge guards remain intact. Browser account/security/reset and four signed-in gates: zero outside-host requests/runtime errors/dormant requests. Focused tests 17/17; preflight 12/12; build OK. Higher-assurance/replay/lifecycle and measured revocation latency UNVERIFIED; not a network air gap, direct provider endpoint confinement, production certification or completed Prompt 3 exit.

## Fail-closed controls (all STAGING-ONLY, strip from portable patch)
| Control | Path | Evidence |
| --- | --- | --- |
| Exact-origin preflight (parsed URL; https; no userinfo/port/path; exact origin + ref; every `.env*` mode file; process-env overrides; config.toml) | scripts/staging/preflight.py, preflight.sh | preflight_selftest.py 12/12: approved accepted; prod ref, prod URL, arbitrary host, other lovable.cloud, userinfo, http, alt mode file, process override, missing .env/URL/config rejected |
| predev, prebuild and test run preflight first; vitest excludes jobsCategoryPosting/jobsWriteContract (connected writers) | package.json, vitest.config.ts | test run: preflight OK |
| HTTP harness: outbound allowlist = approved origin only; redirects never followed (3xx raises) | scripts/staging/m0_http_probe.py | evidence/m0-http-anon-probe-2026-11-14.txt (source + example.com egress blocked) |
| Frontend transport guard (first import in main.tsx): aborts if configured URL/ref not exact; EXACT ALLOWLIST (page origin + approved backend origin, data:/blob: only; userinfo and every other origin rejected) on fetch, XHR, sendBeacon, WebSocket; fetch forced to `redirect: "error"` | src/lib/staging/*, src/test/stagingTransportGuard.test.ts | 4/4 unit tests (Maps, Fonts, Stripe, email, YouTube, unknown provider, source, other backends rejected) |
| Early staging CSP (meta, prepended by the guard before any app code): default/script/style self; img/media self+backend+data/blob; font self+data; connect self+dev ws+backend https/wss; frame-src none; object-src none; form-action self; base-uri self | src/lib/staging/environment.ts `stagingCsp` | browser log below |
| Maps/embeds disabled: copied Maps browser key and tracking ID emptied in `.env` and `.env.development`; BusinessMap, EventDetail and VenueDetail map iframes replaced by a local "Map disabled in staging" placeholder | BusinessMap.tsx, EventDetail.tsx, VenueDetail.tsx (marked STAGING-ONLY hunks) | evidence/m0-browser-requests-final-2026-11-14.txt |
| Edge guard: every copied function imports `_shared/staging_guard.ts` first, replacing Deno.serve with constant 503 `staging_disabled` | supabase/functions/_shared/staging_guard.ts | deployed to THIS backend only; evidence/edge-guard-probe-2026-11-14.txt: 21/21 guarded 503; 4 legacy email functions 404 |
| SQL email_queue_dispatch/wake neutralized (originals below) | drizzle 0001 | inventory: no public functions with HTTP/dblink/backend hosts, no foreign servers, no webhook triggers, 0 HTTP schedules |
| Source Stripe publishable token removed | .env.development | n/a |
| Staging banner + noindex meta | StagingBanner.tsx, index.html | screenshots |

## Limitations (current, exact)
- No network air gap and no navigation confinement. User-clicked outbound links (external registration URL, "Get directions" to google.com/maps, share links) still navigate when a person clicks them; tests inspect hrefs and never follow them.
- CSP is meta-delivered: `frame-ancestors`, `report-uri` and `sandbox` are unsupported; it is installed by the first module, so the HTML document and the Vite entry module load before it. Narrow exceptions: `'unsafe-inline' 'unsafe-eval'` scripts and inline styles (Vite dev/HMR bootstrapping), same-origin `ws:`/`wss:` (HMR). The Lovable editor's own preview wrapper/infrastructure is outside this app and not governed by it.
- YouTube/provider video embeds inside Reels/Watch pages are blocked by `frame-src 'none'` (no placeholder UI added there; out of tested routes).
- Edge guard prevents handler execution; it runs after imports. Platform inventory beyond the 25 probed names is not enumerable with available tools.
- pg_cron SQL-only jobs are not listable by agent SQL; HTTP schedule list is empty. Auth hook configuration is not readable; auth-email-hook is guarded, so any wired hook fails closed.
- Historical create-test-user mode returned "Creating a test user requires user approval, which is unavailable in this context." Resolved for this scope on 2026-11-15: user signed in to staging; supported current-account `lovable auth-session --json` succeeded despite bridge status signed_out. Real provider/session/API verification passed, without creating any Auth account or bypassing approval. Existing account/session retained, no credentials changed. See signed-in evidence below.

## Test harnesses
- Signed-in completion 2026-11-15: `m0_session_bridge.py`, `m0_authenticated_probe.py`, `m0_authenticated_browser.py`, `m0_series_probe.py`; all staging-only, exact allowlist/no redirects, no retained secrets. Real JWT checks 126/126 plus 4/4 regression; genuine admin UI review and role removal passed. See evidence/m0-authenticated-closeout-2026-11-15.md and m0-authenticated-2026-11-15.txt. User migration 0003/journal preserved. Account/session before/after 1/1, roles 0/0, all this run's fixtures removed; three older blocked notifications untouched. Provider hooks/settings/cron inventory limits remain; no network air gap, deployment or source/publish changes.
- scripts/staging/m0_sql_harness.sql: synthetic .invalid users/roles/organizers/events/tiers/orders/tickets; real SET LOCAL ROLE anon|authenticated|service_role + request.jwt.claims; each probe isolated in a subtransaction; final RAISE rolls back all fixtures. 116/116 (evidence/m0-sql-harness-2026-11-14.txt).
- scripts/staging/m0_http_probe.py: real anon REST/RPC against approved origin, 16/16.
- Browser: gated routes and synthetic published/draft event list/detail/registration (evidence/m0-browser-2026-11-14.txt); fixtures deleted afterwards.
- Final browser request log (signed-out, CSP+allowlist active; evidence/m0-browser-requests-final-2026-11-14.txt): /events, /events/<synthetic>, /directory, /dashboard, and the four gated routes. Every non-localhost request went to the approved backend origin only; 0 requests to source, Maps, Google Fonts/gstatic, Stripe, email, YouTube/media or telemetry hosts; 0 dormant-table requests; 0 iframes; map placeholder rendered; sentinel note absent. Registration link on /events/<synthetic>/tickets: href https://example.invalid/register, target _blank, rel noreferrer noopener, inspected not followed (0 requests to it). /dashboard was exercised signed-out only.
- SQL harness strict rerun (evidence/m0-sql-harness-strict-2026-11-14.txt): denials now count only for SQLSTATE 42501 or P0001 with message exactly "Not authorized" (staff RPCs); syntax/constraint/other errors are recorded as err: and FAIL. Result 116/116 (93 denials as 42501, 3 as "Not authorized", 20 expected ok/count results); fixtures rolled back, 0 residual rows verified.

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
Prompt 4 foundation/closeout (migrations 0027–0030) authorized staging-only; see evidence/m4-closeout-2026-11-21.md.
