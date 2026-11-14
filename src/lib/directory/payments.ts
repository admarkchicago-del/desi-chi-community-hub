import { loadStripe, type Stripe } from "@stripe/stripe-js";

/**
 * Payment provider client (D8B).
 *
 * The environment is derived from the publishable token prefix — never
 * defaulted to live. A missing token is a configuration error, not a reason
 * to route real money through an unconfigured project.
 */
export type PaymentsEnv = "sandbox" | "live";

const clientToken = import.meta.env.VITE_PAYMENTS_CLIENT_TOKEN as string | undefined;

export function paymentsConfigured(): boolean {
  return !!clientToken && (clientToken.startsWith("pk_test_") || clientToken.startsWith("pk_live_"));
}

export function getPaymentsEnvironment(): PaymentsEnv {
  if (clientToken?.startsWith("pk_test_")) return "sandbox";
  if (clientToken?.startsWith("pk_live_")) return "live";
  throw new Error(
    "Payments are not configured for this build. Complete provider go-live to enable checkout.",
  );
}

let stripePromise: Promise<Stripe | null> | null = null;

export function getStripe(): Promise<Stripe | null> {
  if (!stripePromise) {
    getPaymentsEnvironment();
    stripePromise = loadStripe(clientToken as string);
  }
  return stripePromise;
}
