import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callbackOrigin, recoveryIdentity } from "@/lib/account/authSafety";
import { clearRecoveryIntent, readRecoveryIntent } from "@/lib/account/recoveryIntent";

function mfaRequired(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === "insufficient_aal" || code === "reauthentication_needed";
}

type Phase = "checking" | "ready" | "submitting" | "done" | "closed";

// A remount mid-request still reports the late outcome, but only to the same account that started it.
// It persists across provider remounts until that account starts a new submission.
let lateOutcome: { userId: string; text: string } | null = null;
const outcomeSubscribers = new Set<() => void>();
function publishLateOutcome(identity: string, text: string) {
  lateOutcome = { userId: identity.split(":")[0], text };
  outcomeSubscribers.forEach(fn => fn());
}

/**
 * Recovery form bound to one verified recovery identity (user + provider session, fresh recovery AMR).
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

  async function currentIdentity(): Promise<string | null> {
    const claims = await supabase.auth.getClaims();
    const user = await supabase.auth.getUser();
    if (claims.error || user.error) return null;
    return recoveryIdentity(claims.data?.claims as Record<string, unknown> | undefined, user.data.user?.id, readRecoveryIntent());
  }

  useEffect(() => {
    alive.current = true;
    try { callbackOrigin(window.location.origin); } catch { move("closed", "Password recovery is not available on this address."); return () => { alive.current = false; }; }
    const showLate = () => {
      const userId = bound.current?.split(":")[0];
      if (alive.current && lateOutcome && userId && lateOutcome.userId === userId) setMessage(lateOutcome.text);
    };
    outcomeSubscribers.add(showLate);
    const validate = async (version: number) => {
      try {
        const identity = await currentIdentity();
        if (!alive.current || version !== generation.current) return;
        if (phaseRef.current === "done" || phaseRef.current === "closed" || phaseRef.current === "submitting") return;
        if (!identity) { bound.current = null; move("closed", "Open a valid, recent password-recovery link to continue."); return; }
        if (bound.current && bound.current !== identity) { bound.current = null; revokeOperation(); move("closed", "A different session replaced this recovery. Open a new recovery link."); return; }
        bound.current = identity; move("ready"); showLate();
      } catch {
        if (alive.current && version === generation.current && phaseRef.current !== "done") { bound.current = null; move("closed", "This recovery session could not be verified."); }
      }
    };
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (phaseRef.current === "done" || phaseRef.current === "closed") return;
      if (phaseRef.current === "submitting") {
        if (event !== "USER_UPDATED" && event !== "TOKEN_REFRESHED") { changedDuringSubmit.current = true; if (!dispatched.current) revokeOperation(); }
        return;
      }
      const version = ++generation.current;
      if (event === "SIGNED_OUT") { bound.current = null; move("closed", "The recovery session ended. Open a new recovery link."); return; }
      setTimeout(() => { void validate(version); }, 0);
    });
    void validate(generation.current);
    return () => { alive.current = false; generation.current++; revokeOperation(); bound.current = null; outcomeSubscribers.delete(showLate); data.subscription.unsubscribe(); };
  }, []);

  async function cancel() {
    // Cancels this form. A password change already sent to the provider cannot be recalled,
    // and provider link revocation is not implied.
    const inFlight = phaseRef.current === "submitting" && dispatched.current;
    const hadRecovery = bound.current !== null;
    generation.current++; revokeOperation(); bound.current = null; if (!inFlight) clearRecoveryIntent();
    move("closed", inFlight ? "Cancelled. A password change was already sent and cannot be recalled; its result will be shown here." : "Recovery form cancelled.");
    window.history.replaceState(null, "", window.location.pathname);
    if (hadRecovery && !inFlight) {
      try { const result = await supabase.auth.signOut({scope:"local"}); if (result.error) throw result.error; }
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
    try { ({ error } = await supabase.auth.updateUser({ password })); } catch { unknown = true; }
    dispatched.current = false;
    const text = unknown ? "The password change was sent but its result could not be confirmed. No automatic retry was made; try signing in to check."
      : error && mfaRequired(error) ? "The sign-in service requires an authenticator check for this account before a password change. The password was not changed."
      : error ? "The password change was sent and was not accepted."
      : "Password updated.";
    // A replacement session remounts this page; scope the outcome to the initiating account.
    if (!alive.current || changedDuringSubmit.current) { if (changedDuringSubmit.current) bound.current = null; }
    if (!alive.current || changedDuringSubmit.current) publishLateOutcome(target, `${text} (from an earlier recovery form)`);
    if (!alive.current) return;
    if (operation.current !== op) { move("closed", `Cancelled after sending: ${text}`); return; }
    revokeOperation();
    if (!error && !unknown) { bound.current = null; clearRecoveryIntent(); move("done", "Password updated. You can now continue to your account."); return; }
    if (unknown || changedDuringSubmit.current) { bound.current = null; move("closed", unknown ? text : "The password change was not confirmed and the session changed. Open a new recovery link."); return; }
    if (mfaRequired(error)) { bound.current = null; move("closed", text); return; }
    move("ready", "The password change was not accepted. Check the requirements and try again.");
  }

  const formOpen = phase === "ready" || phase === "submitting";
  return <main className="max-w-md mx-auto p-6 space-y-4"><h1 className="text-2xl font-bold">Reset password</h1>
    {phase === "checking" && <p role="status">Checking your recovery link…</p>}
    {formOpen && <form onSubmit={submit} className="space-y-4"><Label htmlFor="new-password">New password</Label><Input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} required disabled={phase === "submitting"} /><Label htmlFor="confirm-password">Confirm password</Label><Input id="confirm-password" name="confirm" type="password" autoComplete="new-password" required disabled={phase === "submitting"} /><Button disabled={phase === "submitting"}>Set new password</Button></form>}
    {message && <p role="status">{message}</p>}
    {phase === "done"
      ? <Button onClick={()=>navigate("/dashboard",{replace:true})}>Continue to your account</Button>
      : <Button variant="outline" onClick={()=>void cancel()}>Cancel and return to sign in</Button>}
  </main>;
}
