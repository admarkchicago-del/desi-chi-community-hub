import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import { createClient } from "npm:@supabase/supabase-js@2";
import { type StripeEnv, createStripeClient, verifyWebhook, billingEnvironment } from "../_shared/stripe.ts";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

/** Stripe subscription status → Desi Herald billing_state. */
function mapStatus(status: string): string {
  switch (status) {
    case "trialing": return "trialing";
    case "active": return "active";
    case "past_due": return "past_due";
    case "unpaid": return "unpaid";
    case "canceled": return "canceled";
    case "incomplete": return "incomplete";
    case "incomplete_expired": return "expired";
    case "paused": return "canceled";
    default: return "incomplete";
  }
}

const iso = (s?: number | null) => (s ? new Date(s * 1000).toISOString() : null);

/**
 * Re-reads the subscription from Stripe before writing, so a late or
 * out-of-order delivery can never overwrite newer verified state.
 */
async function syncSubscription(
  stripe: ReturnType<typeof createStripeClient>,
  subscriptionId: string,
  env: StripeEnv,
  eventAt: string,
) {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const item = (sub as any).items?.data?.[0];
  const md = (sub.metadata ?? {}) as Record<string, string>;
  const businessId = md.businessId;
  if (!businessId) {
    console.error("subscription without businessId metadata", subscriptionId);
    return;
  }

  const planCode = md.planCode ?? "premium";
  const interval = md.billingInterval ?? (item?.price?.recurring?.interval === "year" ? "annual" : "monthly");
  const priceKey = item?.price?.lookup_key ?? item?.price?.id ?? null;
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;

  if (md.userId && customerId) {
    await admin.rpc("billing_upsert_customer", {
      _user_id: md.userId,
      _provider_customer_id: customerId,
      _email: null,
      _environment: billingEnvironment(env),
    });
  }

  const { error } = await admin.rpc("billing_apply_subscription_state", {
    _provider: "stripe",
    _environment: billingEnvironment(env),
    _provider_subscription_id: sub.id,
    _business_id: businessId,
    _payer_user_id: md.userId ?? null,
    _provider_customer_id: customerId ?? null,
    _provider_price_id: priceKey,
    _plan_code: planCode,
    _billing_interval: interval,
    _billing_status: mapStatus(sub.status),
    _current_period_start: iso(item?.current_period_start ?? (sub as any).current_period_start),
    _current_period_end: iso(item?.current_period_end ?? (sub as any).current_period_end),
    _cancel_at_period_end: sub.cancel_at_period_end ?? false,
    _canceled_at: iso((sub as any).canceled_at),
    _state_at: eventAt,
  });
  if (error) throw new Error(error.message);

  // Billing state → D7. Access is always resolved by the entitlement engine.
  await admin.rpc("billing_provision_business_plan", { _business_id: businessId });
  await admin.rpc("billing_provision_business_featured", { _business_id: businessId });
}

/**
 * Marketplace M9: a promotion is a one-time payment, not a subscription. The
 * slot was already reserved at checkout; settlement only flips it to active.
 * Fulfilment is gated on payment_status so delayed methods never buy
 * visibility before the money lands.
 */
