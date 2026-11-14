import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { type StripeEnv, createStripeClient } from "../_shared/stripe.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

    const body = await req.json().catch(() => ({}));
    const businessId = String(body.businessId ?? "");
    const environment: StripeEnv = body.environment === "live" ? "live" : "sandbox";
    const returnUrl = typeof body.returnUrl === "string" ? body.returnUrl : undefined;
    if (!UUID.test(businessId)) return json({ error: "Invalid business" }, 400);

    // The customer ID is resolved server-side from verified subscription state.
    // An owner-supplied customer ID is never accepted.
    const { data: authz, error: authzError } = await admin.rpc("billing_authorize_portal", {
      _user_id: userData.user.id,
      _business_id: businessId,
    });
    if (authzError) return json({ error: authzError.message }, 403);

    const stripe = createStripeClient(environment);
    const portal = await stripe.billingPortal.sessions.create({
      customer: authz.provider_customer_id,
      ...(returnUrl && /^https?:\/\//.test(returnUrl) ? { return_url: returnUrl } : {}),
    });

    return json({ url: portal.url });
  } catch (e) {
    console.error("create-portal-session error", e);
    return json({ error: (e as Error).message ?? "Portal unavailable" }, 400);
  }
});
