// STAGING-ONLY: user-triggered assurance denial probe. Strip from any portable patch.
// Fixed calls only; no arbitrary RPC/target input; results carry only outcome + SQLSTATE.
import { configuredBackendError, isStagingCopy } from "./environment";

export const PROBE_USER_ID = "4d9375f8-35de-45cd-acc0-137868397de4";
/** Real mapped action from account_security_action_tables_v1 (owner renewal). */
export const PROBE_ACTION = "jobs_renew";
export const PROBE_UNMAPPED_ACTION = "staging_probe_unmapped_action";

export type Outcome = "denied" | "allowed" | "error";
export type CaseResult = { id: string; label: string; expected: Outcome; actual: Outcome; code: string | null; pass: boolean };

type RpcResult = { data: unknown; error: { code?: string } | null };
export type ProbeClient = {
  auth: { getUser: () => Promise<{ data: { user: { id: string } | null } }> };
  rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<RpcResult>;
};

export function probeGate(userId: string | null | undefined, staging = isStagingCopy(), backendError = configuredBackendError()): string | null {
  if (!staging || backendError) return "This check only runs on the approved staging copy.";
  if (!userId) return "Sign in with the disposable test account first.";
  if (userId !== PROBE_USER_ID) return "This check only runs for the disposable test account.";
  return null;
}

const classify = (r: RpcResult): { actual: Outcome; code: string | null } => {
  if (!r.error) return { actual: "allowed", code: null };
  const code = typeof r.error.code === "string" && /^[0-9A-Z]{5}$/.test(r.error.code) ? r.error.code : null;
  return { actual: code === "42501" ? "denied" : "error", code };
};

/** Every call is either read-only or raises before any write (transaction rolls back). No privacy request, no export. */
export async function runAssuranceProbe(client: ProbeClient): Promise<{ fresh: boolean | null; results: CaseResult[] } | { blocked: string }> {
  const { data } = await client.auth.getUser();
  const gate = probeGate(data.user?.id);
  if (gate) return { blocked: gate };
  const summary = await client.rpc("account_security_summary_v1");
  const fresh = !summary.error && summary.data && typeof (summary.data as { fresh_mfa?: unknown }).fresh_mfa === "boolean"
    ? (summary.data as { fresh_mfa: boolean }).fresh_mfa : null;
  const results: CaseResult[] = [];
  const add = (id: string, label: string, expected: Outcome, r: RpcResult) => {
    const c = classify(r); results.push({ id, label, expected, ...c, pass: c.actual === expected });
  };
  add("require", "Server freshness check agrees with the page", fresh ? "allowed" : "denied", await client.rpc("account_security_require_v1"));
  add("approve", "Non-staff cannot create a protected approval", "denied", await client.rpc("account_security_approve_v1", { _action: PROBE_ACTION, _target: {} }));
  add("consume", "Approval cannot be used when none exists", "denied", await client.rpc("account_security_consume_v1", { _action: PROBE_ACTION, _target: {} }));
  add("unmapped", "Unreviewed action is refused", "denied", await client.rpc("account_security_approve_v1", { _action: PROBE_UNMAPPED_ACTION, _target: {} }));
  return { fresh, results };
}
