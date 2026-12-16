import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PORTAL_UNAVAILABLE, authorizePortal, parsePortalRequest } from "../../supabase/functions/create-portal-session/authorize";

const userId = "11111111-1111-4111-8111-111111111111";
const businessId = "22222222-2222-4222-8222-222222222222";
type Result = { data: unknown; error: { message: string } | null };
const stub = (result: Result) => {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  return { calls, rpc: async (fn: string, args: Record<string, unknown>) => (calls.push({ fn, args }), result) };
};
const ok = { business_id: businessId, environment: "test", provider_customer_id: "cus_SYNTHETIC" };

describe("create-portal-session request", () => {
  it("accepts only a business id and an exact environment, and ignores a submitted customer id", () => {
    expect(parsePortalRequest({ businessId, environment: "sandbox", customer: "cus_other", returnUrl: "https://x.test/a" }))
      .toEqual({ ok: true, businessId, providerEnv: "sandbox", billingEnv: "test", returnUrl: "https://x.test/a" });
    expect(parsePortalRequest({ businessId, environment: "live" })).toMatchObject({ ok: true, providerEnv: "live", billingEnv: "live" });
  });
  it("refuses malformed input instead of defaulting", () => {
    for (const body of [null, {}, { businessId: "x", environment: "sandbox" }, { businessId }, { businessId, environment: "test" }, { businessId, environment: "LIVE" }, { businessId: [businessId], environment: "live" }]) {
      expect(parsePortalRequest(body).ok).toBe(false);
    }
    expect(parsePortalRequest({ businessId, environment: "live", returnUrl: "javascript:alert(1)" })).toMatchObject({ ok: true, returnUrl: undefined });
  });
});

describe("create-portal-session authorization", () => {
  it("asks only the payer action with the verified user, business and exact environment", async () => {
    const admin = stub({ data: ok, error: null });
    expect(await authorizePortal(admin, { userId, businessId, billingEnv: "test" })).toEqual({ ok: true, customerId: "cus_SYNTHETIC" });
    expect(admin.calls).toEqual([{ fn: "billing_authorize_portal_payer_v1", args: { _user_id: userId, _business_id: businessId, _environment: "test" } }]);
  });
  it("gives one generic refusal for every database denial", async () => {
    for (const message of ["Billing portal unavailable", "billing is managed by the original payer", "permission denied"]) {
      expect(await authorizePortal(stub({ data: null, error: { message } }), { userId, businessId, billingEnv: "test" })).toEqual({ ok: false, error: PORTAL_UNAVAILABLE });
    }
  });
  it("fails closed on another business, another environment or a missing or malformed customer", async () => {
    const bad = [
      null, {}, { ...ok, business_id: "33333333-3333-4333-8333-333333333333" }, { ...ok, environment: "live" },
      { ...ok, provider_customer_id: null }, { ...ok, provider_customer_id: "" }, { ...ok, provider_customer_id: "cus_1' OR 1=1" }, { ...ok, provider_customer_id: 7 },
    ];
    for (const data of bad) {
      expect(await authorizePortal(stub({ data, error: null }), { userId, businessId, billingEnv: "test" })).toEqual({ ok: false, error: PORTAL_UNAVAILABLE });
    }
  });
});

describe("portal path source contract", () => {
  const index = readFileSync("supabase/functions/create-portal-session/index.ts", "utf8");
  const sql = readFileSync("drizzle/migrations/0039_p5_delegate_checkout_options_payer_portal.sql", "utf8");
  it("the function no longer calls the legacy owner/staff check or reads a customer from the request", () => {
    expect(index).not.toMatch(/["']billing_authorize_portal["']/);
    expect(index).toContain("customer: authz.customerId");
    expect(index).not.toMatch(/body\.customer|request\.customer/);
  });
  it("the payer rule has no owner, role or staff branch and the legacy check is not executable", () => {
    const rule = sql.slice(sql.indexOf("CREATE FUNCTION private.billing_payer_subscription"), sql.indexOf("CREATE FUNCTION public.billing_authorize_portal_payer_v1"));
    expect(rule).not.toMatch(/owner_id|has_commercial_permission|has_role|identity_holds|identity_decide|identity_flag/);
    expect(rule).toMatch(/payer_user_id IS DISTINCT FROM _user/);
    expect(rule).toMatch(/d\.environment=_env/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.billing_authorize_portal\(uuid,uuid\) FROM PUBLIC, anon, authenticated, service_role/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.billing_authorize_portal_payer_v1\(uuid,uuid,public\.billing_environment\) TO service_role;/);
  });
});
