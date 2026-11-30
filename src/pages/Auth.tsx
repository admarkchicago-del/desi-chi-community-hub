import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { toast } from "sonner";
import { Shield } from "lucide-react";
import { Mail, Lock, User as UserIcon, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { requestRecoveryEmail } from "@/lib/account/recoveryClient";
import { lovable } from "@/integrations/lovable/index";
import { beginExplicitSignIn, useAuth } from "@/hooks/useAuth";
import { isStagingCopy, resolveBackend, STAGING_BACKEND_ORIGIN } from "@/lib/staging/environment";
import { classifyTarget, firstPartyDraftUrl, lastAuthTransport, resetAuthTransport } from "@/lib/staging/transportDiag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { safeReturnPath, callbackOrigin, neutralEmailResponse } from "@/lib/account/authSafety";

const signInSchema = z.object({
  email: z.string().trim().email("Invalid email").max(255),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});
const signUpSchema = signInSchema.extend({
  displayName: z.string().trim().min(2, "Name too short").max(80),
});

const STAFF_ROLES = ["admin", "editor", "sales_admin", "moderator"] as const;

async function resolvePostLoginPath(userId: string, requestedRedirect: string): Promise<string> {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  const roles = (data || []).map((r: any) => r.role as string);
  const isStaff = roles.some((r) => (STAFF_ROLES as readonly string[]).includes(r));
  if (requestedRedirect === "/admin") {
    if (isStaff) return "/admin";
    toast.error("Your account does not have admin access.");
    return "/dashboard";
  }
  // Auto-route staff to /admin when they sign in.
  if (isStaff) return "/admin";
  // Non-staff users default to their personal dashboard when no explicit redirect was given.
  if (!requestedRedirect || requestedRedirect === "/") return "/dashboard";
  return safeReturnPath(requestedRedirect);
}

const Auth = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = safeReturnPath(params.get("redirect"));
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [notice, setNotice] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      const path = await resolvePostLoginPath(user.id, redirect);
      if (alive) navigate(path, { replace: true });
    })();
    return () => { alive = false; };
  }, [user, navigate, redirect]);

  const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = signInSchema.safeParse({
      email: form.get("email"), password: form.get("password"),
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setLoading(true);
    resetAuthTransport();
    try {
    beginExplicitSignIn();
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email as string,
      password: parsed.data.password as string,
    });
    if (error) { toast.error("Unable to sign in. Check your credentials or account access." + stagingRef(error)); return; }
    // Navigation belongs to the verified AuthProvider identity effect, not a raw sign-in response.
    } catch (err) { toast.error("Unable to sign in. Check your credentials or account access." + stagingRef(err)); }
    finally { setLoading(false); }
  };

  // STAGING-ONLY: fixed-format status/code label so testers can report failures without secrets.
  const stagingRef = (e: unknown): string => {
    if (!isStagingCopy()) return "";
    const o = (e ?? {}) as { status?: unknown; code?: unknown; name?: unknown };
    const code = typeof o.code === "string" && /^[a-z0-9_]{1,48}$/.test(o.code) ? o.code : (o.name === "TypeError" ? "network_blocked" : o.name === "AuthRetryableFetchError" ? "network_failed" : "unknown");
    const status = typeof o.status === "number" ? o.status : 0;
    const t = lastAuthTransport();
    return ` (staging ref: ${status}/${code}; transport: ${t.stage}@${t.target})`;
  };

  // STAGING-ONLY: which backend this build's sign-in calls resolve to, and whether this address passes the callback check.
  const stagingTarget = (() => {
    if (!isStagingCopy()) return null;
    const base = String(resolveBackend().url ?? "");
    const resolved = firstPartyDraftUrl(base.replace(/\/$/, "") + "/auth/v1/", window.location.host, window.location.origin);
    const target = classifyTarget(resolved, window.location.origin);
    let callback = "pass";
    try { callbackOrigin(window.location.origin); } catch { callback = "fail"; }
    const label = target === "first_party" || target === "draft_direct" ? `isolated draft (${target})` : target === "staging" || base.startsWith(STAGING_BACKEND_ORIGIN) ? "existing staging" : "other";
    return `Staging check: backend ${label}; callback ${callback}`;
  })();

  const handleSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = signUpSchema.safeParse({
      email: form.get("email"), password: form.get("password"), displayName: form.get("displayName"),
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setLoading(true);
    resetAuthTransport();
    let redirectTo: string;
    try { redirectTo = callbackOrigin(window.location.origin); }
    catch { setNotice(neutralEmailResponse + (isStagingCopy() ? " (staging ref: 0/untrusted_callback_origin; transport: none@other)" : "")); setLoading(false); return; }
    try {
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: redirectTo,
        data: { display_name: parsed.data.displayName },
      },
    });
    if (error) setNotice(neutralEmailResponse + stagingRef(error));
    else if (data.session) setNotice("Account created. Your session is being verified.");
    else setNotice(neutralEmailResponse);
    } catch (err) { setNotice(neutralEmailResponse + stagingRef(err)); }
    finally { setLoading(false); }
  };

  async function emailAction(kind: "recovery" | "resend") {
    if (Date.now() < cooldown) return;
    const email = window.document.querySelector<HTMLInputElement>('input[name="email"]')?.value.trim();
    if (!email || !z.string().email().safeParse(email).success) { setNotice("Enter a valid email address first."); return; }
    setEmailBusy(true); setCooldown(Date.now()+60000);
    resetAuthTransport();
    let origin: string;
    try { origin = callbackOrigin(window.location.origin); }
    catch { setNotice(neutralEmailResponse + (isStagingCopy() ? " (staging ref: 0/untrusted_callback_origin; transport: none@other)" : "")); setEmailBusy(false); return; }
    try {
      if (kind==="recovery") await requestRecoveryEmail(email,origin+"/reset-password");
      else { const { error } = await supabase.auth.resend({type:"signup",email,options:{emailRedirectTo:origin}}); if (error) { setNotice(neutralEmailResponse + stagingRef(error)); return; } }
      setNotice(kind==="recovery" ? `${neutralEmailResponse} Open only the newest recovery email, in this same browser.` : neutralEmailResponse);
    } catch (err) { setNotice(neutralEmailResponse + stagingRef(err)); }
    finally {setEmailBusy(false);}
  }

  const handleGoogle = async () => {
    // STAGING-ONLY: preserve implementation without enabling external provider egress.
    if (isStagingCopy()) { setNotice("Google sign-in is disabled in isolated staging."); return; }
    setLoading(true);
    try {
      beginExplicitSignIn();
      sessionStorage.setItem("desiherald.auth.return",JSON.stringify({path:redirect,expires:Date.now()+600000}));
      const result = await lovable.auth.signInWithOAuth("google", {redirect_uri:callbackOrigin(window.location.origin)});
      if (result.error) {sessionStorage.removeItem("desiherald.auth.return"); setNotice("Google sign-in was cancelled or could not finish.");}
    } catch {sessionStorage.removeItem("desiherald.auth.return");setNotice("Google sign-in could not finish.");}
    finally {setLoading(false);}
  };

  return (
    <div className="min-h-screen bg-muted/40 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to DesiHerald
        </Link>
        <div className="bg-card border border-border/60 rounded-2xl shadow-card p-6 md:p-8">
          <h1 className="text-2xl font-bold text-secondary">Welcome to DesiHerald</h1>
          <p className="text-sm text-muted-foreground mt-1">Sign in to leave reviews, claim listings, and more.</p>

          <Tabs value={tab} onValueChange={(v) => setTab(v as "signin" | "signup")} className="mt-6">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <form onSubmit={handleSignIn} className="space-y-4 mt-4">
                <Field id="email" label="Email" type="email" icon={Mail} placeholder="you@example.com" />
                <Field id="password" label="Password" type="password" icon={Lock} placeholder="••••••••" />
                <Button type="submit" variant="hero" className="w-full" disabled={loading}>
                  {loading ? "Signing in…" : "Sign in"}
                </Button>
              </form>
              <div className="flex flex-wrap gap-2 mt-3"><Button type="button" variant="link" disabled={emailBusy} onClick={()=>emailAction("recovery")}>Forgot password?</Button><Button type="button" variant="link" disabled={emailBusy} onClick={()=>emailAction("resend")}>Resend confirmation</Button></div>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-4 mt-4">
                <Field id="displayName" label="Your name" type="text" icon={UserIcon} placeholder="Priya Sharma" />
                <Field id="email" label="Email" type="email" icon={Mail} placeholder="you@example.com" />
                <Field id="password" label="Password" type="password" icon={Lock} placeholder="At least 6 characters" />
                <Button type="submit" variant="hero" className="w-full" disabled={loading}>
                  {loading ? "Creating account…" : "Create account"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
          {stagingTarget && <p className="text-xs text-muted-foreground mt-3" data-testid="staging-auth-target">{stagingTarget}</p>}
          <p role="status" className="text-sm mt-3">{notice || (params.has("error") ? "Sign-in was cancelled or the link expired." : "")}</p>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
            <div className="relative flex justify-center"><span className="bg-card px-3 text-xs text-muted-foreground uppercase tracking-wider">or</span></div>
          </div>

          <Button variant="outline" className="w-full" onClick={handleGoogle} disabled={loading}>
            <svg className="h-4 w-4" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
            Continue with Google
          </Button>

          {redirect !== "/admin" && (
            <Link
              to="/auth?redirect=/admin"
              className="flex items-center justify-center gap-2 w-full mt-3 text-sm font-medium text-primary hover:text-primary/80 transition-colors"
            >
              <Shield className="h-4 w-4" />
              Sign in to Admin Panel
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

const Field = ({ id, label, type, icon: Icon, placeholder }: { id: string; label: string; type: string; icon: React.ComponentType<{ className?: string }>; placeholder?: string }) => (
  <div>
    <Label htmlFor={id}>{label}</Label>
    <div className="relative mt-1.5">
      <Icon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input id={id} name={id} type={type} required placeholder={placeholder} className="pl-9" />
    </div>
  </div>
);

export default Auth;