async function handlePromotionSession(obj: any, settled: boolean) {
  const promotionId = obj.metadata?.promotionId;
  if (!promotionId) return;

  await admin
    .from("marketplace_promotion_checkouts")
    .update({ status: settled ? "complete" : "expired", updated_at: new Date().toISOString() })
    .eq("provider_session_id", obj.id);

  if (settled) {
    const { error } = await admin.rpc("marketplace_activate_promotion", {
      _promotion_id: promotionId,
      _provider_payment_id: obj.payment_intent ? String(obj.payment_intent) : null,
    });
    if (error) throw new Error(error.message);
  } else {
    await admin
      .from("marketplace_promotions")
      .update({
        status: "cancelled",
        cancelled_at: new Date().toISOString(),
        reason: "checkout_not_completed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", promotionId)
      .eq("status", "reserved");
  }
}

/**
 * Reels R8: identical settlement shape for reel placements. A reserved slot is
 * only activated once the money has actually landed; otherwise the slot is
 * returned to inventory rather than silently held.
 */
async function handleReelPromotionSession(obj: any, settled: boolean) {
  const promotionId = obj.metadata?.promotionId;
  if (!promotionId) return;

  await admin
    .from("reel_promotion_checkouts")
    .update({ status: settled ? "complete" : "expired", updated_at: new Date().toISOString() })
    .eq("provider_session_id", obj.id);

  if (settled) {
    const { error } = await admin.rpc("reels_activate_promotion", { _promotion_id: promotionId });
    if (error) throw new Error(error.message);
  } else {
    await admin
      .from("reel_promotions")
      .update({
        status: "cancelled",
        cancelled_at: new Date().toISOString(),
        reason: "checkout_not_completed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", promotionId)
      .eq("status", "reserved");
  }
}

async function handleEvent(event: any, stripe: ReturnType<typeof createStripeClient>, env: StripeEnv) {
  const eventAt = new Date((event.created ?? Date.now() / 1000) * 1000).toISOString();
  const obj = event.data?.object ?? {};
  const isPromotion = obj?.metadata?.kind === "marketplace_promotion";
  const isReelPromotion = obj?.metadata?.kind === "reel_promotion";

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      if (isReelPromotion) {
        await handleReelPromotionSession(obj, obj.payment_status !== "unpaid");
        break;
      }
      if (isPromotion) {
        await handlePromotionSession(obj, obj.payment_status !== "unpaid");
        break;
      }
      await admin
        .from("directory_checkout_sessions")
        .update({ status: "complete", updated_at: new Date().toISOString() })
        .eq("provider_session_id", obj.id);
      if (obj.subscription) {
        await syncSubscription(stripe, String(obj.subscription), env, eventAt);
      }
      break;
    }
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed": {
      if (isReelPromotion) {
        await handleReelPromotionSession(obj, false);
        break;
      }
      if (isPromotion) {
        await handlePromotionSession(obj, false);
        break;
      }
      await admin
        .from("directory_checkout_sessions")
        .update({ status: "expired", updated_at: new Date().toISOString() })
        .eq("provider_session_id", obj.id);
      break;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed": {
      await syncSubscription(stripe, String(obj.id), env, eventAt);
      break;
    }
    case "invoice.paid":
    case "invoice.payment_succeeded":
    case "invoice.payment_failed":
    case "invoice.payment_action_required": {
      const subId = obj.subscription ?? obj.parent?.subscription_details?.subscription;
      if (subId) await syncSubscription(stripe, String(subId), env, eventAt);
      break;
    }
    default:
      console.log("Unhandled event", event.type);
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const rawEnv = new URL(req.url).searchParams.get("env");
  if (rawEnv !== "sandbox" && rawEnv !== "live") {
    return new Response(JSON.stringify({ received: true, ignored: "invalid env" }), { status: 200 });
  }
  const env: StripeEnv = rawEnv;

  let event: any;
  try {
    event = await verifyWebhook(req, env);
  } catch (e) {
    console.error("webhook signature rejected", (e as Error).message);
    return new Response("Invalid signature", { status: 400 });
  }

  if (!event?.id || !event?.type) {
    return new Response(JSON.stringify({ received: true, ignored: "malformed" }), { status: 200 });
  }

  // Idempotency ledger: a duplicate delivery is acknowledged but never reprocessed.
  const { data: claimed, error: claimError } = await admin.rpc("billing_claim_webhook_event", {
    _provider_event_id: event.id,
    _event_type: event.type,
    _environment: billingEnvironment(env),
    _object_id: event.data?.object?.id ?? null,
    _event_created_at: new Date((event.created ?? Date.now() / 1000) * 1000).toISOString(),
  });
  if (claimError) {
    console.error("ledger error", claimError.message);
    return new Response("Ledger error", { status: 500 });
  }
  if (!claimed) {
    return new Response(JSON.stringify({ received: true, duplicate: true }), { status: 200 });
  }

  try {
    await handleEvent(event, createStripeClient(env), env);
    await admin.rpc("billing_finish_webhook_event", { _provider_event_id: event.id, _status: "processed" });
  } catch (e) {
    console.error("webhook processing error", e);
    await admin.rpc("billing_finish_webhook_event", {
      _provider_event_id: event.id,
      _status: "failed",
      _error: (e as Error).message?.slice(0, 500) ?? "unknown",
    });
    return new Response("Processing error", { status: 500 });
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
