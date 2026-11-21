import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AssuranceProbe from "@/pages/staging/AssuranceProbe";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), invoke: vi.fn() }));
vi.mock("@/lib/staging/environment", () => ({ isStagingCopy: () => true, configuredBackendError: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: mocks.getUser }, rpc: mocks.rpc, functions: { invoke: mocks.invoke },
} }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe("retained staging assurance page (mock only)", () => {
  it("does not make automatic auth, RPC or function calls on mount", () => {
    render(<AssuranceProbe />);
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("runs only the five fixed read/denial calls on user click, never an Edge mutation", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "4d9375f8-35de-45cd-acc0-137868397de4" } } });
    mocks.rpc.mockImplementation(async (name: string) => name === "account_security_summary_v1"
      ? { data: { fresh_mfa: false }, error: null }
      : { data: null, error: { code: "42501" } });
    render(<AssuranceProbe />);
    fireEvent.click(screen.getByRole("button", { name: "Run check" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(5));
    expect(mocks.rpc.mock.calls).toEqual([
      ["account_security_summary_v1"], ["account_security_require_v1"],
      ["account_security_approve_v1", { _action: "jobs_renew", _target: {} }],
      ["account_security_consume_v1", { _action: "jobs_renew", _target: {} }],
      ["account_security_approve_v1", { _action: "staging_probe_unmapped_action", _target: {} }],
    ]);
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
});