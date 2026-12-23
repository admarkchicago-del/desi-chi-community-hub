import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PORTAL_UNAVAILABLE, authorizePortal, parsePortalRequest } from "../../supabase/functions/create-portal-session/authorize";
import {
  createHfRuDPortalSession,
  requireHfRuDRestrictedKey,
  requireStagingPortalBackend,
  verifyHfRuDPortalConnection,
} from "../../supabase/functions/create-portal-session/hfrudPortal";

const userId = "11111111-1111-4111-8111-111111111111";
const businessId = "22222222-2222-4222-8222-222222222222";
type Result = { data: unknown; error: { message: string } | null };
const stub = (result: Result) => {
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  return { calls, rpc: async (fn: string, args: Record<string, unknown>) => (calls.push({ fn, args }), result) };
};
const ok = { business_id: businessId, environment: "test", provider_customer_id: "cus_SYNTHETIC" };

describe("create-portal-session request", () => {
  it("accepts a business id and exact environment while ignoring the submitted customer and return URL", () => {
    expect(parsePortalRequest({ businessId, environment: "sandbox", customer: "cus_other", returnUrl: "https://x.test/a" }))
      .toEqual({ ok: true, businessId, providerEnv: "sandbox", billingEnv: "test" });
    expect(parsePortalRequest({ businessId, environment: "live" })).toMatchObject({ ok: true, providerEnv: "live", billingEnv: "live" });
  });
  it("refuses malformed input instead of defaulting", () => {
    for (const body of [null, {}, { businessId: "x", environment: "sandbox" }, { businessId }, { businessId, environment: "test" }, { businessId, environment: "LIVE" }, { businessId: [businessId], environment: "live" }]) {
      expect(parsePortalRequest(body).ok).toBe(false);
    }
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
    expect(index).not.toContain("returnUrl");
  });
  it("keeps the staging guard first and reaches direct Stripe only after payer authorization", () => {
    expect(index).toMatch(/^import "\.\.\/_shared\/staging_guard\.ts";/);
    expect(index).not.toContain("../_shared/stripe.ts");
    expect(index.indexOf("if (!authz.ok)")).toBeLessThan(index.indexOf("createHfRuDPortalSession(createHfRuDStripeClient()"));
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

const hfrudAccount = "acct_1UnJu1FGSdCHfRuD";
const hfrudConfiguration = "bpc_1Ups76FGSdCHfRuDtq0NucNS";
const returnUrl = "https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app/dashboard/billing";
const configuration = {
  id: hfrudConfiguration,
  active: true,
  is_default: true,
  livemode: false,
  login_page: { enabled: false },
  features: {
    customer_update: { enabled: false },
    payment_method_update: { enabled: false },
    subscription_cancel: { enabled: false },
    subscription_update: { enabled: false },
    subscription_pause: { enabled: false },
  },
};
const session = {
  customer: "cus_SYNTHETIC",
  configuration: hfrudConfiguration,
  livemode: false,
  url: "https://billing.stripe.com/p/session?secret=synthetic",
};
const { subscription_pause: _pause, ...featuresWithoutPause } = configuration.features;
const configurationWithoutPause = { ...configuration, features: featuresWithoutPause };

function stripeStub(options: {
  account?: string;
  configurations?: Array<typeof configuration | typeof configurationWithoutPause>;
  hasMore?: boolean;
  session?: typeof session;
} = {}) {
  const calls: Array<[string, unknown?]> = [];
  return {
    calls,
    accounts: {
      async retrieveCurrent() {
        calls.push(["account"]);
        return { id: options.account ?? hfrudAccount };
      },
    },
    billingPortal: {
      configurations: {
        async list(params: { active: boolean; is_default: boolean; limit: number }) {
          calls.push(["configurations", params]);
          return { data: options.configurations ?? [configuration], has_more: options.hasMore ?? false };
        },
      },
      sessions: {
        async create(params: { customer: string; configuration: string; return_url: string }) {
          calls.push(["create", params]);
          return options.session ?? session;
        },
      },
    },
  };
}

describe("direct staging Stripe portal", () => {
  it("requires the staging backend and a restricted test key", () => {
    const stagingRef = "aixgvkpakcwjudcrofxb";
    const backend = `https://${stagingRef}.supabase.co`;
    expect(requireStagingPortalBackend(backend, stagingRef)).toBe(backend);
    expect(requireStagingPortalBackend("https://c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud/", undefined)).toContain(".lovable.cloud");
    expect(() => requireStagingPortalBackend(backend, "another_project")).toThrow("staging_backend_mismatch");
    for (const invalid of [undefined, "https://pkbokygwszmmjczwkkcf.supabase.co", `${backend}/functions`, `${backend}.example.com`]) {
      expect(() => requireStagingPortalBackend(invalid, undefined)).toThrow("staging_backend_mismatch");
    }
    expect(requireHfRuDRestrictedKey("rk_test_synthetic")).toBe("rk_test_synthetic");
    for (const invalid of [undefined, "sk_test_synthetic", "rk_live_synthetic", "rk_test_", "rk_test_bad key"]) {
      expect(() => requireHfRuDRestrictedKey(invalid)).toThrow("restricted_test_key_required");
    }
  });

  it("verifies only the current account and the exact active sandbox default", async () => {
    const stripe = stripeStub();
    await expect(verifyHfRuDPortalConnection(stripe)).resolves.toEqual({
      accountId: hfrudAccount,
      configurationId: hfrudConfiguration,
      livemode: false,
    });
    expect(stripe.calls).toEqual([
      ["account"],
      ["configurations", { active: true, is_default: true, limit: 2 }],
    ]);
  });

  it("never creates a session on another account or with an unsafe or changed configuration", async () => {
    const wrongAccount = stripeStub({ account: "acct_wrong" });
    await expect(createHfRuDPortalSession(wrongAccount, { customer: session.customer }))
      .rejects.toThrow("stripe_account_mismatch");
    expect(wrongAccount.calls).toEqual([["account"]]);

    for (const options of [
      { configurations: [] },
      { configurations: [configuration, configuration] },
      { hasMore: true },
      { configurations: [{ ...configuration, id: "bpc_wrong" }] },
      { configurations: [{ ...configuration, active: false }] },
      { configurations: [{ ...configuration, is_default: false }] },
      { configurations: [{ ...configuration, livemode: true }] },
      { configurations: [{ ...configuration, login_page: { enabled: true } }] },
      { configurations: [{ ...configuration, features: { ...configuration.features, subscription_pause: { enabled: true } } }] },
      { configurations: [configurationWithoutPause] },
    ]) {
      const stripe = stripeStub(options);
      await expect(createHfRuDPortalSession(stripe, { customer: session.customer }))
        .rejects.toThrow("portal_configuration_mismatch");
      expect(stripe.calls.map(([call]) => call)).toEqual(["account", "configurations"]);
    }
  });

  it("uses the fixed return URL for authorized requests from both dashboard callers", async () => {
    for (const browserUrl of [
      `${returnUrl}?business=${businessId}`,
      new URL("/dashboard/businesses", returnUrl).href,
      "https://example.test/untrusted",
    ]) {
      const request = parsePortalRequest({ businessId, environment: "sandbox", returnUrl: browserUrl });
      if (!request.ok) throw new Error("Expected a valid browser request");
      const authz = await authorizePortal(stub({ data: ok, error: null }), {
        userId,
        businessId: request.businessId,
        billingEnv: request.billingEnv,
      });
      if (!authz.ok) throw new Error("Expected the recorded payer");
      const stripe = stripeStub();
      await expect(createHfRuDPortalSession(stripe, { customer: authz.customerId })).resolves.toBe(session.url);
      expect(stripe.calls).toEqual([
        ["account"],
        ["configurations", { active: true, is_default: true, limit: 2 }],
        ["create", { customer: session.customer, configuration: hfrudConfiguration, return_url: returnUrl }],
      ]);
    }
  });

  it("discards a mismatched session or a URL outside the Stripe portal", async () => {
    for (const bad of [
      { ...session, customer: "cus_wrong" },
      { ...session, configuration: "bpc_wrong" },
      { ...session, livemode: true },
      { ...session, url: "https://billing.stripe.com.example.test/p/session" },
      { ...session, url: "https://billing.stripe.com/p/login" },
    ]) {
      await expect(createHfRuDPortalSession(stripeStub({ session: bad }), { customer: session.customer }))
        .rejects.toThrow("Unexpected staging portal session");
    }
  });

  it("reports only a fixed failure code when Stripe rejects a verifier read", async () => {
    const stripe = stripeStub();
    stripe.accounts.retrieveCurrent = async () => { throw new Error("private provider details"); };
    await expect(verifyHfRuDPortalConnection(stripe)).rejects.toThrow(/^stripe_account_read_failed$/);
  });
});
