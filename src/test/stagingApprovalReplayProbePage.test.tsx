import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import ApprovalReplayProbe from "@/pages/staging/ApprovalReplayProbe";
import { APPROVAL_PENDING_KEY, APPROVAL_PROBE_ORIGIN, APPROVAL_PROBE_PATH } from "@/lib/staging/approvalReplayProbe";
const mocks = vi.hoisted(() => ({ uid: "4d9375f8-35de-45cd-acc0-137868397de4", rpc: vi.fn(), getUser: vi.fn(), getClaims: vi.fn() }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: mocks.uid } }) }));
vi.mock("@/lib/staging/environment", () => ({ isStagingCopy: () => true, configuredBackendError: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, auth: { getUser: mocks.getUser, getClaims: mocks.getClaims, onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) } } }));
Object.defineProperty(window, "location", { configurable: true, value: { origin: APPROVAL_PROBE_ORIGIN } });
afterEach(() => { cleanup(); vi.resetAllMocks(); sessionStorage.clear(); mocks.uid = "4d9375f8-35de-45cd-acc0-137868397de4"; });
describe("approval page — isolated component mocks", () => {
  it("registers the exact route and has no arbitrary input or automatic calls", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toContain(`path="${APPROVAL_PROBE_PATH}" element={<StagingApprovalReplayProbe />}`);
    const { container } = render(<ApprovalReplayProbe />);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(container.querySelector("input,textarea,select")).toBeNull();
    expect(mocks.getUser).not.toHaveBeenCalled(); expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("hides controls and results for another user", () => {
    mocks.uid = "retained-account"; render(<ApprovalReplayProbe />);
    expect(screen.queryByRole("button")).toBeNull(); expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("renders only safe outcomes, prevents double dispatch, consumes and reports replay denial", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: mocks.uid } } });
    mocks.getClaims.mockResolvedValue({ data: { claims: { sub: mocks.uid, session_id: "secret-session" } } });
    const denial = { data: null, error: { code: "42501", message: "secret-error" } };
    const responses = [{ data: { fresh_mfa: true, secret: "secret-summary" }, error: null }, { data: null, error: null }, { data: "20000000-0000-4000-8000-000000000009", error: null }, denial, { data: null, error: null }, denial];
    mocks.rpc.mockImplementation(async () => responses.shift());
    render(<ApprovalReplayProbe />);
    const button = screen.getByRole("button", { name: "Run exact approval and replay check" });
    fireEvent.click(button); fireEvent.click(button);
    await waitFor(() => expect(screen.getByText(/replay denial passed/)).toBeTruthy());
    expect(mocks.rpc).toHaveBeenCalledTimes(6); expect(screen.getAllByText(/^PASS/)).toHaveLength(5);
    expect(document.body.textContent).not.toMatch(/secret-|20000000|4d9375f8/);
    expect(sessionStorage.getItem(APPROVAL_PENDING_KEY)).toBeNull();
  });
  it("persisted uncertain-approval latch blocks runs across remount", () => {
    sessionStorage.setItem(APPROVAL_PENDING_KEY, "1"); render(<ApprovalReplayProbe />);
    screen.getAllByRole("button").forEach(button => expect(button).toBeDisabled());
    expect(screen.getByText(/Operator review/)).toBeTruthy(); expect(mocks.rpc).not.toHaveBeenCalled();
  });
});