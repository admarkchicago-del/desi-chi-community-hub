import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callbackOrigin, recoveryIdentity } from "@/lib/account/authSafety";
import { recoveryAuth } from "@/lib/account/recoveryClient";
import { recoveryReference } from "@/lib/account/recoveryDiagnostics";
import { beginRecoveryCallback, cancelRecoveryAttempt, currentRecoveryAttempt, parseRecoveryCallback, recoveryGateDecision, recoverySessionDenied, retireRecoverySession, type GateDecision } from "@/lib/account/recoveryCallback";

const errorCode = (error: unknown) => (error as { code?: unknown } | null)?.code;

type Phase = "checking" | "mfa" | "verifying" | "ready" | "submitting" | "done" | "closed";
type RecoveryState = { identity: string; factorId: string | null } | null;

// A remount mid-request still reports the late outcome, but only to the same account that started it.
// It persists across provider remounts until that account starts a new submission.
let lateOutcome: { userId: string; text: string } | null = null;
const outcomeSubscribers = new Set<() => void>();
const FAILED_LINK = "This recovery link is invalid, expired or already used, or was opened in a different browser. Request a new one.";
const NO_RECOVERY = "Open a valid, recent password-recovery link to continue.";
function gateMessage(gate: Extract<GateDecision, { kind: "closed" }>) {
  const text = gate.reason === "failed" ? FAILED_LINK : gate.reason === "cancelled" ? "Recovery was cancelled. Open a new recovery link to continue." : NO_RECOVERY;
  return text + recoveryReference(gate.ref);
}
const sessionOf = (identity: string | null) => identity?.split(":")[1] ?? null;
function publishLateOutcome(identity: string, text: string) {
  lateOutcome = { userId: identity.split(":")[0], text };
  outcomeSubscribers.forEach(fn => fn());
}

/**
 * Recovery form bound to one provider-verified recovery identity: a dedicated PKCE recovery client exchanges
 * the callback code (verifier held only in this browser), and the signed JWT must carry fresh `recovery` AMR.
 * The normal app session is never read, replaced or transplanted; success ends here and asks for a normal sign-in.
 * An enrolled authenticator must be verified (user-entered code, existing factor only) before the form opens.
 * A callback in the address always supersedes cached recovery state (recoveryCallback): errors, empty codes,
 * failed/replayed and cancelled exchanges close without cached-session fallback, across remount and reload.
 * Every submission is an operation token; cancel, unmount or session replacement revokes it, and the
 * token, bound identity and phase are rechecked immediately before the provider write is dispatched.
 * A write that was already dispatched cannot be recalled; its outcome is reported, never denied.
 */
