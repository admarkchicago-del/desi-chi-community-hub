import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { type StripeEnv, createStripeClient, billingEnvironment } from "../_shared/stripe.ts";
import { authorizeCheckout, findReusableSession, type CheckoutRequest } from "./authorize.ts";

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

/**
 * Resolve (or create) the Stripe Customer for this payer. userId lives in
 * Customer metadata so later reads are searchable, and repeated checkout
 * attempts never mint duplicate customers.
 */
async function resolveCustomer(
  stripe: ReturnType<typeof createStripeClient>,
  userId: string,
  email?: string,
): Promise<string> {
  if (!/^[a-zA-Z0-9_-]+$/.test(userId)) throw new Error("Invalid userId");
  const found = await stripe.customers.search({ query: `metadata['userId']:'${userId}'`, limit: 1 });
  if (found.data.length) return found.data[0].id;

  if (email) {
    const existing = await stripe.customers.list({ email, limit: 1 });
    if (existing.data.length) {
      const c = existing.data[0];
      if (c.metadata?.userId !== userId) {
        await stripe.customers.update(c.id, { metadata: { ...c.metadata, userId } });
      }
      return c.id;
    }
  }
  const created = await stripe.customers.create({
    ...(email && { email }),
    metadata: { userId },
  });
  return created.id;
}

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
    const user = userData.user;

    const body = await req.json().catch(() => ({}));
    const businessId = String(body.businessId ?? "");
    const planCode = String(body.planCode ?? "");
    const interval = String(body.interval ?? "");
    const environment: StripeEnv = body.environment === "live" ? "live" : "sandbox";
    const returnUrl = typeof body.returnUrl === "string" ? body.returnUrl : undefined;

    if (!UUID.test(businessId)) return json({ error: "Invalid business" }, 400);
    if (!["premium", "featured"].includes(planCode)) return json({ error: "Invalid plan" }, 400);
    if (!["monthly", "annual"].includes(interval)) return json({ error: "Invalid interval" }, 400);
    if (!returnUrl || !/^https?:\/\//.test(returnUrl)) return json({ error: "Invalid return URL" }, 400);

    // Server price + authority. The browser never supplies a price or an amount.
    // Owner/staff keep the native service-only path; a delegated business billing
    // manager is decided by the database from the caller's own session.
    const request: CheckoutRequest = {
      userId: user.id,
      businessId,
      planCode,
      interval,
      environment: billingEnvironment(environment),
    };
    const authz = await authorizeCheckout(
      admin,
      () =>
        createClient(
          Deno.env.get("SUPABASE_URL")!,
          (Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY"))!,
          { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } },
        ),
      request,
    );
    if (!authz.ok) return json({ error: authz.error }, 403);
    const auth = { provider_price_id: authz.providerPriceId };

    const stripe = createStripeClient(environment);

    // Reuse an open checkout session only for the same payer, environment, business
    // and plan, so a rapid double-click cannot create two subscriptions and one payer
    // never receives another payer's client secret.
    const openRow = await findReusableSession(admin, request, new Date().toISOString());
    if (openRow?.provider_session_id) {
      try {
        const prior = await stripe.checkout.sessions.retrieve(openRow.provider_session_id);
        if (prior.status === "open" && prior.client_secret) {
          return json({ clientSecret: prior.client_secret, reused: true });
        }
        await admin
          .from("directory_checkout_sessions")
          .update({ status: prior.status === "complete" ? "complete" : "expired", updated_at: new Date().toISOString() })
          .eq("id", openRow.id);
      } catch {
        await admin.from("directory_checkout_sessions").update({ status: "expired" }).eq("id", openRow.id);
      }
    }

    const prices = await stripe.prices.list({ lookup_keys: [auth.provider_price_id], limit: 1 });
    if (!prices.data.length) return json({ error: "Price not configured with the provider" }, 500);
    const price = prices.data[0];

    const customerId = await resolveCustomer(stripe, user.id, user.email ?? undefined);
    await admin.rpc("billing_upsert_customer", {
      _user_id: user.id,
      _provider_customer_id: customerId,
      _email: user.email ?? null,
      _environment: billingEnvironment(environment),
    });

    const metadata = {
      userId: user.id,
      businessId,
      planCode,
      billingInterval: interval,
    };

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      ui_mode: "embedded_page",
      return_url: returnUrl,
      customer: customerId,
      line_items: [{ price: price.id, quantity: 1 }],
      metadata,
      subscription_data: { metadata },
      managed_payments: { enabled: true },
    } as any);

    await admin.from("directory_checkout_sessions").insert({
      business_id: businessId,
      user_id: user.id,
      environment: billingEnvironment(environment),
      plan_code: planCode,
      billing_interval: interval,
      provider_price_id: auth.provider_price_id,
      provider_session_id: session.id,
      provider_customer_id: customerId,
      status: "open",
    });

    return json({ clientSecret: session.client_secret });
  } catch (e) {
    console.error("create-checkout error", e);
    return json({ error: (e as Error).message ?? "Checkout failed" }, 400);
  }
});
