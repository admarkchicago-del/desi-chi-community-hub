import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { type StripeEnv, createStripeClient, billingEnvironment } from "../_shared/stripe.ts";

/**
 * Reels R8 — promotion checkout.
 *
 * The browser never supplies a price, a duration or an eligibility decision.
 * `reels_authorize_promotion_checkout` is the authority (ownership, published
 * reel, sellable market, free slot, configured price), and
 * `reels_reserve_promotion` takes the slot atomically *before* Stripe is ever
 * contacted, so capacity can never be oversold by a race.
 *
 * The placement only becomes visible once the webhook activates it — and even
 * then only while the reel is still publicly live.
 */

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
  const created = await stripe.customers.create({ ...(email && { email }), metadata: { userId } });
  return created.id;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let reservedPromotionId: string | null = null;

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const { data: userData, error: authError } = await admin.auth.getUser(
      authHeader.replace("Bearer ", ""),
    );
    if (authError || !userData?.user) return json({ error: "Unauthorized" }, 401);
    const user = userData.user;

    const body = await req.json().catch(() => ({}));
    const reelId = String(body.reelId ?? "");
    const productCode = String(body.productCode ?? "");
    const environment: StripeEnv = body.environment === "live" ? "live" : "sandbox";
    const returnUrl = typeof body.returnUrl === "string" ? body.returnUrl : undefined;

    if (!UUID.test(reelId)) return json({ error: "Invalid reel" }, 400);
    if (!/^[a-z0-9_]{3,40}$/.test(productCode)) return json({ error: "Invalid placement" }, 400);
    if (!returnUrl || !/^https?:\/\//.test(returnUrl)) return json({ error: "Invalid return URL" }, 400);

    const { data: auth, error: authzError } = await admin.rpc("reels_authorize_promotion_checkout", {
      _user_id: user.id,
      _reel_id: reelId,
      _product_code: productCode,
      _environment: billingEnvironment(environment),
    });
    if (authzError) return json({ error: authzError.message }, 403);

    const stripe = createStripeClient(environment);

    // Reuse an open session so a double-click never buys two placements.
    const { data: openRows } = await admin
      .from("reel_promotion_checkouts")
      .select("id, provider_session_id, promotion_id")
      .eq("reel_id", reelId)
      .eq("product_code", productCode)
      .eq("user_id", user.id)
      .eq("status", "open")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1);

    const openRow = openRows?.[0];
    if (openRow?.provider_session_id) {
      try {
        const prior = await stripe.checkout.sessions.retrieve(openRow.provider_session_id);
        if (prior.status === "open" && prior.client_secret) {
          return json({ clientSecret: prior.client_secret, reused: true });
        }
        await admin
          .from("reel_promotion_checkouts")
          .update({ status: prior.status === "complete" ? "complete" : "expired" })
          .eq("id", openRow.id);
      } catch {
        await admin.from("reel_promotion_checkouts").update({ status: "expired" }).eq("id", openRow.id);
      }
    }

    // Atomic slot reservation, as the buying user.
    const asUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: promotionId, error: reserveError } = await asUser.rpc("reels_reserve_promotion", {
      _reel_id: reelId,
      _product_code: productCode,
      _source: "stripe",
      _advertiser: null,
      _label: null,
      _reason: null,
    });
    if (reserveError) return json({ error: reserveError.message }, 409);
    reservedPromotionId = promotionId as string;

    await admin
      .from("reel_promotions")
      .update({ environment: billingEnvironment(environment) })
      .eq("id", reservedPromotionId);

    const prices = await stripe.prices.list({ lookup_keys: [auth.provider_price_id], limit: 1 });
    if (!prices.data.length) return json({ error: "Price not configured with the provider" }, 500);
    const price = prices.data[0];

    const customerId = await resolveCustomer(stripe, user.id, user.email ?? undefined);

    const metadata = {
      kind: "reel_promotion",
      userId: user.id,
      reelId,
      productCode,
      promotionId: reservedPromotionId,
    };

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      ui_mode: "embedded_page",
      return_url: returnUrl,
      customer: customerId,
      line_items: [{ price: price.id, quantity: 1 }],
      metadata,
      payment_intent_data: {
        description: `${auth.product_name} — ${auth.reel_title}`,
        metadata,
      },
      managed_payments: { enabled: true },
    } as any);

    await admin.from("reel_promotion_checkouts").insert({
      promotion_id: reservedPromotionId,
      reel_id: reelId,
      user_id: user.id,
      product_code: productCode,
      environment: billingEnvironment(environment),
      provider_session_id: session.id,
      provider_customer_id: customerId,
      provider_price_id: auth.provider_price_id,
      status: "open",
    });

    await admin
      .from("reel_promotions")
      .update({ provider_session_id: session.id })
      .eq("id", reservedPromotionId);

    return json({ clientSecret: session.client_secret, promotionId: reservedPromotionId });
  } catch (e) {
    // Never strand a reserved slot if Stripe failed after reservation.
    if (reservedPromotionId) {
      await admin
        .from("reel_promotions")
        .update({ status: "cancelled", cancelled_at: new Date().toISOString(), reason: "checkout_failed" })
        .eq("id", reservedPromotionId)
        .eq("status", "reserved");
    }
    console.error("create-reel-promotion-checkout error", e);
    return json({ error: (e as Error).message ?? "Checkout failed" }, 400);
  }
});
