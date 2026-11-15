import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callbackOrigin, recoveryIdentity } from "@/lib/account/authSafety";

type Phase = "checking" | "ready" | "submitting" | "done" | "closed";

// A provider identity change remounts this page mid-request; the late outcome is still reported truthfully.
let lateOutcome: string | null = null;
const outcomeSubscribers = new Set<(text: string) => void>();
function publishLateOutcome(text: string) { lateOutcome = text; outcomeSubscribers.forEach(fn => fn(text)); }

/**
 * Recovery form bound to one verified recovery identity (user + provider session, fresh recovery AMR).
 * Validation runs on mount from the persisted session, so reload and provider remounts work without the
 * one-shot PASSWORD_RECOVERY event. A replacement session never inherits a pending form.
 */
export default function ResetPassword() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [message, setMessage] = useState("");
  const generation = useRef(0);
  const bound = useRef<string | null>(null);
  const phaseRef = useRef<Phase>("checking");
  const changedDuringSubmit = useRef(false);
  const alive = useRef(true);
  const navigate = useNavigate();
  const move = (next: Phase, text?: string) => { phaseRef.current = next; if (alive.current) { setPhase(next); if (text !== undefined) setMessage(text); } };

  async function currentIdentity(): Promise<string | null> {
    const claims = await supabase.auth.getClaims();
    const user = await supabase.auth.getUser();
    if (claims.error || user.error) return null;
    return recoveryIdentity(claims.data?.claims as Record<string, unknown> | undefined, user.data.user?.id);
  }

  useEffect(() => {
    alive.current = true;
    const showLate = (text: string) => { lateOutcome = null; if (alive.current) setMessage(text); };
    outcomeSubscribers.add(showLate);
    if (lateOutcome) showLate(lateOutcome);
    try { callbackOrigin(window.location.origin); } catch { move("closed", "Password recovery is not available on this address."); return; }
    const validate = async (version: number) => {
      try {
        const identity = await currentIdentity();
        if (!alive.current || version !== generation.current) return;
        if (phaseRef.current === "done" || phaseRef.current === "closed" || phaseRef.current === "submitting") return;
        if (!identity) { bound.current = null; move("closed", "Open a valid, recent password-recovery link to continue."); return; }
        if (bound.current && bound.current !== identity) { bound.current = null; move("closed", "A different session replaced this recovery. Open a new recovery link."); return; }
        bound.current = identity; move("ready");
      } catch {
        if (alive.current && version === generation.current && phaseRef.current !== "done") { bound.current = null; move("closed", "This recovery session could not be verified."); }
      }
    };
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (phaseRef.current === "done" || phaseRef.current === "closed") return;
      if (phaseRef.current === "submitting") { if (event !== "USER_UPDATED" && event !== "TOKEN_REFRESHED") changedDuringSubmit.current = true; return; }
      const version = ++generation.current;
      if (event === "SIGNED_OUT") { bound.current = null; move("closed", "The recovery session ended. Open a new recovery link."); return; }
      setTimeout(() => { void validate(version); }, 0);
    });
    void validate(generation.current);
    return () => { alive.current = false; generation.current++; bound.current = null; outcomeSubscribers.delete(showLate); data.subscription.unsubscribe(); };
  }, []);

  async function cancel() {
    // Cancels this form immediately. Provider link revocation is not implied.
    const hadRecovery = bound.current !== null;
    generation.current++; bound.current = null; move("closed", "Recovery form cancelled.");
    window.history.replaceState(null, "", window.location.pathname);
    if (hadRecovery) {
      try { const result = await supabase.auth.signOut({scope:"local"}); if (result.error) throw result.error; }
      catch { move("closed", "Recovery form cancelled. Session sign-out could not be confirmed; the original link is not revoked."); return; }
    }
    navigate("/auth", {replace:true});
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phaseRef.current !== "ready") return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    if (password.length < 8 || password !== form.get("confirm")) { setMessage("Use at least eight characters and matching passwords."); return; }
    const target = bound.current;
    changedDuringSubmit.current = false;
    move("submitting", "");
    try {
      const identity = await currentIdentity();
      if (!alive.current) return;
      if (!target || identity !== target || changedDuringSubmit.current) { bound.current = null; move("closed", "This recovery session is no longer valid. Open a new recovery link."); return; }
      const { error } = await supabase.auth.updateUser({ password });
      if (!alive.current) { publishLateOutcome(error ? "An earlier password change was not confirmed before your session changed." : "An earlier password change was confirmed before your session changed."); return; }
      // Report the provider outcome truthfully; a confirmed change is final and never re-enables the form.
      if (!error) { bound.current = null; move("done", "Password updated. You can now continue to your account."); return; }
      if (changedDuringSubmit.current) { bound.current = null; move("closed", "The password change was not confirmed and the session changed. Open a new recovery link."); return; }
      move("ready", "The password change was not accepted. Check the requirements and try again.");
    } catch {
      if (!alive.current) { publishLateOutcome("An earlier password change could not be confirmed before your session changed."); return; }
      bound.current = null;
      move("closed", "The password change could not be confirmed. No automatic retry was made; try signing in to check.");
    }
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
