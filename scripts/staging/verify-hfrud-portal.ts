// STAGING-ONLY. Run on an approved runner with the exact intended secret version injected.
// deno run --allow-env=SUPABASE_URL,SUPABASE_PROJECT_ID,P5_STAGING_HFRUD_PORTAL_KEY --allow-net=api.stripe.com:443 scripts/staging/verify-hfrud-portal.ts
import {
  HfRuDConnectionError,
  verifyHfRuDPortalConnection,
} from "../../supabase/functions/create-portal-session/hfrudPortal.ts";
import { createHfRuDStripeClient } from "../../supabase/functions/create-portal-session/hfrudStripe.ts";

if (import.meta.main) {
  try {
    const result = await verifyHfRuDPortalConnection(createHfRuDStripeClient());
    console.log(JSON.stringify({ ok: true, ...result }));
  } catch (error) {
    const code = error instanceof HfRuDConnectionError ? error.code : "verification_failed";
    console.error(JSON.stringify({ ok: false, code }));
    Deno.exit(1);
  }
}
