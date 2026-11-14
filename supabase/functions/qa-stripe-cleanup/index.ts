import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
// TEMPORARY QA utility — inspects and cancels test-mode Stripe subscriptions
// for a QA business so orphaned money paths can be cleaned up and the
// cancellation lifecycle can be exercised. Deleted after the D8 run.
import { createStripeClient } from "../_shared/stripe.ts";

Deno.serve(async (req) => {
  const { token, businessId, cancel, subscriptionId, atPeriodEnd } = await req.json().catch(() => ({}));
  if (token !== Deno.env.get("QA_RESET_TOKEN")) return new Response("forbidden", { status: 403 });

  const stripe = createStripeClient("sandbox");

  if (cancel && subscriptionId) {
    const sub = atPeriodEnd
      ? await stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true })
      : await stripe.subscriptions.cancel(subscriptionId);
    return new Response(JSON.stringify({ id: sub.id, status: sub.status, cancel_at_period_end: sub.cancel_at_period_end }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  const found = await stripe.subscriptions.search({
    query: `metadata['businessId']:'${businessId}'`,
    limit: 20,
  });
  return new Response(
    JSON.stringify(
      found.data.map((s: any) => ({
        id: s.id,
        status: s.status,
        cancel_at_period_end: s.cancel_at_period_end,
        plan: s.metadata?.planCode,
        interval: s.metadata?.billingInterval,
      })),
    ),
    { headers: { "Content-Type": "application/json" } },
  );
});
