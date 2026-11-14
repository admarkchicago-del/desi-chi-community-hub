/**
 * Desi Herald — Directory billing (D8), presentation layer only.
 *
 * Authority model:
 *   Payment provider  → billing state (customer, invoice, subscription status)
 *   Desi Herald (D7)  → effective plan, entitlements, Featured, access control
 *
 * Nothing in this file grants access. Product access is always resolved by the
 * D7 entitlement engine (`get_effective_business_entitlements`). Billing state
 * is provisioned into D7 server-side; the UI only explains it.
 */

export type BillingInterval = "monthly" | "annual";

export type BillingState =
  | "incomplete" | "trialing" | "active" | "past_due"
  | "grace" | "unpaid" | "canceled" | "expired";

export type CommercialSource =
  | "free_default" | "stripe_subscription" | "manual_comp"
  | "temporary_override" | "promotion";

export interface DirectorySubscriptionView {
  billing_status: BillingState;
  plan_code: string;
  billing_interval: BillingInterval;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  canceled_at: string | null;
  grace_until: string | null;
  environment: "test" | "live";
  is_payer: boolean;
}

export interface BillingPriceView {
  plan_code: string;
  billing_interval: BillingInterval;
  unit_amount_cents: number;
  currency: string;
  /** True only when a real provider price exists AND the plan is sellable. */
  purchasable: boolean;
}

export interface BusinessBillingState {
  business_id: string;
  effective_plan: string;
  plan_source: CommercialSource;
  verified: boolean;
  has_subscription: boolean;
  subscription: DirectorySubscriptionView | null;
  prices: BillingPriceView[];
}

/** Owner-safe copy for each billing state. Never exposes provider internals. */
export const BILLING_STATE_COPY: Record<BillingState, { label: string; tone: "ok" | "warn" | "bad" | "muted"; detail: string }> = {
  incomplete: { label: "Awaiting payment", tone: "warn", detail: "Checkout was started but payment has not completed yet." },
  trialing:   { label: "Trial", tone: "ok", detail: "You are in a trial period." },
  active:     { label: "Active", tone: "ok", detail: "Your subscription is active and renews automatically." },
  past_due:   { label: "Payment failed", tone: "warn", detail: "The last payment did not go through. Update your payment method to keep Premium." },
  grace:      { label: "Grace period", tone: "warn", detail: "Premium is temporarily still active while the payment issue is resolved." },
  unpaid:     { label: "Unpaid", tone: "bad", detail: "Repeated payment attempts failed. Premium access will end." },
  canceled:   { label: "Cancelled", tone: "muted", detail: "This subscription has been cancelled." },
  expired:    { label: "Ended", tone: "muted", detail: "Paid access has ended. Your free listing stays published." },
};

export const SOURCE_LABELS: Record<CommercialSource, string> = {
  free_default: "Free listing",
  stripe_subscription: "Paid subscription",
  manual_comp: "Complimentary (granted by Desi Herald)",
  temporary_override: "Temporary staff override",
  promotion: "Promotion",
};

/**
 * Approved commercial policy for D8. Documented here so no component invents
 * behaviour, and so support can quote it verbatim.
 */
export const BILLING_POLICY = {
  /** Approved 2026-08: Premium is $29/month or $290/year (USD). */
  pricing: "Premium — $29 / month or $290 / year (USD).",
  /** Approved: downgrades and cancellations take effect at period end. */
  downgrade: "at_period_end" as const,
  downgradeCopy:
    "Cancellations and downgrades take effect at the end of the period you have already paid for. You keep Premium until then.",
  /** Approved: 15 days of grace after a failed payment. */
  graceDays: 15,
  graceCopy:
    "If a payment fails, Premium stays active for 15 more days while you update your payment details. Your listing is never unpublished because of a billing problem.",
  /** Proration: NOT enabled pending business approval. Documented deliberately. */
  proration: "pending_approval" as const,
  prorationCopy:
    "Mid-cycle proration behaviour is not enabled. Interval changes (monthly ↔ annual) are scheduled at period end until a proration policy is approved.",
  trials: "Trials are not enabled.",
  coupons:
    "Discount codes may reduce price only. A discounted Premium is still exactly Premium — codes never grant extra capabilities.",
} as const;

export function formatMoney(cents: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);
}

export function intervalLabel(i: BillingInterval): string {
  return i === "annual" ? "per year" : "per month";
}

export function fmtDate(d?: string | null): string | null {
  return d ? new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : null;
}

/** True when the owner should be nudged to fix something in billing. */
export function needsAttention(s: DirectorySubscriptionView | null | undefined): boolean {
  return !!s && ["past_due", "grace", "unpaid", "incomplete"].includes(s.billing_status);
}
