// STAGING-ONLY. Two fixed read-only RPCs; never promote or accept arbitrary input.
import { probeGate, type ProbeClient } from "./assuranceProbe";
import { configuredBackendError, isStagingCopy } from "./environment";

export const M5_PREVIEW_ORIGIN = "https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app";
export const M5_DECISION_ARGS = Object.freeze({
  _capability: "team.invite", _scope_kind: "organizer",
  _scope_id: "00000000-0000-4000-8000-000000000005",
});
export type M5ReadResult = { id: "bootstrap" | "access" | "decision"; status: "OMITTED" | "PASS" | "FAIL"; label: string; code?: string };
export type M5ReadOutput = { blocked: string } | { results: M5ReadResult[] };
const object = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const uuid = (v: unknown) => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const cap = (v: unknown) => typeof v === "string" && /^[a-z_]+(\.[a-z_]+)+$/.test(v);
const facet = (v: unknown) => v === "business" || v === "organizer";
const membership = (v: unknown) => v === "active" || v === "suspended";
const array = (v: unknown): v is unknown[] => Array.isArray(v) && v.length <= 200;

/** 0033 separates recorded authority from effective decisions. OFF must never report effective access. */
export function validFlagOffAccess(v: unknown): boolean {
  if (!object(v) || v.professional_enabled !== false || !array(v.roles) || !array(v.exceptions) || !array(v.assignments)) return false;
  const denied = (r: Record<string, unknown>) => r.effective === false && r.status === "launch_disabled";
  return v.roles.every(r => object(r) && facet(r.facet_kind) && uuid(r.facet_id)
    && r.recorded_state === "active" && membership(r.membership_state) && typeof r.role_template === "string"
    && array(r.capabilities) && r.capabilities.every(cap) && object(r.capability_decisions)
    && Object.keys(r.capability_decisions).length > 0
    && Object.entries(r.capability_decisions).every(([c, reason]) => cap(c) && reason === "launch_disabled") && denied(r))
    && v.exceptions.every(r => object(r) && facet(r.facet_kind) && uuid(r.facet_id) && cap(r.capability)
      && r.recorded_state === "active" && membership(r.membership_state) && typeof r.grant_expired === "boolean"
      && r.decision_reason === "launch_disabled" && denied(r))
    && v.assignments.every(r => object(r) && uuid(r.event_id) && cap(r.capability)
      && ["active", "expired", "not_started"].includes(String(r.recorded_state))
      && r.decision_reason === "launch_disabled" && denied(r));
}

export function validFlagOffDecision(v: unknown): boolean {
  return object(v) && v.allowed === false && v.reason === "launch_disabled";
}

export async function runM5ReadProbe(client: ProbeClient, origin = globalThis.location?.origin): Promise<M5ReadOutput> {
  if (origin !== M5_PREVIEW_ORIGIN) return { blocked: "M5 check blocked: approved staging preview origin required." };
  if (!isStagingCopy() || configuredBackendError()) return { blocked: "M5 check blocked: approved staging backend required." };
  // getUser validates with the provider; no claims, tokens, identity or raw RPC data leave this function.
  const checkIdentity = async () => {
    const reply = await client.auth.getUser();
    if ((reply as { error?: unknown }).error) return "M5 check blocked: current account could not be verified.";
    return probeGate(reply.data.user?.id);
  };
  try {
    const gate = await checkIdentity();
    if (gate) return { blocked: gate };
    const results: M5ReadResult[] = [{ id: "bootstrap", status: "OMITTED", label: "Bootstrap can create a profile actor; not called." }];
    const reads = [
      { id: "access" as const, fn: "identity_my_access_v1", args: undefined, validate: validFlagOffAccess, label: "My access: valid caller-scoped response; professional access off." },
      { id: "decision" as const, fn: "identity_decision_v1", args: M5_DECISION_ARGS, validate: validFlagOffDecision, label: "Fixed professional decision: denied with launch_disabled." },
    ];
    for (const read of reads) {
      const before = await checkIdentity();
      if (before) return { blocked: before };
      const r = read.args ? await client.rpc(read.fn, read.args) : await client.rpc(read.fn);
      const after = await checkIdentity();
      if (after) return { blocked: after };
      const pass = !r.error && read.validate(r.data);
      const code = r.error?.code;
      results.push({ id: read.id, status: pass ? "PASS" : "FAIL", label: pass ? read.label : "M5 read did not meet the expected contract; stopped.",
        ...(typeof code === "string" && /^[0-9A-Z]{5}$/.test(code) ? { code } : {}) });
      if (!pass) break; // No retries, fallback reads, or continuation after unexpected behavior.
    }
    return { results };
  } catch {
    return { blocked: "M5 check could not finish; no retry or write was attempted." };
  }
}