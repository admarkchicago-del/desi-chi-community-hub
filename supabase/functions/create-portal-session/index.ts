import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { PORTAL_UNAVAILABLE, authorizePortal, parsePortalRequest } from "./authorize.ts";
import {
  createHfRuDPortalSession,
  isStagingPortalReturnUrl,
  requireStagingPortalBackend,
} from "./hfrudPortal.ts";
import { createHfRuDStripeClient } from "./hfrudStripe.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const backend = requireStagingPortalBackend(
      Deno.env.get("SUPABASE_URL"),
      Deno.env.get("SUPABASE_PROJECT_ID"),
    );
    const admin = createClient(backend, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: userData, error: authError } = await admin.auth.getUser(
      authHeader.replace("Bearer ", ""),
    );
    if (authError || !userData?.user) return json({ error: "Unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const request = parsePortalRequest(body);
    if (!request.ok || request.providerEnv !== "sandbox" || !isStagingPortalReturnUrl(body.returnUrl)) {
      return json({ error: PORTAL_UNAVAILABLE }, 400);
    }

    // Original payer only. The customer ID is resolved server-side from the single current
    // subscription in this exact environment; ownership, roles, staff permissions and any
    // submitted customer ID confer nothing.
    const authz = await authorizePortal(admin, {
      userId: userData.user.id,
      businessId: request.businessId,
      billingEnv: request.billingEnv,
    });
    if (!authz.ok) return json({ error: authz.error }, 403);

    const url = await createHfRuDPortalSession(createHfRuDStripeClient(), {
      customer: authz.customerId,
    });

    return json({ url });
  } catch {
    // Stripe errors and session URLs can contain private details.
    return json({ error: PORTAL_UNAVAILABLE }, 400);
  }
});
