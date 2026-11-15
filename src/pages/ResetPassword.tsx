import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { callbackOrigin, recoveryIdentity } from "@/lib/account/authSafety";

export default function ResetPassword() {
  const [recovery, setRecovery] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const bound = useRef<string | null>(null);
  const navigate = useNavigate();
  useEffect(() => {
    let alive = true;
    try { callbackOrigin(window.location.origin); } catch { return; }
    const type = new URLSearchParams(window.location.hash.slice(1)).get("type");
    const validate = async (version: number) => {
      if (!alive || version !== generation.current) return;
      try {
        const claims = await supabase.auth.getClaims();
        const user = await supabase.auth.getUser();
        if (!alive || version !== generation.current) return;
        bound.current = !claims.error && !user.error ? recoveryIdentity(claims.data?.claims, user.data.user?.id) : null;
        setRecovery(!!bound.current);
      } catch { if (alive && version === generation.current) { bound.current = null; setRecovery(false); setBusy(false); } }
    };
    const { data } = supabase.auth.onAuthStateChange((event) => {
      const version = ++generation.current; bound.current = null; setRecovery(false); setBusy(false);
      if (event === "PASSWORD_RECOVERY") setTimeout(()=> { void validate(version); },0);
    });
    if (type === "recovery") void validate(generation.current);
    return () => { alive = false; generation.current++; bound.current = null; data.subscription.unsubscribe(); };
  }, []);
  async function cancel() {
    // Cancel this form immediately. Provider link revocation is not implied.
    const hadRecovery = bound.current !== null;
    generation.current++; bound.current = null; setRecovery(false); setBusy(false);
    window.history.replaceState(null, "", window.location.pathname);
    if (hadRecovery) {
      try { const result = await supabase.auth.signOut({scope:"local"}); if (result.error) throw result.error; }
      catch { setMessage("Recovery form cancelled. Session sign-out could not be confirmed; the original link is not revoked."); return; }
    }
    navigate("/auth", {replace:true});
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    if (password.length < 8 || password !== form.get("confirm")) { setMessage("Use at least eight characters and matching passwords."); return; }
    if (!recovery) return;
    setBusy(true);
    const version = generation.current;
    const target = bound.current;
    try {
      const claims = await supabase.auth.getClaims(); const user = await supabase.auth.getUser();
      if (version !== generation.current) return;
      if (!target || claims.error || user.error || recoveryIdentity(claims.data?.claims, user.data.user?.id) !== target) { bound.current=null; setRecovery(false); setMessage("This recovery session is no longer valid."); return; }
      const {error} = await supabase.auth.updateUser({password});
      // USER_UPDATED may invalidate this form during the provider call; never re-enable it.
      if (version !== generation.current) return;
      if (error) setMessage("The password change could not be confirmed. Request a new recovery link.");
      else { setRecovery(false); setMessage("Password updated. Return to your account when ready."); }
    } catch { if (version === generation.current) setMessage("The password change could not be confirmed. No automatic retry was made."); }
    finally { if (version === generation.current) setBusy(false); }
  }
  return <main className="max-w-md mx-auto p-6 space-y-4"><h1 className="text-2xl font-bold">Reset password</h1>
    {recovery ? <form onSubmit={submit} className="space-y-4"><Label htmlFor="new-password">New password</Label><Input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} required /><Label htmlFor="confirm-password">Confirm password</Label><Input id="confirm-password" name="confirm" type="password" autoComplete="new-password" required /><Button disabled={busy}>Set new password</Button></form> : <p>{message || "Open a valid password-recovery link to continue."}</p>}
    {recovery && <p role="status">{message}</p>}<Button variant="outline" onClick={()=>void cancel()}>Cancel and return to sign in</Button></main>;
}