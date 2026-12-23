import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createStripeClient } from "../_shared/stripe.ts";
import { authorizePortal, parsePortalRequest } from "./authorize.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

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
    const { data: userData, error: authError } = await admin.auth.getUser(
      authHeader.replace("Bearer ", ""),
    );
    if (authError || !userData?.user) return json({ error: "Unauthorized" }, 401);

    const request = parsePortalRequest(await req.json().catch(() => ({})));
    if (!request.ok) return json({ error: request.error }, 400);

    // Original payer only. The customer ID is resolved server-side from the single current
    // subscription in this exact environment; ownership, roles, staff permissions and any
    // submitted customer ID confer nothing.
    const authz = await authorizePortal(admin, {
      userId: userData.user.id,
      businessId: request.businessId,
      billingEnv: request.billingEnv,
    });
    if (!authz.ok) return json({ error: authz.error }, 403);

    const stripe = createStripeClient(request.providerEnv);
    const portal = await stripe.billingPortal.sessions.create({
      customer: authz.customerId,
      ...(request.returnUrl ? { return_url: request.returnUrl } : {}),
    });

    return json({ url: portal.url });
  } catch (e) {
    console.error("create-portal-session error", e);
    return json({ error: "Billing portal unavailable" }, 400);
  }
});
