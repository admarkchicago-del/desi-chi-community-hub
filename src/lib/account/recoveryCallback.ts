import { exchangeRecoveryCode, recoveryAuth, storedRecoverySessionId } from "./recoveryClient";

/**
 * Callback gate for the recovery page. It can only DENY: eligibility still requires provider-signed fresh
 * `recovery` AMR (authSafety.recoveryIdentity). Deleting or editing the persisted value only returns to that
 * base rule; it can never make an ineligible session eligible.
 *
 * - A callback in the address (code, error, tokens, type) supersedes any cached recovery session: that
 *   session id is denied and every session is blocked until this callback's exchange definitively succeeds.
 * - Error, empty or malformed callbacks never fall back to a cached session.
 * - While the exchange is pending nothing is eligible, whatever auth events arrive.
 * - Success binds this page load to the exchanged session id only.
 * - Failure, cancellation and completed password changes persist a block that survives remount and reload.
 * - A late exchange after cancellation is denied and disposed only if it is still the stored session.
 */
export const RECOVERY_GATE_KEY = "dh-recovery-gate-v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE = /^[A-Za-z0-9._~-]{1,256}$/;

type Gate = { blockAll: boolean; deny: string[] };
type Status = "pending" | "succeeded" | "failed" | "cancelled";
/** `ref` is a fixed diagnostic label (never URL/provider text) explaining a failure. */
export type RecoveryAttempt = { status: Status; sessionId: string | null; settled: Promise<void>; ref?: string };
export type GateDecision =
  | { kind: "pending" }
  | { kind: "closed"; reason: "failed" | "cancelled" | "blocked"; ref: string }
  | { kind: "open"; requireSessionId: string | null };

let attempt: RecoveryAttempt | null = null;

function readGate(): Gate {
  try {
    const raw = window.localStorage.getItem(RECOVERY_GATE_KEY);
    if (raw === null) return { blockAll: false, deny: [] };
    const v = JSON.parse(raw) as { blockAll?: unknown; deny?: unknown };
    if (typeof v?.blockAll !== "boolean" || !Array.isArray(v.deny) || !v.deny.every(x => typeof x === "string" && UUID.test(x))) return { blockAll: true, deny: [] };
    return { blockAll: v.blockAll, deny: v.deny as string[] };
  } catch { return { blockAll: true, deny: [] }; }
}
function writeGate(g: Gate) {
  try { window.localStorage.setItem(RECOVERY_GATE_KEY, JSON.stringify({ v: 1, blockAll: g.blockAll, deny: g.deny.slice(-20) })); } catch { /* in-memory attempt state still denies this page load */ }
}
function deny(sessionId: string | null | undefined, blockAll = true) {
  const g = readGate();
  const list = sessionId && UUID.test(sessionId) && !g.deny.includes(sessionId) ? [...g.deny, sessionId] : g.deny;
  writeGate({ blockAll: blockAll || g.blockAll, deny: list });
}

export type ParsedCallback = { present: false } | { present: true; code: string | null; issue?: string };
const LINK_ERRORS = ["otp_expired", "access_denied", "flow_state_expired", "flow_state_not_found"];
/** Presence is detected separately from validity; only a single well-formed code with no error/token params is usable. */
export function parseRecoveryCallback(search: string, hash: string): ParsedCallback {
  const q = new URLSearchParams(search);
  const h = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  const has = (k: string) => q.has(k) || h.has(k);
  const errorish = ["error", "error_code", "error_description", "access_token", "refresh_token", "token_hash"].some(has) || h.has("code");
  if (!errorish && !has("code") && !has("type")) return { present: false };
  const codes = q.getAll("code");
  const code = !errorish && codes.length === 1 && CODE.test(codes[0]) ? codes[0] : null;
  if (code) return { present: true, code };
  // Only whitelisted provider error codes are named; anything else in the address is never echoed.
  const providerCode = q.get("error_code") ?? h.get("error_code");
  const issue = has("error") || has("error_code") || has("error_description")
    ? `link_error_${providerCode && LINK_ERRORS.includes(providerCode) ? providerCode : "other"}`
    : ["access_token", "refresh_token", "token_hash"].some(has) || h.has("code") ? "callback_unexpected_format" : "callback_malformed";
  return { present: true, code: null, issue };
}

async function disposeIfCurrent(sessionId: string) {
  // Best effort: only the exact late session is ended; a newer recovery session or the normal client is never touched.
  if (storedRecoverySessionId() !== sessionId) return;
  try { await recoveryAuth().signOut({ scope: "local" }); } catch { /* remains denied */ }
}

/** Start handling a callback found in the address (the caller has already stripped it). One per page load per callback. */
export function beginRecoveryCallback(cb: Extract<ParsedCallback, { present: true }>): RecoveryAttempt {
  deny(storedRecoverySessionId());
  if (!cb.code) { attempt = { status: "failed", sessionId: null, settled: Promise.resolve(), ref: cb.issue ?? "callback_malformed" }; return attempt; }
  const a: RecoveryAttempt = { status: "pending", sessionId: null, settled: Promise.resolve() };
  a.settled = exchangeRecoveryCode(cb.code).catch(() => ({ ok: false, sessionId: null as string | null, reason: "exchange_unreachable" })).then(async ({ ok, sessionId, reason }) => {
    if (a.status === "cancelled") { if (sessionId) { deny(sessionId); await disposeIfCurrent(sessionId); } return; }
    if (!ok || !sessionId) { a.status = "failed"; a.ref = reason; deny(sessionId ?? storedRecoverySessionId()); return; }
    a.sessionId = sessionId; a.status = "succeeded";
    const g = readGate(); writeGate({ blockAll: false, deny: g.deny });
  });
  attempt = a;
  return a;
}

export function currentRecoveryAttempt() { return attempt; }

export function recoveryGateDecision(): GateDecision {
  if (attempt?.status === "pending") return { kind: "pending" };
  if (attempt?.status === "failed") return { kind: "closed", reason: "failed", ref: attempt.ref ?? "exchange_failed" };
  if (attempt?.status === "cancelled") return { kind: "closed", reason: "cancelled", ref: "cancelled" };
  if (readGate().blockAll) return { kind: "closed", reason: "blocked", ref: "blocked" };
  return { kind: "open", requireSessionId: attempt?.status === "succeeded" ? attempt.sessionId : null };
}

export function recoverySessionDenied(sessionId: string | null | undefined) { return !sessionId || readGate().deny.includes(sessionId); }

/** Cancel: this page load and later visits stay closed until a new callback succeeds; a late exchange is disposed. */
export function cancelRecoveryAttempt(boundSessionId: string | null) {
  if (attempt && (attempt.status === "pending" || attempt.status === "succeeded")) attempt.status = "cancelled";
  else if (!attempt) attempt = { status: "cancelled", sessionId: null, settled: Promise.resolve() };
  deny(boundSessionId);
}

/** After a completed password change the recovery session is never reusable for the form. */
export function retireRecoverySession(sessionId: string | null) { deny(sessionId); }

/** Test-only: simulate a new page load (module state); persisted storage is kept. */
export function resetRecoveryCallbackForTests() { attempt = null; }
