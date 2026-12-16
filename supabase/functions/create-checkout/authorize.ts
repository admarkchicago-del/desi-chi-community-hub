// Checkout authorization for create-checkout.
// No provider calls and no Deno/npm imports here: clients are injected so the exact
// decision logic can be exercised with stubs while the staging guard keeps the
// function itself disabled.

// deno-lint-ignore no-explicit-any
type Any = any;
export interface RpcClient {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: Any; error: { message: string } | null }>;
}
export interface CheckoutRequest {
  userId: string;
  businessId: string;
  planCode: string;
  interval: string;
  environment: "test" | "live";
}

export type CheckoutAuthorization =
  | { ok: true; path: "owner" | "delegated"; providerPriceId: string }
  | { ok: false; error: string };

/** Exact refusal raised by the native owner/staff check in billing_authorize_checkout. */
export const NATIVE_NOT_AUTHORIZED = "not authorized for this business";

/**
 * 1. Native owner/staff path, unchanged: service-only billing_authorize_checkout with the
 *    verified user id.
 * 2. Only when that path refuses the caller as neither owner nor staff, ask the delegated
 *    current-caller RPC under the caller's own bearer. The database derives the user from
 *    the session (auth.uid()), requires the business billing role, checkout eligibility and
 *    fresh MFA, and re-runs the same native plan/price/environment validation. No user id,
 *    role flag or price is supplied by this function.
 */
export async function authorizeCheckout(
  admin: RpcClient,
  asCaller: () => RpcClient,
  r: CheckoutRequest,
): Promise<CheckoutAuthorization> {
  const native = await admin.rpc("billing_authorize_checkout", {
    _user_id: r.userId,
    _business_id: r.businessId,
    _plan_code: r.planCode,
    _billing_interval: r.interval,
    _environment: r.environment,
  });
  if (!native.error) {
    const id = native.data?.provider_price_id;
    return typeof id === "string" && id ? { ok: true, path: "owner", providerPriceId: id } : { ok: false, error: "Checkout unavailable" };
  }
  if (native.error.message !== NATIVE_NOT_AUTHORIZED) return { ok: false, error: native.error.message };

  const delegated = await asCaller().rpc("billing_authorize_checkout_delegated_v1", {
    _business_id: r.businessId,
    _plan_code: r.planCode,
    _billing_interval: r.interval,
    _environment: r.environment,
  });
  if (delegated.error) return { ok: false, error: NATIVE_NOT_AUTHORIZED };
  const d = delegated.data;
  if (
    !d || typeof d.provider_price_id !== "string" || !d.provider_price_id ||
    d.business_id !== r.businessId || d.plan_code !== r.planCode ||
    d.billing_interval !== r.interval || d.environment !== r.environment
  ) {
    return { ok: false, error: NATIVE_NOT_AUTHORIZED };
  }
  return { ok: true, path: "delegated", providerPriceId: d.provider_price_id };
}

