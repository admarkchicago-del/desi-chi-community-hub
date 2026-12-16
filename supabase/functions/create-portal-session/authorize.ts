// Billing-portal request parsing and authorization for create-portal-session.
// No provider calls and no Deno/npm imports here: the client is injected so the exact
// decision logic can be exercised with stubs while the staging guard keeps the
// function itself disabled.

// deno-lint-ignore no-explicit-any
type Any = any;
export interface RpcClient {
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: Any; error: { message: string } | null }>;
}

export type ProviderEnv = "sandbox" | "live";
export type BillingEnv = "test" | "live";

/** One refusal for every non-payer, so nothing reveals whether a payer or customer exists. */
export const PORTAL_UNAVAILABLE = "Billing portal unavailable";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CUSTOMER = /^[A-Za-z0-9_]{1,255}$/;

export type PortalRequest =
  | { ok: true; businessId: string; providerEnv: ProviderEnv; billingEnv: BillingEnv; returnUrl?: string }
  | { ok: false; error: string };

/** Malformed input is refused; the environment is never defaulted and no customer id is read. */
export function parsePortalRequest(body: unknown): PortalRequest {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (typeof b.businessId !== "string" || !UUID.test(b.businessId)) return { ok: false, error: "Invalid business" };
  if (b.environment !== "sandbox" && b.environment !== "live") return { ok: false, error: "Invalid environment" };
  const returnUrl = typeof b.returnUrl === "string" && /^https?:\/\//.test(b.returnUrl) ? b.returnUrl : undefined;
  return {
    ok: true,
    businessId: b.businessId,
    providerEnv: b.environment,
    billingEnv: b.environment === "live" ? "live" : "test",
    returnUrl,
  };
}

export type PortalAuthorization = { ok: true; customerId: string } | { ok: false; error: string };

/**
 * Service-only database decision: the verified caller must be the recorded original payer of
 * the single current subscription of this business in this exact environment, with a matching
 * customer record. Ownership, roles, staff permissions and submitted customer ids confer
 * nothing. The customer id returned here never leaves the function.
 */
export async function authorizePortal(
  admin: RpcClient,
  r: { userId: string; businessId: string; billingEnv: BillingEnv },
): Promise<PortalAuthorization> {
  const res = await admin.rpc("billing_authorize_portal_payer_v1", {
    _user_id: r.userId,
    _business_id: r.businessId,
    _environment: r.billingEnv,
  });
  const d = res.data;
  if (
    res.error || !d || d.business_id !== r.businessId || d.environment !== r.billingEnv ||
    typeof d.provider_customer_id !== "string" || !CUSTOMER.test(d.provider_customer_id)
  ) {
    return { ok: false, error: PORTAL_UNAVAILABLE };
  }
  return { ok: true, customerId: d.provider_customer_id };
}
