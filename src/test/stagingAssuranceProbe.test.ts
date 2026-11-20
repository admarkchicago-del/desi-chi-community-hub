import { describe, it, expect, vi } from "vitest";
import { probeGate, runAssuranceProbe, PROBE_USER_ID, PROBE_ACTION, type ProbeClient } from "@/lib/staging/assuranceProbe";
type RpcResult = Awaited<ReturnType<ProbeClient["rpc"]>>;

vi.mock("@/lib/staging/environment", () => ({ isStagingCopy: () => true, configuredBackendError: () => null }));
const deny = { data: null, error: { code: "42501" } };
const client = (uid: string | null, fresh: boolean, over: Record<string, unknown> = {}) => {
  const calls: [string, unknown][] = [];
  const rpc = vi.fn(async (fn: string, args?: unknown): Promise<RpcResult> => {
    calls.push([fn, args]);
    if (fn in over) return over[fn] as RpcResult;
    if (fn === "account_security_summary_v1") return { data: { fresh_mfa: fresh }, error: null };
    if (fn === "account_security_require_v1") return fresh ? { data: null, error: null } : deny;
    return deny;
  });
  return { calls, c: { auth: { getUser: async () => ({ data: { user: uid ? { id: uid } : null } }) }, rpc } };
};

describe("staging assurance probe", () => {
  it("gates to staging + exact disposable user", () => {
    expect(probeGate(PROBE_USER_ID, true, null)).toBeNull();
    expect(probeGate("other", true, null)).toMatch(/disposable/);
    expect(probeGate(null, true, null)).toMatch(/Sign in/);
    expect(probeGate(PROBE_USER_ID, false, null)).toMatch(/staging/);
    expect(probeGate(PROBE_USER_ID, true, "bad")).toMatch(/staging/);
  });
  it("makes no calls for another user", async () => {
    const { c, calls } = client("other", false);
    expect(await runAssuranceProbe(c)).toHaveProperty("blocked");
    expect(calls).toHaveLength(0);
  });
  it("uses only fixed calls and passes when all denials hold (stale)", async () => {
    const { c, calls } = client(PROBE_USER_ID, false);
    const r = await runAssuranceProbe(c) as { results: { pass: boolean }[] };
    expect(r.results.every((x) => x.pass)).toBe(true);
    expect(calls.map(([f]) => f)).toEqual(["account_security_summary_v1","account_security_require_v1","account_security_approve_v1","account_security_consume_v1","account_security_approve_v1"]);
    expect(calls[2][1]).toEqual({ _action: PROBE_ACTION, _target: {} });
    expect(calls.some(([f]) => f === "account_privacy_request_v1")).toBe(false);
  });
  it("fresh session expects require allowed, approve still denied", async () => {
    const { c } = client(PROBE_USER_ID, true);
    const r = await runAssuranceProbe(c) as { results: { id: string; pass: boolean; expected: string }[] };
    expect(r.results.find((x) => x.id === "require")!.expected).toBe("allowed");
    expect(r.results.every((x) => x.pass)).toBe(true);
  });
  it("reports FAIL if a protected approval unexpectedly succeeds or errors differently", async () => {
    const { c } = client(PROBE_USER_ID, false, { account_security_approve_v1: { data: "x", error: null } });
    const r = await runAssuranceProbe(c) as { results: { id: string; pass: boolean }[] };
    expect(r.results.find((x) => x.id === "approve")!.pass).toBe(false);
    const { c: c2 } = client(PROBE_USER_ID, false, { account_security_consume_v1: { data: null, error: { code: "PGRST" } } });
    const r2 = await runAssuranceProbe(c2) as { results: { id: string; pass: boolean; code: string | null }[] };
    expect(r2.results.find((x) => x.id === "consume")).toMatchObject({ pass: false, actual: "error" });
  });
});
