/**
 * Caller-scoped billing access envelopes (delegate checkout + original-payer portal).
 *
 * Both lists come from current-caller database functions. Nothing here grants access: the
 * server decides again at checkout and at portal time. Parsing is strict so an unexpected
 * shape renders as "unavailable" rather than as an action.
 */
import type { BillingInterval, BillingPriceView, BillingState } from "@/lib/directory/billing";

export type DelegateDecision = "allow" | "assurance_required";
export type SellablePlan = "premium" | "featured";

export interface DelegateBusiness { business_id: string; business: string; decision: DelegateDecision }
export interface CheckoutGate { allowed: boolean; reason: string | null }
export interface DelegateCheckoutOptions {
  enabled: boolean;
  businesses: DelegateBusiness[];
  prices: BillingPriceView[];
  gates: Partial<Record<SellablePlan, CheckoutGate>>;
}

export interface PayerSubscription {
  business_id: string;
  business: string;
  plan_code: string;
  billing_interval: BillingInterval;
  billing_status: BillingState;
  environment: "test" | "live";
  current_period_end: string | null;
  cancel_at_period_end: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const INTERVALS = ["monthly", "annual"];
const PLANS = ["premium", "featured"];
const PAYER_STATES = ["trialing", "active", "past_due", "grace", "unpaid"];

function parseGate(v: unknown): CheckoutGate | undefined {
  if (!obj(v) || typeof v.allowed !== "boolean") return undefined;
  return { allowed: v.allowed, reason: typeof v.reason === "string" ? v.reason : null };
}

export function parseDelegateCheckoutOptions(v: unknown): DelegateCheckoutOptions | null {
  if (!obj(v) || typeof v.enabled !== "boolean" || !Array.isArray(v.businesses) || !Array.isArray(v.prices)) return null;
  if (!v.enabled) return { enabled: false, businesses: [], prices: [], gates: {} };
  const businesses: DelegateBusiness[] = [];
  for (const b of v.businesses) {
    if (!obj(b) || !isUuid(b.business_id) || typeof b.business !== "string") return null;
    if (b.decision !== "allow" && b.decision !== "assurance_required") return null;
    businesses.push({ business_id: b.business_id, business: b.business, decision: b.decision });
  }
  const prices: BillingPriceView[] = [];
  for (const p of v.prices) {
    if (
      !obj(p) || !PLANS.includes(p.plan_code as string) || !INTERVALS.includes(p.billing_interval as string) ||
      typeof p.unit_amount_cents !== "number" || !Number.isInteger(p.unit_amount_cents) || p.unit_amount_cents < 0 ||
      typeof p.currency !== "string" || typeof p.purchasable !== "boolean"
    ) return null;
    prices.push({
      plan_code: p.plan_code as string, billing_interval: p.billing_interval as BillingInterval,
      unit_amount_cents: p.unit_amount_cents, currency: p.currency, purchasable: p.purchasable,
    });
  }
  const g = obj(v.gates) ? v.gates : {};
  return { enabled: true, businesses, prices, gates: { premium: parseGate(g.premium), featured: parseGate(g.featured) } };
}

export function parsePayerSubscriptions(v: unknown): PayerSubscription[] | null {
  if (!obj(v) || !Array.isArray(v.subscriptions)) return null;
  const out: PayerSubscription[] = [];
  for (const s of v.subscriptions) {
    if (
      !obj(s) || !isUuid(s.business_id) || typeof s.business !== "string" || typeof s.plan_code !== "string" ||
      !INTERVALS.includes(s.billing_interval as string) || !PAYER_STATES.includes(s.billing_status as string) ||
      (s.environment !== "test" && s.environment !== "live") || typeof s.cancel_at_period_end !== "boolean" ||
      !(s.current_period_end === null || typeof s.current_period_end === "string")
    ) return null;
    out.push(s as unknown as PayerSubscription);
  }
  return out;
}

/** A plan can be offered only when the server price is purchasable and the launch gate allows it. */
export function offer(o: DelegateCheckoutOptions, plan: SellablePlan, interval: BillingInterval) {
  const price = o.prices.find((p) => p.plan_code === plan && p.billing_interval === interval);
  const gate = o.gates[plan];
  const available = !!price?.purchasable && gate?.allowed === true;
  const reason = available ? null : gate && !gate.allowed && gate.reason ? gate.reason : "Not open for purchase right now.";
  return { price, available, reason };
}