export default function ResetPassword() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [message, setMessage] = useState("");
  const generation = useRef(0);
  const bound = useRef<string | null>(null);
  const phaseRef = useRef<Phase>("checking");
  const operation = useRef(0);
  const operationSeq = useRef(0);
  const dispatched = useRef(false);
  const changedDuringSubmit = useRef(false);
  const alive = useRef(true);
  const navigate = useNavigate();
  const move = (next: Phase, text?: string) => { phaseRef.current = next; if (alive.current) { setPhase(next); if (text !== undefined) setMessage(text); } };
  const revokeOperation = () => { operation.current = 0; };
  const currentPhase = (): Phase => phaseRef.current;

  // `ref` is a fixed diagnostic label for why no recovery identity was established; it never decides eligibility.
  async function inspect(): Promise<{ st: RecoveryState; ref: string | null }> {
    const auth = recoveryAuth();
    const claims = await auth.getClaims();
    const user = await auth.getUser();
    const c = claims.data?.claims as Record<string, unknown> | undefined;
    if (claims.error || !c) return { st: null, ref: "no_recovery_session" };
    if (user.error || !user.data.user) return { st: null, ref: "identity_unverified" };
    const identity = recoveryIdentity(c, user.data.user?.id);
    if (!identity) return { st: null, ref: "signed_recovery_missing" };
    const factor = (user.data.user?.factors ?? []).find(f => f.status === "verified" && f.factor_type === "totp");
    return { st: { identity, factorId: factor && c?.aal !== "aal2" ? factor.id : null }, ref: null };
  }
  async function currentState(): Promise<RecoveryState> { return (await inspect()).st; }
  async function currentIdentity(): Promise<string | null> { const st = await currentState(); return st && !st.factorId ? st.identity : null; }
  const factorRef = useRef<string | null>(null);

  useEffect(() => {
    alive.current = true;
    try { callbackOrigin(window.location.origin); } catch { move("closed", "Password recovery is not available on this address." + recoveryReference("untrusted_origin")); return () => { alive.current = false; }; }
    const showLate = () => {
      const userId = bound.current?.split(":")[0];
      if (alive.current && lateOutcome && userId && lateOutcome.userId === userId) setMessage(lateOutcome.text);
    };
    outcomeSubscribers.add(showLate);
    // Callback presence is decided before anything else, and the address is stripped at once.
    const cb = parseRecoveryCallback(window.location.search, window.location.hash);
    if (cb.present) { window.history.replaceState(null, "", window.location.pathname); beginRecoveryCallback(cb); }
    const stale = (version: number) => !alive.current || version !== generation.current
      || phaseRef.current === "done" || phaseRef.current === "closed" || phaseRef.current === "submitting" || phaseRef.current === "verifying";
    const closeFor = (gate: Extract<GateDecision, { kind: "closed" }>) => { bound.current = null; move("closed", gateMessage(gate)); };
    const validate = async (version: number) => {
      if (stale(version)) return;
      const before = recoveryGateDecision();
      // Nothing is eligible until this callback's exchange has definitively succeeded.
      if (before.kind === "pending") return;
      if (before.kind === "closed") { closeFor(before); return; }
      let st: RecoveryState = null; let ref: string | null = null;
      try { ({ st, ref } = await inspect()); }
      catch { if (!stale(version)) { bound.current = null; move("closed", "This recovery session could not be verified." + recoveryReference("verification_unavailable")); } return; }
      if (stale(version)) return;
      const gate = recoveryGateDecision();
      if (gate.kind === "pending") return;
      if (gate.kind === "closed") { closeFor(gate); return; }
      if (gate.requireSessionId !== before.requireSessionId) return; // the exchange outcome schedules its own validation
      const identity = st?.identity ?? null;
      const sid = sessionOf(identity);
      if (identity && gate.requireSessionId && sid !== gate.requireSessionId) { bound.current = null; move("closed", "A different session replaced this recovery. Open a new recovery link." + recoveryReference("session_replaced")); return; }
      if (!identity || recoverySessionDenied(sid)) { bound.current = null; move("closed", NO_RECOVERY + recoveryReference(identity ? "session_denied" : ref)); return; }
      if (bound.current && bound.current !== identity) { bound.current = null; revokeOperation(); move("closed", "A different session replaced this recovery. Open a new recovery link."); return; }
      bound.current = identity; factorRef.current = st!.factorId;
      move(st!.factorId ? "mfa" : "ready", st!.factorId ? "Enter the current code from your authenticator app to continue." : undefined); showLate();
    };
    const { data } = recoveryAuth().onAuthStateChange((event) => {
      if (phaseRef.current === "done" || phaseRef.current === "closed" || phaseRef.current === "verifying") return;
      if (phaseRef.current === "submitting") {
        if (event !== "USER_UPDATED" && event !== "TOKEN_REFRESHED") { changedDuringSubmit.current = true; if (!dispatched.current) revokeOperation(); }
        return;
      }
      // INITIAL_SESSION/SIGNED_IN (including the exchange's own) cannot decide while the exchange is pending.
      if (recoveryGateDecision().kind === "pending") return;
      const version = ++generation.current;
      if (event === "SIGNED_OUT") { bound.current = null; move("closed", "The recovery session ended. Open a new recovery link." + recoveryReference("recovery_session_ended")); return; }
      setTimeout(() => { void validate(version); }, 0);
    });
    const attempt = currentRecoveryAttempt();
    // Remounts share the single exchange; its outcome is handled regardless of intervening auth events.
    if (attempt?.status === "pending") void attempt.settled.then(() => { if (alive.current) void validate(++generation.current); });
    else void validate(generation.current);
    return () => { alive.current = false; generation.current++; revokeOperation(); bound.current = null; outcomeSubscribers.delete(showLate); data.subscription.unsubscribe(); };
  }, []);

  async function cancel() {
    // Cancels this form. A password change already sent to the provider cannot be recalled,
    // and provider link revocation is not implied.
    const inFlight = phaseRef.current === "submitting" && dispatched.current;
    const hadRecovery = bound.current;
    generation.current++; revokeOperation(); bound.current = null;
    // Persists: a pending exchange that completes later is denied and disposed, and later visits stay closed.
    cancelRecoveryAttempt(sessionOf(hadRecovery));
    move("closed", inFlight ? "Cancelled. A password change was already sent and cannot be recalled; its result will be shown here." : "Recovery form cancelled.");
    window.history.replaceState(null, "", window.location.pathname);
    if (hadRecovery && !inFlight) {
      try { const result = await recoveryAuth().signOut({scope:"local"}); if (result.error) throw result.error; }
      catch { move("closed", "Recovery form cancelled. Session sign-out could not be confirmed; the original link is not revoked."); return; }
    }
    if (!inFlight) navigate("/auth", {replace:true});
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phaseRef.current !== "ready") return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    if (password.length < 8 || password !== form.get("confirm")) { setMessage("Use at least eight characters and matching passwords."); return; }
    const target = bound.current;
    lateOutcome = null;
    const op = ++operationSeq.current;
    operation.current = op;
    changedDuringSubmit.current = false; dispatched.current = false;
    move("submitting", "");
    const active = () => operation.current === op && currentPhase() === "submitting" && bound.current === target && !changedDuringSubmit.current;
    let identity: string | null = null;
    try { identity = await currentIdentity(); } catch { identity = null; }
    // Last check before dispatch: no write after cancel, unmount, replacement or identity change.
    if (!active() || !target || identity !== target) {
      if (alive.current && currentPhase() === "submitting") { revokeOperation(); bound.current = null; move("closed", "This recovery session is no longer valid. No password change was sent."); }
      return;
    }
    dispatched.current = true;
    let error: unknown = null; let unknown = false;
    try { ({ error } = await recoveryAuth().updateUser({ password })); } catch { unknown = true; }
    dispatched.current = false;
    const text = unknown ? "The password change was sent but its result could not be confirmed. No automatic retry was made; try signing in to check."
      : error && errorCode(error) === "insufficient_aal" ? "The sign-in service requires an authenticator check for this account before a password change. The password was not changed."
      : error && errorCode(error) === "reauthentication_needed" ? "The sign-in service requires a separate reauthentication code, which this page does not request. The password was not changed."
      : error ? "The password change was sent and was not accepted."
      : "Password updated.";
    // A replacement session remounts this page; scope the outcome to the initiating account.
    if (!alive.current || changedDuringSubmit.current) { if (changedDuringSubmit.current) bound.current = null; }
    if (!alive.current || changedDuringSubmit.current) publishLateOutcome(target, `${text} (from an earlier recovery form)`);
    if (!alive.current) return;
    if (operation.current !== op) { move("closed", `Cancelled after sending: ${text}`); return; }
    revokeOperation();
    if (!error && !unknown) {
      bound.current = null; retireRecoverySession(sessionOf(target));
      let ended = true;
      try { const r = await recoveryAuth().signOut({ scope: "local" }); if (r.error) ended = false; } catch { ended = false; }
      move("done", ended ? "Password updated. Sign in with your new password." : "Password updated. The recovery session could not be ended here; sign in with your new password.");
      return;
    }
    if (unknown || changedDuringSubmit.current) { bound.current = null; move("closed", unknown ? text : "The password change was not confirmed and the session changed. Open a new recovery link."); return; }
    if (errorCode(error) === "insufficient_aal" || errorCode(error) === "reauthentication_needed") { bound.current = null; move("closed", text); return; }
    move("ready", "The password change was not accepted. Check the requirements and try again.");
  }

  async function verifyFactor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phaseRef.current !== "mfa" || !factorRef.current || !bound.current) return;
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    if (!/^\d{6}$/.test(code)) { setMessage("Enter the 6-digit code from your authenticator app."); return; }
    const target = bound.current; const version = ++generation.current;
    move("verifying", "");
    let ok = false;
    try { const r = await recoveryAuth().mfa.challengeAndVerify({ factorId: factorRef.current, code }); ok = !r.error; } catch { ok = false; }
    if (!alive.current || version !== generation.current || currentPhase() !== "verifying") return;
    let st: RecoveryState = null;
    try { st = ok ? await currentState() : null; } catch { st = null; }
    if (!alive.current || version !== generation.current || currentPhase() !== "verifying") return;
    if (ok && st && st.identity === target && !st.factorId) { move("ready", ""); return; }
    if (ok) { bound.current = null; move("closed", "The recovery session changed during verification. Open a new recovery link."); return; }
    move("mfa", "That code was not accepted. Enter the current code to try again.");
  }

  const formOpen = phase === "ready" || phase === "submitting";
  return <main className="max-w-md mx-auto p-6 space-y-4"><h1 className="text-2xl font-bold">Reset password</h1>
    {phase === "checking" && <p role="status">Checking your recovery link…</p>}
    {formOpen && <form onSubmit={submit} className="space-y-4"><Label htmlFor="new-password">New password</Label><Input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} required disabled={phase === "submitting"} /><Label htmlFor="confirm-password">Confirm password</Label><Input id="confirm-password" name="confirm" type="password" autoComplete="new-password" required disabled={phase === "submitting"} /><Button disabled={phase === "submitting"}>Set new password</Button></form>}
    {(phase === "mfa" || phase === "verifying") && <form onSubmit={verifyFactor} className="space-y-4"><Label htmlFor="recovery-mfa-code">Authenticator code</Label><Input id="recovery-mfa-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required disabled={phase === "verifying"} /><Button disabled={phase === "verifying"}>Verify code</Button></form>}
    {message && <p role="status">{message}</p>}
    {phase === "done"
      ? <Button onClick={()=>navigate("/auth",{replace:true})}>Sign in</Button>
      : <Button variant="outline" onClick={()=>void cancel()}>Cancel and return to sign in</Button>}
  </main>;
}
