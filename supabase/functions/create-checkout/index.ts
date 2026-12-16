import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { type StripeEnv, createStripeClient, billingEnvironment } from "../_shared/stripe.ts";
import { authorizeCheckout, type CheckoutRequest } from "./authorize.ts";
import { CHECKOUT_BUSY, openReservedCheckout } from "./reservation.ts";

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
class CheckoutSetupError extends Error {}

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
    const stripe = createStripeClient(environment);
    const metadata = {
      userId: user.id,
      businessId,
      planCode,
      billingInterval: interval,
    };
    const result = await openReservedCheckout(admin, request, authz.providerPriceId, {
      retrieve: (id) => stripe.checkout.sessions.retrieve(id),
      async prepare() {
        const prices = await stripe.prices.list({ lookup_keys: [authz.providerPriceId], limit: 1 });
        if (!prices.data.length) throw new CheckoutSetupError("Price not configured with the provider");
        const customerId = await resolveCustomer(stripe, user.id, user.email ?? undefined);
        const { error } = await admin.rpc("billing_upsert_customer", {
          _user_id: user.id,
          _provider_customer_id: customerId,
          _email: user.email ?? null,
          _environment: request.environment,
        });
        if (error) throw new CheckoutSetupError("Could not record billing customer");
        return {
          customerId,
          create: (expiresAt, idempotencyKey) => stripe.checkout.sessions.create({
            mode: "subscription",
            ui_mode: "embedded_page",
            return_url: returnUrl,
            expires_at: expiresAt,
            customer: customerId,
            line_items: [{ price: prices.data[0].id, quantity: 1 }],
            metadata,
            subscription_data: { metadata },
            managed_payments: { enabled: true },
          } as any, { idempotencyKey }),
        };
      },
    });
    if (result.kind === "busy") return json({ error: CHECKOUT_BUSY }, 409);
    return json(result.reused
      ? { clientSecret: result.clientSecret, reused: true }
      : { clientSecret: result.clientSecret });
  } catch (e) {
    console.error("create-checkout error", e);
    return json({ error: (e as Error).message ?? "Checkout failed" }, e instanceof CheckoutSetupError ? 500 : 400);
  }
});
