// TEMPORARY STAGING-ONLY. Never promote. Uses the normal client's verified session.
import { configuredBackendError, isStagingCopy } from "./environment";
import { PROBE_USER_ID, type CaseResult } from "./assuranceProbe";

export const APPROVAL_PROBE_PATH = "/staging/approval-replay-probe";
export const APPROVAL_PROBE_ORIGIN = "https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app";
export const APPROVAL_ACTION = "jobs_renew";
export const TARGET_A = Object.freeze({ _job_id: "00000000-0000-4000-8000-000000000003", _days: 1 });
export const TARGET_B = Object.freeze({ _job_id: "00000000-0000-4000-8000-000000000004", _days: 1 });
export const APPROVAL_PENDING_KEY = "staging-approval-probe-operator-review";
type RpcResult = { data: unknown; error: { code?: string } | null };
export type ApprovalClient = {
  auth: {
    getUser: () => Promise<{ data: { user: { id: string } | null }; error?: unknown }>;
    getClaims: () => Promise<{ data: { claims: Record<string, unknown> } | null; error?: unknown }>;
  };
  rpc: (name: string, args?: Record<string, unknown>) => PromiseLike<RpcResult>;
};
export type ApprovalReport = { fresh: boolean | null; results: CaseResult[]; message: string; operatorReview: boolean };
export function approvalGate(uid: string | null | undefined, origin = window.location.origin): string | null {
  if (!isStagingCopy() || configuredBackendError() || origin !== APPROVAL_PROBE_ORIGIN)
    return "This check only runs on the approved staging preview.";
  if (uid !== PROBE_USER_ID) return "Sign in with the disposable test account to use this check.";
  return null;
}

// No arbitrary action/target parameters. Session identity lives only in this operation's memory.
export async function runApprovalReplayProbe(client: ApprovalClient, mode: "stale" | "positive", active: () => boolean, markPending: (pending: boolean) => void): Promise<ApprovalReport> {
  const report: ApprovalReport = { fresh: null, results: [], message: "", operatorReview: false };
  let session: unknown;
  let pending = false;
  const checkIdentity = async () => {
    if (!active() || approvalGate(PROBE_USER_ID)) throw new Error("closed");
    const user = await client.auth.getUser();
    const claims = await client.auth.getClaims();
    const c = claims.data?.claims;
    if (!active() || user.error || claims.error || approvalGate(user.data.user?.id) || c?.sub !== PROBE_USER_ID || typeof c.session_id !== "string" || !c.session_id || (session !== undefined && session !== c.session_id)) throw new Error("closed");
    session = c.session_id;
  };
  const call = async (name: string, args?: Record<string, unknown>) => {
    await checkIdentity();
    if (!active()) throw new Error("closed");
    return await client.rpc(name, args);
  };
  const add = (id: string, label: string, expected: "allowed" | "denied", r: RpcResult, uuid = false) => {
    const code = r.error && typeof r.error.code === "string" && /^[0-9A-Z]{5}$/.test(r.error.code) ? r.error.code : null;
    const validSuccess = uuid ? typeof r.data === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.data) : r.data === null;
    const actual = r.error ? code === "42501" ? "denied" : "error" : validSuccess ? "allowed" : "error";
    const pass = expected === actual;
    report.results.push({ id, label, expected, actual, code, pass });
    return pass && active();
  };
  const stop = () => {
    report.operatorReview = pending;
    report.message = pending ? "Stopped. An approval may remain. Operator review and cleanup are required before another run; no business operation was called." : "Stopped after an unexpected result. No further checks were sent.";
    return report;
  };
  try {
    const summary = await call("account_security_summary_v1");
    if (summary.error || !summary.data || typeof (summary.data as { fresh_mfa?: unknown }).fresh_mfa !== "boolean" || !active()) return stop();
    report.fresh = (summary.data as { fresh_mfa: boolean }).fresh_mfa;
    if (mode === "positive" && !report.fresh) { report.message = "Verify your authenticator through Account & security, then return within 10 minutes."; return report; }
    if (mode === "stale" && report.fresh) { report.message = "Recent verification is still active. Wait until it expires before checking without recent verification."; return report; }
    if (!add("require", "Recent verification requirement", mode === "stale" ? "denied" : "allowed", await call("account_security_require_v1"))) return stop();
    // Persist only a nonsensitive safety latch BEFORE dispatch: uncertain transport/unmount must not retry.
    await checkIdentity();
    pending = true;
    markPending(true);
    if (!active()) return stop();
    const approval = await client.rpc("account_security_approve_v1", { _action: APPROVAL_ACTION, _target: TARGET_A });
    // Only definitive server rejection proves rollback; transport/unknown errors can hide a commit.
    if (approval.error?.code === "42501" || approval.error?.code === "22023") { pending = false; markPending(false); }
    if (!add("approve", mode === "stale" ? "Approval creation refused without recent verification" : "Approval created for the fixed target", mode === "stale" ? "denied" : "allowed", approval, true)) return stop();
    if (mode === "stale") { report.message = "Stale verification was denied. No approval was created."; return report; }
    if (!add("mismatch", "Different target refused", "denied", await call("account_security_consume_v1", { _action: APPROVAL_ACTION, _target: TARGET_B }))) return stop();
    const consumed = await call("account_security_consume_v1", { _action: APPROVAL_ACTION, _target: TARGET_A });
    if (!add("consume", "Exact target accepted once", "allowed", consumed)) return stop();
    pending = false;
    markPending(false);
    if (!add("replay", "Repeat use refused", "denied", await call("account_security_consume_v1", { _action: APPROVAL_ACTION, _target: TARGET_A }))) return stop();
    report.message = "Exact approval, different-target denial and replay denial passed. No business operation was called.";
    return report;
  } catch { return stop(); }
}