import { describe, expect, it, vi } from "vitest";
import { M5_DECISION_ARGS, M5_PREVIEW_ORIGIN, runM5ReadProbe, validFlagOffAccess, validFlagOffDecision } from "@/lib/staging/m5ReadProbe";
import { PROBE_USER_ID, type ProbeClient } from "@/lib/staging/assuranceProbe";

const gates = vi.hoisted(() => ({ staging: true, backend: null as string | null }));
vi.mock("@/lib/staging/environment", () => ({ isStagingCopy: () => gates.staging, configuredBackendError: () => gates.backend }));
const access = { professional_enabled: false, roles: [], exceptions: [], assignments: [] };
function setup(data: unknown = access) {
  const getUser = vi.fn(async () => ({ data: { user: { id: PROBE_USER_ID } } }));
  const rpc = vi.fn(async (name: string) => ({ data: name === "identity_my_access_v1" ? data : { allowed: false, reason: "launch_disabled" }, error: null }));
  return { getUser, rpc, client: { auth: { getUser }, rpc } as ProbeClient };
}
describe("M5 fixed read probe (mock only)", () => {
  it("calls exactly two read-only RPCs, never bootstrap or an approval", async () => {
    const s = setup();
    const out = await runM5ReadProbe(s.client, M5_PREVIEW_ORIGIN);
    expect(s.rpc.mock.calls).toEqual([["identity_my_access_v1"], ["identity_decision_v1", M5_DECISION_ARGS]]);
    expect(M5_DECISION_ARGS).toEqual({ _capability: "team.invite", _scope_kind: "organizer", _scope_id: "00000000-0000-4000-8000-000000000005" });
    expect(out).toMatchObject({ results: [{ status: "OMITTED" }, { status: "PASS" }, { status: "PASS" }] });
  });
  it.each(["http://localhost:8080", "https://example.test", undefined])("blocks unapproved origin %s before any call", async origin => {
    const s = setup();
    expect(await runM5ReadProbe(s.client, origin)).toHaveProperty("blocked");
    expect(s.getUser).not.toHaveBeenCalled(); expect(s.rpc).not.toHaveBeenCalled();
  });
  it("blocks another account before RPCs", async () => {
    const s = setup(); s.getUser.mockResolvedValue({ data: { user: { id: "other" } } });
    expect(await runM5ReadProbe(s.client, M5_PREVIEW_ORIGIN)).toHaveProperty("blocked"); expect(s.rpc).not.toHaveBeenCalled();
  });
  it("blocks invalid backend and nonstaging configuration", async () => {
    const s = setup(); gates.backend = "wrong";
    expect(await runM5ReadProbe(s.client, M5_PREVIEW_ORIGIN)).toHaveProperty("blocked");
    gates.backend = null; gates.staging = false;
    expect(await runM5ReadProbe(s.client, M5_PREVIEW_ORIGIN)).toHaveProperty("blocked");
    gates.staging = true; expect(s.rpc).not.toHaveBeenCalled(); expect(s.getUser).not.toHaveBeenCalled();
  });
  it("discards results and stops if identity is replaced after the first read", async () => {
    const s = setup(); s.getUser.mockResolvedValueOnce({ data: { user: { id: PROBE_USER_ID } } }).mockResolvedValueOnce({ data: { user: { id: PROBE_USER_ID } } }).mockResolvedValue({ data: { user: { id: "other" } } });
    expect(await runM5ReadProbe(s.client, M5_PREVIEW_ORIGIN)).toHaveProperty("blocked"); expect(s.rpc).toHaveBeenCalledTimes(1);
  });
  it.each([null, {}, { ...access, professional_enabled: true }, { ...access, roles: null }, { ...access, exceptions: {} }, { ...access, assignments: "[]" }])("fails malformed/flag-on access without continuation: %j", async data => {
    const s = setup(data); const out = await runM5ReadProbe(s.client, M5_PREVIEW_ORIGIN);
    expect(out).toMatchObject({ results: [{ status: "OMITTED" }, { status: "FAIL" }] }); expect(s.rpc).toHaveBeenCalledTimes(1);
  });
  it("asserts recorded state remains distinct from denied effective authority", () => {
    const id = M5_DECISION_ARGS._scope_id;
    const role = { facet_kind: "organizer", facet_id: id, recorded_state: "active", membership_state: "suspended", role_template: "owner", capabilities: [], capability_decisions: { "team.invite": "launch_disabled" }, effective: false, status: "launch_disabled" };
    const grant = { facet_kind: "organizer", facet_id: id, capability: "team.invite", recorded_state: "active", membership_state: "active", grant_expired: true, decision_reason: "launch_disabled", effective: false, status: "launch_disabled" };
    const assignment = { event_id: id, capability: "events.read", recorded_state: "expired", decision_reason: "launch_disabled", effective: false, status: "launch_disabled" };
    expect(validFlagOffAccess({ ...access, roles: [role], exceptions: [grant], assignments: [assignment] })).toBe(true);
    expect(validFlagOffAccess({ ...access, roles: [{ ...role, effective: true }] })).toBe(false);
    expect(validFlagOffAccess({ ...access, roles: [{ ...role, capability_decisions: {} }] })).toBe(false);
    expect(validFlagOffAccess({ ...access, exceptions: [{ ...grant, decision_reason: "allow" }] })).toBe(false);
    expect(validFlagOffAccess({ ...access, assignments: [{ ...assignment, recorded_state: "revoked" }] })).toBe(false);
  });
  it.each([{ allowed: true, reason: "launch_disabled" }, { allowed: false, reason: "no_grant" }, { allowed: null, reason: "launch_disabled" }, null])("requires exact denied launch_disabled decision: %j", data => {
    expect(validFlagOffDecision(data)).toBe(false);
  });
  it("does not return raw payloads, identities, or error details", async () => {
    const s = setup(); const marker = "private-payload-marker";
    s.rpc.mockResolvedValue({ data: { secret: marker }, error: null });
    const out = JSON.stringify(await runM5ReadProbe(s.client, M5_PREVIEW_ORIGIN));
    expect(out).not.toContain(marker); expect(out).not.toContain(PROBE_USER_ID); expect(out).not.toContain(M5_DECISION_ARGS._scope_id);
    const fail = setup(); fail.rpc.mockRejectedValue(new Error(marker));
    expect(JSON.stringify(await runM5ReadProbe(fail.client, M5_PREVIEW_ORIGIN))).not.toContain(marker);
  });
  it("reports a decision contract failure without retry", async () => {
    const s = setup(); s.rpc.mockResolvedValueOnce({ data: access, error: null }).mockResolvedValue({ data: { allowed: true, reason: "allow" }, error: null });
    expect(await runM5ReadProbe(s.client, M5_PREVIEW_ORIGIN)).toMatchObject({ results: [{ status: "OMITTED" }, { status: "PASS" }, { status: "FAIL" }] });
    expect(s.rpc).toHaveBeenCalledTimes(2);
  });
  it("sanitizes a denied API error and does not treat 42501 as successful My access", async () => {
    const s = setup();
    s.rpc.mockImplementation(async () => ({ data: null, error: { code: "42501", message: "private-error" } }) as never);
    const out = await runM5ReadProbe(s.client, M5_PREVIEW_ORIGIN);
    expect(out).toMatchObject({ results: [{ status: "OMITTED" }, { status: "FAIL", code: "42501" }] });
    expect(JSON.stringify(out)).not.toContain("private-error"); expect(s.rpc).toHaveBeenCalledTimes(1);
  });
});