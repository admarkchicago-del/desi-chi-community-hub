// STAGING-ONLY smoke-test artifact. Restore the unconditional guard after the test.
import { createClient } from "npm:@supabase/supabase-js@2";
import { createHfRuDPortalSession } from "./hfrudPortal.ts";
import { createHfRuDStripeClient } from "./hfrudStripe.ts";
import { createStagingPortalSmokeHandler } from "./stagingSmokeGuard.ts";

// Set a single, reviewed UTC start on the disposable deployment revision only.
const AUTHORIZED_START_UTC: string | undefined = "2026-12-23T19:19:58.000Z";

Deno.serve(createStagingPortalSmokeHandler({
  authorizedStartUtc: AUTHORIZED_START_UTC,
  backendUrl: Deno.env.get("SUPABASE_URL"),
  backendRef: Deno.env.get("SUPABASE_PROJECT_ID"),
  connectBackend(backend) {
    const admin = createClient(backend, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    return {
      async getUserId(token) {
        const { data, error } = await admin.auth.getUser(token);
        return error ? null : data.user?.id ?? null;
      },
      rpc: (fn, args) => admin.rpc(fn, args),
    };
  },
  openPortal: (customer, beforeCreate) =>
    createHfRuDPortalSession(createHfRuDStripeClient(), { customer }, beforeCreate),
}));
