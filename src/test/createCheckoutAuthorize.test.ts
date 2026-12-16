import { describe, expect, it } from "vitest";
import {
  NATIVE_NOT_AUTHORIZED,
  authorizeCheckout,
  findReusableSession,
  type CheckoutRequest,
} from "../../supabase/functions/create-checkout/authorize";

const req: CheckoutRequest = {
  userId: "11111111-1111-4111-8111-111111111111",
  businessId: "22222222-2222-4222-8222-222222222222",
  planCode: "premium",
  interval: "monthly",
  environment: "test",
};
type Result = { data: unknown; error: { message: string } | null };
const rpcStub = (result: Result) => {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  return { calls, rpc: async (fn: string, args: Record<string, unknown>) => (calls.push({ fn, args }), result) };
};
const delegatedOk = { business_id: req.businessId, plan_code: "premium", billing_interval: "monthly", environment: "test", provider_price_id: "price_delegate" };

describe("create-checkout authorization", () => {
  it("keeps the native owner path and never asks the delegated action", async () => {
    const admin = rpcStub({ data: { provider_price_id: "price_owner" }, error: null });
    const caller = rpcStub({ data: delegatedOk, error: null });
    expect(await authorizeCheckout(admin, () => caller, req)).toEqual({ ok: true, path: "owner", providerPriceId: "price_owner" });
    expect(admin.calls[0].args._user_id).toBe(req.userId);
    expect(caller.calls).toHaveLength(0);
  });

  it("returns native validation errors without trying the delegated action", async () => {
    const admin = rpcStub({ data: null, error: { message: "plan is not sellable" } });
    const caller = rpcStub({ data: delegatedOk, error: null });
    expect(await authorizeCheckout(admin, () => caller, req)).toEqual({ ok: false, error: "plan is not sellable" });
    expect(caller.calls).toHaveLength(0);
  });

  it("allows a delegate only through the caller-session action, sending no user id, role or price", async () => {
    const admin = rpcStub({ data: null, error: { message: NATIVE_NOT_AUTHORIZED } });
    const caller = rpcStub({ data: delegatedOk, error: null });
    expect(await authorizeCheckout(admin, () => caller, req)).toEqual({ ok: true, path: "delegated", providerPriceId: "price_delegate" });
    expect(caller.calls[0].fn).toBe("billing_authorize_checkout_delegated_v1");
    expect(Object.keys(caller.calls[0].args).sort()).toEqual(["_billing_interval", "_business_id", "_environment", "_plan_code"]);
  });

  it("denies when the delegated action refuses", async () => {
    const admin = rpcStub({ data: null, error: { message: NATIVE_NOT_AUTHORIZED } });
    const caller = rpcStub({ data: null, error: { message: "Not permitted: entitlement_unverified" } });
    expect(await authorizeCheckout(admin, () => caller, req)).toEqual({ ok: false, error: NATIVE_NOT_AUTHORIZED });
  });

  it.each([
    ["another business", { ...delegatedOk, business_id: "33333333-3333-4333-8333-333333333333" }],
    ["another plan", { ...delegatedOk, plan_code: "featured" }],
    ["another interval", { ...delegatedOk, billing_interval: "annual" }],
    ["another environment", { ...delegatedOk, environment: "live" }],
    ["a missing price", { ...delegatedOk, provider_price_id: null }],
    ["an empty answer", null],
  ])("denies a delegated answer for %s", async (_label, data) => {
    const admin = rpcStub({ data: null, error: { message: NATIVE_NOT_AUTHORIZED } });
    expect(await authorizeCheckout(admin, () => rpcStub({ data, error: null }), req)).toEqual({ ok: false, error: NATIVE_NOT_AUTHORIZED });
  });
});

describe("open checkout session reuse", () => {
  it("is limited to the same payer, environment, business, plan and interval", async () => {
    const filters: Array<[string, string, unknown]> = [];
    const q: Record<string, (...a: unknown[]) => unknown> = {};
    for (const m of ["select", "order"]) q[m] = () => q;
    for (const m of ["eq", "gt"]) q[m] = (col, val) => (filters.push([m, col as string, val]), q);
    q.limit = async () => ({ data: [{ id: "s1", provider_session_id: "cs_1" }] });
    const row = await findReusableSession({ from: () => q }, req, "2026-12-15T16:00:00.000Z");
    expect(row).toEqual({ id: "s1", provider_session_id: "cs_1" });
    expect(filters).toEqual(expect.arrayContaining([
      ["eq", "user_id", req.userId],
      ["eq", "environment", "test"],
      ["eq", "business_id", req.businessId],
      ["eq", "plan_code", "premium"],
      ["eq", "billing_interval", "monthly"],
      ["eq", "status", "open"],
      ["gt", "expires_at", "2026-12-15T16:00:00.000Z"],
    ]));
  });
});
