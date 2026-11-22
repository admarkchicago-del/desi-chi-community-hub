import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AssuranceProbe from "@/pages/staging/AssuranceProbe";
import { M5_PREVIEW_ORIGIN, M5_DECISION_ARGS } from "@/lib/staging/m5ReadProbe";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), invoke: vi.fn() }));
vi.mock("@/lib/staging/environment", () => ({ isStagingCopy: () => true, configuredBackendError: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: mocks.getUser }, rpc: mocks.rpc, functions: { invoke: mocks.invoke },
} }));
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); });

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
  it("runs M5 only on its separate click with the fixed read-only call list", async () => {
    vi.stubGlobal("location", { origin: M5_PREVIEW_ORIGIN });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "4d9375f8-35de-45cd-acc0-137868397de4" } } });
    mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "identity_my_access_v1"
      ? { professional_enabled: false, roles: [], exceptions: [], assignments: [] }
      : { allowed: false, reason: "launch_disabled" }, error: null }));
    render(<AssuranceProbe />);
    expect(mocks.rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Run M5 read-only checks" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(2));
    expect(mocks.rpc.mock.calls).toEqual([["identity_my_access_v1"], ["identity_decision_v1", M5_DECISION_ARGS]]);
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("dispatches bootstrap only on its separate one-shot click and blocks after remount", async () => {
    vi.stubGlobal("location", { origin: M5_PREVIEW_ORIGIN });
    vi.stubGlobal("navigator", { locks: { request: async (_name: string, fn: () => Promise<unknown>) => fn() } });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "4d9375f8-35de-45cd-acc0-137868397de4" } } });
    mocks.rpc.mockResolvedValue({ data: { professional_enabled: false, user: { display_name: "Member", has_profile: true }, workspaces: [{ kind: "personal" }], actors: [{ kind: "profile", actor_id: M5_DECISION_ARGS._scope_id }], assignments: [] }, error: null });
    const view = render(<AssuranceProbe />);
    expect(mocks.rpc).not.toHaveBeenCalled();
    const button = screen.getByRole("button", { name: "Run authorized bootstrap once" });
    fireEvent.click(button); fireEvent.click(button);
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(1));
    expect(mocks.rpc.mock.calls).toEqual([["identity_bootstrap_v1"]]);
    view.unmount(); render(<AssuranceProbe />);
    expect((screen.getByRole("button", { name: "Run authorized bootstrap once" }) as HTMLButtonElement).disabled).toBe(true);
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
});