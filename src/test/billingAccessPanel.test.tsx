import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Mock boundary: the backend client, the sign-in state, the payment-provider configuration and
// the provider-hosted checkout dialog. No provider call is made and no checkout secret exists.
const m = vi.hoisted(() => ({
  rpc: vi.fn(), invoke: vi.fn(), listFactors: vi.fn(), verify: vi.fn(),
  auth: { user: { id: "u1" } as { id: string } | null, session: { access_token: "" }, loading: false },
  configured: true,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: m.rpc, functions: { invoke: m.invoke }, auth: { mfa: { listFactors: m.listFactors, challengeAndVerify: m.verify } } },
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => m.auth }));
vi.mock("@/lib/directory/paymentsConfig", () => ({ paymentsConnected: () => m.configured }));
vi.mock("@/lib/directory/payments", () => { throw new Error("provider module must not load on the billing page"); });
vi.mock("@/components/dashboard/business/BillingCheckoutDialog", () => ({
  default: (p: { businessId: string; planCode: string; interval: string }) => <div data-testid="checkout-dialog">{`${p.businessId}|${p.planCode}|${p.interval}`}</div>,
}));

import BillingAccessPanel from "@/components/dashboard/billing/BillingAccessPanel";
import { parseDelegateCheckoutOptions, parsePayerSubscriptions } from "@/lib/directory/billingAccess";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const prices = [
  { plan_code: "premium", billing_interval: "monthly", unit_amount_cents: 2900, currency: "USD", purchasable: true },
  { plan_code: "premium", billing_interval: "annual", unit_amount_cents: 29000, currency: "USD", purchasable: false },
];
const gates = { premium: { allowed: true, reason: null }, featured: { allowed: true, reason: null } };
const options = (businesses: unknown[], enabled = true) => ({ enabled, businesses, prices, gates });
let delegate: unknown; let payer: unknown;

function mount(path = "/dashboard/billing") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><BillingAccessPanel /></MemoryRouter></QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  m.auth = { user: { id: "u1" }, session: { access_token: "" }, loading: false }; m.configured = true;
  delegate = options([{ business_id: A, business: "Synthetic Cafe", decision: "allow" }]);
  payer = { subscriptions: [] };
  m.rpc.mockImplementation(async (name: string) => ({ data: name === "billing_delegate_checkout_options_v1" ? delegate : payer, error: null }));
});

