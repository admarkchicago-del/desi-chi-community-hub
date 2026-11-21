import { afterEach, describe, expect, it, vi } from "vitest";
import { APPROVAL_ACTION, APPROVAL_PROBE_ORIGIN, TARGET_A, TARGET_B, approvalGate, runApprovalReplayProbe, type ApprovalClient } from "@/lib/staging/approvalReplayProbe";
import { PROBE_USER_ID } from "@/lib/staging/assuranceProbe";
const env = vi.hoisted(() => ({ staging: true, error: null as string | null }));
vi.mock("@/lib/staging/environment", () => ({ isStagingCopy: () => env.staging, configuredBackendError: () => env.error }));
const original = window.location;
Object.defineProperty(window, "location", { configurable: true, value: { ...original, origin: APPROVAL_PROBE_ORIGIN } });
afterEach(() => { env.staging = true; env.error = null; });
const denied = { data: null, error: { code: "42501" } };
const allowed = { data: null, error: null };
const approval = { data: "10000000-0000-4000-8000-000000000009", error: null };
type RpcResult = Awaited<ReturnType<ApprovalClient["rpc"]>>;
function fixture(fresh = true, overrides: Record<number, RpcResult | Error> = {}) {
  let index = 0;
  const rpc = vi.fn(async (name: string): Promise<RpcResult> => {
    const n = index++;
    if (overrides[n] instanceof Error) throw overrides[n];
    if (overrides[n]) return overrides[n] as RpcResult;
    if (name === "account_security_summary_v1") return { data: { fresh_mfa: fresh, session: { secret: "must-not-escape" } }, error: null };
    if (name === "account_security_require_v1") return fresh ? allowed : denied;
    if (name === "account_security_approve_v1") return fresh ? approval : denied;
    return n % 6 === 4 ? allowed : denied;
  });
  const getUser = vi.fn(async () => ({ data: { user: { id: PROBE_USER_ID } } }));
  const getClaims = vi.fn(async () => ({ data: { claims: { sub: PROBE_USER_ID, session_id: "private-session-binding" } } }));
  const pending = vi.fn();
  return { client: { auth: { getUser, getClaims }, rpc }, rpc, getUser, getClaims, pending, run: () => runApprovalReplayProbe({ auth: { getUser, getClaims }, rpc }, fresh ? "positive" : "stale", () => true, pending) };
}
describe("fixed approval/replay probe — mocks only, no hosted writes", () => {
  it("gates exact preview, backend and disposable identity", () => {
    expect(approvalGate(PROBE_USER_ID)).toBeNull();
    expect(approvalGate(PROBE_USER_ID, "http://localhost:8080")).toMatch(/staging/);
    expect(approvalGate("other")).toMatch(/disposable/);
    expect(approvalGate(null)).toMatch(/disposable/);
    env.staging = false; expect(approvalGate(PROBE_USER_ID)).toMatch(/staging/);
    env.staging = true; env.error = "mismatch"; expect(approvalGate(PROBE_USER_ID)).toMatch(/staging/);
  });
  it("does not call RPC for a different actor", async () => {
    const f = fixture(); f.getUser.mockResolvedValue({ data: { user: { id: "other" } } });
    expect((await f.run()).results).toEqual([]); expect(f.rpc).not.toHaveBeenCalled();
  });
  it("uses exact action and targets, consumes once then denies replay, never invokes business RPCs", async () => {
    const f = fixture(); const out = await f.run();
    expect(out.results.map(r => [r.id, r.pass])).toEqual([["require", true], ["approve", true], ["mismatch", true], ["consume", true], ["replay", true]]);
    expect(APPROVAL_ACTION).toBe("jobs_renew");
    expect(TARGET_A).toEqual({ _job_id: "00000000-0000-4000-8000-000000000003", _days: 1 });
    expect(TARGET_B).toEqual({ _job_id: "00000000-0000-4000-8000-000000000004", _days: 1 });
    expect(f.rpc.mock.calls).toEqual([
      ["account_security_summary_v1", undefined], ["account_security_require_v1", undefined],
      ["account_security_approve_v1", { _action: "jobs_renew", _target: TARGET_A }],
      ["account_security_consume_v1", { _action: "jobs_renew", _target: TARGET_B }],
      ["account_security_consume_v1", { _action: "jobs_renew", _target: TARGET_A }],
      ["account_security_consume_v1", { _action: "jobs_renew", _target: TARGET_A }],
    ]);
    expect(f.pending.mock.calls).toEqual([[true], [false]]);
    expect(JSON.stringify(out)).not.toMatch(/10000000|private-session-binding|must-not-escape/);
    const repeat = await f.run(); // Repeated fresh run has exactly one additional approval, no business RPC.
    expect(repeat.results.every(r => r.pass)).toBe(true);
    expect(f.rpc.mock.calls.filter(([name]) => name === "account_security_approve_v1")).toHaveLength(2);
    expect(f.rpc.mock.calls.some(([name]) => name === "jobs_renew")).toBe(false);
  });
  it("stale mode requires 42501 for require and approve, never consumes", async () => {
    const f = fixture(false); const out = await f.run();
    expect(out.fresh).toBe(false); expect(out.results.every(r => r.pass)).toBe(true);
    expect(f.rpc).toHaveBeenCalledTimes(3); expect(out.operatorReview).toBe(false);
  });
  it("will not create an approval when summary freshness disagrees with mode", async () => {
    const f = fixture(false);
    const out = await runApprovalReplayProbe(f.client, "positive", () => true, f.pending);
    expect(out.message).toMatch(/Account & security/); expect(f.rpc).toHaveBeenCalledTimes(1);
    const g = fixture(); await runApprovalReplayProbe(g.client, "stale", () => true, g.pending);
    expect(g.rpc).toHaveBeenCalledTimes(1);
  });
  it.each([null, {}, { fresh_mfa: "true" }])("rejects malformed server summary %j", async data => {
    const f = fixture(true, { 0: { data, error: null } }); await f.run(); expect(f.rpc).toHaveBeenCalledTimes(1);
  });
  it("unexpected stale require allow stops before approval", async () => {
    const f = fixture(false, { 1: allowed }); const out = await f.run();
    expect(out.results[0]?.pass).toBe(false); expect(f.rpc).toHaveBeenCalledTimes(2);
  });
  it("unexpected stale approval allow stops with operator review, never attempts cleanup", async () => {
    const f = fixture(false, { 2: approval }); const out = await f.run();
    expect(out.operatorReview).toBe(true); expect(out.message).toMatch(/cleanup/); expect(f.rpc).toHaveBeenCalledTimes(3);
  });
  it.each([3, 4, 5])("stops on unexpected outcome at sequence index %i", async n => {
    const f = fixture(true, { [n]: n === 4 ? denied : allowed }); const out = await f.run();
    expect(out.results.at(-1)?.pass).toBe(false); expect(f.rpc).toHaveBeenCalledTimes(n + 1);
    expect(out.operatorReview).toBe(n < 5);
  });
  it("ambiguous approval transport failure keeps review latch and never retries", async () => {
    const f = fixture(true, { 2: new Error("private-provider-error") }); const out = await f.run();
    expect(out.operatorReview).toBe(true); expect(f.rpc).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(out)).not.toContain("private-provider-error");
  });
  it("malformed approval result is not counted as success or rendered", async () => {
    const f = fixture(true, { 2: { data: "private-response", error: null } }); const out = await f.run();
    expect(out.operatorReview).toBe(true); expect(out.results.at(-1)?.actual).toBe("error");
    expect(JSON.stringify(out)).not.toContain("private-response");
  });
  it("resolved transport error cannot prove rollback and keeps operator-review latch", async () => {
    const f = fixture(true, { 2: { data: null, error: { code: "" } } }); const out = await f.run();
    expect(out.operatorReview).toBe(true); expect(f.pending.mock.calls).toEqual([[true]]);
    expect(f.rpc).toHaveBeenCalledTimes(3);
  });
  it("non-42501 errors are not denial passes and raw errors never escape", async () => {
    const f = fixture(true, { 3: { data: null, error: { code: "sensitive-value" } } }); const out = await f.run();
    expect(out.results.at(-1)).toMatchObject({ pass: false, actual: "error", code: null }); expect(f.rpc).toHaveBeenCalledTimes(4);
  });
  it("replacement session stops before any further consume", async () => {
    const f = fixture(); f.getClaims.mockResolvedValueOnce({ data: { claims: { sub: PROBE_USER_ID, session_id: "initial" } } });
    await f.run(); expect(f.rpc).toHaveBeenCalledTimes(1);
  });
  it("invalidation while identity verification awaits prevents dispatch", async () => {
    const f = fixture(); let active = true;
    f.getClaims.mockImplementation(async () => { active = false; return { data: { claims: { sub: PROBE_USER_ID, session_id: "initial" } } }; });
    await runApprovalReplayProbe(f.client, "positive", () => active, f.pending); expect(f.rpc).not.toHaveBeenCalled();
  });
});