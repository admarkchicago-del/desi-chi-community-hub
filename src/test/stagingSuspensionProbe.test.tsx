import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { createSuspensionAttempt, SUSPENSION_ORIGIN, type SuspensionClient } from "@/lib/staging/suspensionProbe";
import { PROBE_USER_ID } from "@/lib/staging/assuranceProbe";
import AssuranceProbe from "@/pages/staging/AssuranceProbe";

const mocks = vi.hoisted(() => ({ suspension: vi.fn() }));
vi.mock("@/lib/staging/environment", () => ({ isStagingCopy: () => true, configuredBackendError: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/staging/suspensionProbe", async importOriginal => ({ ...await importOriginal<typeof import("@/lib/staging/suspensionProbe")>(), runSuspensionProbe: mocks.suspension }));
const make = (code: string | null = "42501", uid = PROBE_USER_ID) => {
  const order: string[] = [];
  const client: SuspensionClient = {
    auth: { getUser: vi.fn(async () => ({ data: { user: { id: uid } } })) },
    functions: { invoke: vi.fn(async () => { order.push("invoke"); return { data: { ok: true, duration_seconds: 300 }, error: null }; }) },
    rpc: vi.fn(async () => { order.push("require"); return { data: null, error: code ? { code } : null }; }),
  };
  return { client, order };
};
beforeEach(() => { cleanup(); vi.clearAllMocks(); });
describe("temporary suspension single-click probe (mock only)", () => {
  it("invokes fixed function without args then immediately checks require once", async () => {
    const { client, order } = make(); const out = await createSuspensionAttempt()(client, SUSPENSION_ORIGIN);
    expect(out.pass).toBe(true); expect(order).toEqual(["invoke", "require"]);
    expect(client.functions.invoke).toHaveBeenCalledExactlyOnceWith("staging-disposable-ban"); expect(client.rpc).toHaveBeenCalledExactlyOnceWith("account_security_require_v1");
  });
  it("only 42501 passes; success, network and other denial codes fail", async () => {
    for (const code of [null, "401", "PGRST301", "42502"]) {
      const { client } = make(code); expect((await createSuspensionAttempt()(client, SUSPENSION_ORIGIN)).pass).toBe(false);
    }
  });
  it("makes no mutation for wrong user or wrong origin", async () => {
    for (const [uid, origin] of [["other", SUSPENSION_ORIGIN], [PROBE_USER_ID, "http://localhost:8080"]]) {
      const { client } = make("42501", uid); expect((await createSuspensionAttempt()(client, origin)).pass).toBe(false); expect(client.functions.invoke).not.toHaveBeenCalled(); expect(client.rpc).not.toHaveBeenCalled();
    }
  });
  it("latches synchronously before deferred identity, no concurrent or subsequent retry", async () => {
    const { client } = make(); let release: (() => void) | undefined;
    client.auth.getUser = async () => { await new Promise<void>(resolve => { release = resolve; }); return { data: { user: { id: PROBE_USER_ID } } }; };
    const run = createSuspensionAttempt(); const first = run(client, SUSPENSION_ORIGIN);
    expect((await run(client, SUSPENSION_ORIGIN)).pass).toBe(false); release?.(); await first;
    expect((await run(client, SUSPENSION_ORIGIN)).pass).toBe(false); expect(client.functions.invoke).toHaveBeenCalledTimes(1);
  });
  it("unconfirmed mutation never runs the follow-up or retries", async () => {
    const { client } = make(); client.functions.invoke = vi.fn(async () => ({ data: null, error: true }));
    const run = createSuspensionAttempt(); expect((await run(client, SUSPENSION_ORIGIN)).pass).toBe(false); await run(client, SUSPENSION_ORIGIN); expect(client.functions.invoke).toHaveBeenCalledTimes(1); expect(client.rpc).not.toHaveBeenCalled();
  });
  it("page double-click is guarded while pending, shows only safe outcome", async () => {
    let finish: ((value: { pass: boolean; message: string }) => void) | undefined;
    mocks.suspension.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    render(<AssuranceProbe />);
    const button = screen.getByRole("button", { name: "Begin 5-minute suspension test" });
    fireEvent.click(button); fireEvent.click(button); expect(mocks.suspension).toHaveBeenCalledTimes(1);
    await act(async () => { finish?.({ pass: true, message: "PASS — denied (42501)" }); });
    expect(screen.getByRole("status")).toHaveTextContent("PASS — denied (42501)"); expect(button).toBeDisabled();
  });
});