describe("billing access panel", () => {
  it("signed out: offers sign-in only and reads nothing", () => {
    m.auth = { user: null, session: { access_token: "" }, loading: false };
    mount();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/auth?redirect=%2Fdashboard%2Fbilling");
    expect(m.rpc).not.toHaveBeenCalled();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows no action while sign-in or eligibility is still loading", () => {
    m.auth = { ...m.auth, loading: true };
    mount();
    expect(screen.queryByRole("button")).toBeNull();
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("allowed delegate: explicit click re-reads the decision, then opens checkout with only business, plan and interval", async () => {
    mount();
    const row = await screen.findByRole("listitem", { name: "Synthetic Cafe" });
    expect(screen.queryByTestId("checkout-dialog")).toBeNull();
    const button = within(row).getByRole("button", { name: "Continue to secure checkout" });
    await waitFor(() => expect(button).toBeEnabled());
    const before = m.rpc.mock.calls.filter((c) => c[0] === "billing_delegate_checkout_options_v1").length;
    fireEvent.click(button);
    expect(await screen.findByTestId("checkout-dialog")).toHaveTextContent(`${A}|premium|monthly`);
    expect(m.rpc.mock.calls.filter((c) => c[0] === "billing_delegate_checkout_options_v1").length).toBeGreaterThan(before);
    expect(m.invoke).not.toHaveBeenCalled();
  });

  it("access revoked between render and click: nothing starts", async () => {
    mount();
    const button = await screen.findByRole("button", { name: "Continue to secure checkout" });
    await waitFor(() => expect(button).toBeEnabled());
    delegate = options([]);
    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Continue to secure checkout" })).toBeNull());
    expect(screen.queryByTestId("checkout-dialog")).toBeNull();
  });

  it("non-purchasable interval keeps the button disabled", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "annual" }));
    expect(screen.getByRole("button", { name: "Continue to secure checkout" })).toBeDisabled();
  });

  it("payments not connected: the button stays disabled with the reason", async () => {
    m.configured = false;
    mount();
    expect(await screen.findByRole("button", { name: "Continue to secure checkout" })).toBeDisabled();
    expect(screen.getByText("Payments are not connected for this project yet.")).toBeInTheDocument();
  });

  it("stale verification: asks for the authenticator and offers no checkout button", async () => {
    delegate = options([{ business_id: A, business: "Synthetic Cafe", decision: "assurance_required" }]);
    m.listFactors.mockResolvedValue({ data: { totp: [{ id: "f1", status: "verified" }] }, error: null });
    m.verify.mockResolvedValue({ error: null });
    mount();
    await screen.findByLabelText("Authenticator code");
    expect(screen.queryByRole("button", { name: "Continue to secure checkout" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Authenticator code"), { target: { value: "123456" } });
    delegate = options([{ business_id: A, business: "Synthetic Cafe", decision: "allow" }]);
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByRole("button", { name: "Continue to secure checkout" })).toBeInTheDocument();
    expect(m.verify).toHaveBeenCalledWith({ factorId: "f1", code: "123456" });
  });

  it("professional access off or no eligible business: no checkout surface at all", async () => {
    delegate = options([], false);
    const view = mount();
    await waitFor(() => expect(m.rpc).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(view.container.querySelector("[aria-label='Checking checkout access']")).toBeNull());
    expect(screen.queryByText("Checkout for a business you help manage")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("deep link to a business outside the caller's list, or a malformed one, shows a refusal and no action", async () => {
    for (const link of [B, "not-a-uuid"]) {
      const view = mount(`/dashboard/billing?business=${link}&plan=premium&price=1`);
      expect(await screen.findByText("This checkout link is not available for the account you are signed in with.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Continue to secure checkout" })).toBeNull();
      expect(screen.queryByTestId("checkout-dialog")).toBeNull();
      view.unmount();
    }
  });

  it("deep link to an allowed business narrows the list and still needs an explicit click", async () => {
    delegate = options([{ business_id: A, business: "Synthetic Cafe", decision: "allow" }, { business_id: B, business: "Other Shop", decision: "allow" }]);
    mount(`/dashboard/billing?business=${A}`);
    await screen.findByRole("listitem", { name: "Synthetic Cafe" });
    expect(screen.queryByRole("listitem", { name: "Other Shop" })).toBeNull();
    expect(screen.queryByTestId("checkout-dialog")).toBeNull();
  });

  it("failed or malformed eligibility read: unavailable state, no action", async () => {
    delegate = { enabled: true, businesses: [{ business_id: A, business: "X", decision: "owner" }], prices, gates };
    mount();
    expect(await screen.findByText(/could not be confirmed right now/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue to secure checkout" })).toBeNull();
  });

  it("payer: portal entry sends only the business and the subscription's own environment", async () => {
    delegate = options([], false);
    payer = { subscriptions: [{ business_id: A, business: "Synthetic Cafe", plan_code: "premium", billing_interval: "monthly", billing_status: "active", environment: "test", current_period_end: null, cancel_at_period_end: false }] };
    m.invoke.mockResolvedValue({ data: { error: "staging_disabled" }, error: { message: "503" } });
    mount();
    const button = await screen.findByRole("button", { name: "Manage billing" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(m.invoke).toHaveBeenCalledTimes(1));
    const [name, arg] = m.invoke.mock.calls[0];
    expect(name).toBe("create-portal-session");
    expect(Object.keys(arg.body).sort()).toEqual(["businessId", "environment", "returnUrl"]);
    expect(arg.body).toMatchObject({ businessId: A, environment: "sandbox" });
  });

  it("non-payer: no portal entry", async () => {
    mount();
    await screen.findByRole("listitem", { name: "Synthetic Cafe" });
    expect(screen.queryByRole("button", { name: "Manage billing" })).toBeNull();
    expect(screen.queryByText("Subscriptions you pay for")).toBeNull();
  });
});

describe("billing access envelopes", () => {
  it("rejects unknown decisions, bad ids and extra-environment values", () => {
    expect(parseDelegateCheckoutOptions(options([{ business_id: "x", business: "n", decision: "allow" }]))).toBeNull();
    expect(parseDelegateCheckoutOptions(options([{ business_id: A, business: "n", decision: "entitlement_unverified" }]))).toBeNull();
    expect(parseDelegateCheckoutOptions({ enabled: false, businesses: [{ anything: 1 }], prices: [] })).toEqual({ enabled: false, businesses: [], prices: [], gates: {} });
    expect(parsePayerSubscriptions({ subscriptions: [{ business_id: A, business: "n", plan_code: "premium", billing_interval: "monthly", billing_status: "canceled", environment: "test", current_period_end: null, cancel_at_period_end: false }] })).toBeNull();
    expect(parsePayerSubscriptions(null)).toBeNull();
  });
});
