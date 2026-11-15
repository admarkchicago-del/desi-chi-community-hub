import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { recentRecovery } from "@/lib/account/authSafety";

export default function ResetPassword() {
  const [recovery, setRecovery] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    let alive = true;
    const type = new URLSearchParams(window.location.hash.slice(1)).get("type");
    const validate = async () => {
      const version = ++generation.current;
      const claims = await supabase.auth.getClaims();
      const user = await supabase.auth.getUser();
      if (alive && version === generation.current) setRecovery(!claims.error && !user.error && !!user.data.user && claims.data?.claims.sub === user.data.user.id && recentRecovery(claims.data?.claims.amr));
    };
    const { data } = supabase.auth.onAuthStateChange((event) => { generation.current++; setRecovery(false); if (event === "PASSWORD_RECOVERY") setTimeout(()=> { if (alive) void validate(); },0); });
    if (type === "recovery") void validate();
    return () => { alive = false; generation.current++; data.subscription.unsubscribe(); };
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    if (password.length < 8 || password !== form.get("confirm")) { setMessage("Use at least eight characters and matching passwords."); return; }
    if (!recovery) return;
    setBusy(true);
    const version = generation.current;
    try {
      const claims = await supabase.auth.getClaims(); const user = await supabase.auth.getUser();
      if (version !== generation.current) return;
      if (claims.error || user.error || !user.data.user || claims.data?.claims.sub !== user.data.user.id || !recentRecovery(claims.data?.claims.amr)) { setRecovery(false); setMessage("This recovery session is no longer valid."); return; }
      const {error} = await supabase.auth.updateUser({password});
      if (version !== generation.current) return;
      if (error) setMessage("The password change could not be confirmed. Request a new recovery link.");
      else { setRecovery(false); setMessage("Password updated. Return to your account when ready."); }
    } catch { if (version === generation.current) setMessage("The password change could not be confirmed. No automatic retry was made."); }
    finally { if (version === generation.current) setBusy(false); }
  }
  return <main className="max-w-md mx-auto p-6 space-y-4"><h1 className="text-2xl font-bold">Reset password</h1>
    {recovery ? <form onSubmit={submit} className="space-y-4"><Label htmlFor="new-password">New password</Label><Input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} required /><Label htmlFor="confirm-password">Confirm password</Label><Input id="confirm-password" name="confirm" type="password" autoComplete="new-password" required /><Button disabled={busy}>Set new password</Button></form> : <p>{message || "Open a valid password-recovery link to continue."}</p>}
    {recovery && <p role="status">{message}</p>}<Button asChild variant="outline"><Link to="/auth">Cancel and return to sign in</Link></Button></main>;
}