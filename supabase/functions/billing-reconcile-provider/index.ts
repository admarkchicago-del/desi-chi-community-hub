import "../_shared/staging_guard.ts"; // STAGING-ONLY: first import, strip for portable patch
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { type StripeEnv, createStripeClient, billingEnvironment } from "../_shared/stripe.ts";

/**
 * Provider-side reconciliation (read-only).
 *
 * The local reconciliation RPC can only see what Desi Herald already knows.
 * The billing drift that actually hurt us was the opposite shape: a real
 * subscription living at the provider while the local row was missing or
 * stale because a webhook failed. This function reads the provider's
 * subscription list and diffs it against local billing state. It never
 * writes — staff decide what to do with the findings.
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

const iso = (s?: number | null) => (s ? new Date(s * 1000).toISOString() : null);
const LIVE = ["trialing", "active", "past_due", "grace"];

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

    // Staff-only: this exposes provider billing state across every business.
    const { data: permitted, error: permError } = await admin.rpc("has_commercial_permission", {
      _user_id: userData.user.id,
      _permission: "view_directory_billing",
    });
    if (permError) return json({ error: permError.message }, 403);
    if (!permitted) return json({ error: "not authorized" }, 403);

    const body = await req.json().catch(() => ({}));
    const environment: StripeEnv = body.environment === "live" ? "live" : "sandbox";
    const stripe = createStripeClient(environment);

    const { data: localRows, error: localError } = await admin
      .from("directory_subscriptions")
      .select("provider_subscription_id, business_id, plan_code, billing_interval, billing_status, provider_customer_id, provider_price_id, current_period_end")
      .eq("environment", billingEnvironment(environment));
    if (localError) return json({ error: localError.message }, 500);

    const local = new Map((localRows ?? []).map((r: any) => [r.provider_subscription_id, r]));
    const seen = new Set<string>();
    const findings: any[] = [];

    const list = await stripe.subscriptions.list({ limit: 100, status: "all" });
    for (const sub of list.data) {
      seen.add(sub.id);
      const item = (sub as any).items?.data?.[0];
      const md = (sub.metadata ?? {}) as Record<string, string>;
      const providerStatus = mapStatus(sub.status);
      const row = local.get(sub.id);

      if (!row) {
        // Only a live provider subscription is a real gap; historical test
        // subscriptions that never provisioned anything are noise.
        if (LIVE.includes(providerStatus)) {
          findings.push({
            issue: "missing_local_subscription",
            provider_subscription_id: sub.id,
            business_id: md.businessId ?? null,
            detail: `Provider subscription is ${sub.status} but no local record exists`,
            provider_status: providerStatus,
          });
        }
        continue;
      }

      if (row.billing_status !== providerStatus) {
        findings.push({
          issue: "status_mismatch",
          provider_subscription_id: sub.id,
          business_id: row.business_id,
          detail: `provider=${providerStatus} local=${row.billing_status}`,
          provider_status: providerStatus,
        });
      }
      if (md.businessId && md.businessId !== row.business_id) {
        findings.push({
          issue: "business_mismatch",
          provider_subscription_id: sub.id,
          business_id: row.business_id,
          detail: `provider business=${md.businessId} local business=${row.business_id}`,
          provider_status: providerStatus,
        });
      }
      const providerCustomer = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
      if (providerCustomer && row.provider_customer_id && providerCustomer !== row.provider_customer_id) {
        findings.push({
          issue: "payer_mismatch",
          provider_subscription_id: sub.id,
          business_id: row.business_id,
          detail: `provider customer=${providerCustomer} local=${row.provider_customer_id}`,
          provider_status: providerStatus,
        });
      }
      const providerPrice = item?.price?.lookup_key ?? item?.price?.id ?? null;
      if (providerPrice && row.provider_price_id && providerPrice !== row.provider_price_id) {
        findings.push({
          issue: "price_mismatch",
          provider_subscription_id: sub.id,
          business_id: row.business_id,
          detail: `provider price=${providerPrice} local=${row.provider_price_id}`,
          provider_status: providerStatus,
        });
      }
      const providerEnd = iso(item?.current_period_end ?? (sub as any).current_period_end);
      if (providerEnd && row.current_period_end) {
        const drift = Math.abs(new Date(providerEnd).getTime() - new Date(row.current_period_end).getTime());
        if (drift > 60 * 60 * 1000) {
          findings.push({
            issue: "period_mismatch",
            provider_subscription_id: sub.id,
            business_id: row.business_id,
            detail: `provider period end=${providerEnd} local=${row.current_period_end}`,
            provider_status: providerStatus,
          });
        }
      }
    }

    // Local rows still marked live that the provider no longer lists at all.
    for (const row of localRows ?? []) {
      if (!seen.has(row.provider_subscription_id) && LIVE.includes(row.billing_status)) {
        findings.push({
          issue: "orphan_local_subscription",
          provider_subscription_id: row.provider_subscription_id,
          business_id: row.business_id,
          detail: `Local record is ${row.billing_status} but the provider does not list this subscription`,
          provider_status: null,
        });
      }
    }

    return json({
      environment: billingEnvironment(environment),
      provider_subscriptions: list.data.length,
      local_subscriptions: (localRows ?? []).length,
      clean: findings.length === 0,
      findings,
    });
  } catch (e) {
    console.error("billing-reconcile-provider error", e);
    return json({ error: (e as Error).message ?? "Reconciliation failed" }, 400);
  }
});
