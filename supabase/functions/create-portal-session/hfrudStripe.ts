// STAGING-ONLY: direct Stripe transport for this portal and its offline verifier.
import Stripe from "https://esm.sh/stripe@23.1.0";
import {
  HFRUD_PORTAL_KEY_ENV,
  requireHfRuDRestrictedKey,
  requireStagingPortalBackend,
} from "./hfrudPortal.ts";

export function createHfRuDStripeClient() {
  requireStagingPortalBackend(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_PROJECT_ID"));
  return new Stripe(requireHfRuDRestrictedKey(Deno.env.get(HFRUD_PORTAL_KEY_ENV)), {
    apiVersion: "2026-10-28.endive",
    host: "api.stripe.com",
    protocol: "https",
    httpClient: Stripe.createFetchHttpClient((input, init) => fetch(input, {
      ...init,
      redirect: "error",
    })),
    timeout: 5_000,
    maxNetworkRetries: 0,
  });
}
