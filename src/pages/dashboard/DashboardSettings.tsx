import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { securityRpc } from "@/lib/account/security";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

type Factor = {id:string;friendly_name?:string;status:string};
type Summary = {fresh_mfa:boolean;session:{created_at:string;expires_at:string|null;assurance:string}|null;other_sessions:number|null};

export default function DashboardSettings() {
  const {user,signOut}=useAuth();
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [factors,setFactors]=useState<Factor[]>([]);
  const [enrollment,setEnrollment]=useState<{id:string;qr:string}|null>(null);
  const [code,setCode]=useState("");
  const [summary,setSummary]=useState<Summary|null>(null);
  const [locale,setLocale]=useState("en-US");
  const [timezone,setTimezone]=useState("America/Chicago");
  const [name,setName]=useState("");
  const [requests,setRequests]=useState<{kind:string;status:string}[]>([]);
  async function refresh() {
    if (!user) return;
    const state=await securityRpc<Summary>("account_security_summary_v1");
    setSummary(state);
    const mfa=await supabase.auth.mfa.listFactors();
    if(mfa.error) throw mfa.error;
    setFactors(mfa.data.totp);
  }
  useEffect(()=>{
    let alive=true;
    if(!user) return;
    void (async()=>{
      try {
        await refresh();
        const [profile,prefs,privacy]=await Promise.all([
          supabase.from("profiles").select("display_name").eq("user_id",user.id).maybeSingle(),
          supabase.from("account_preferences_v1").select("locale,timezone").eq("user_id",user.id).maybeSingle(),
          supabase.from("account_privacy_requests_v1").select("kind,status").eq("user_id",user.id),
        ]);
        if(!alive)return;
        if(profile.error||prefs.error||privacy.error) throw profile.error||prefs.error||privacy.error;
        setName(profile.data?.display_name||"");setLocale(prefs.data?.locale||"en-US");setTimezone(prefs.data?.timezone||"America/Chicago");setRequests(privacy.data||[]);
      }catch(error){if(alive)setMessage(error instanceof Error?error.message:"Account security is unavailable.");}
    })();
    return()=>{alive=false;setEnrollment(null);setCode("");};
  },[user?.id]);
  async function run(action:()=>Promise<void>) {
    setBusy(true);setMessage("");
    try{await action();await refresh();}catch(error){setMessage(error instanceof Error?error.message:"Request failed.");}finally{setBusy(false);}
  }
  async function enroll(){
    await run(async()=>{
      const result=await supabase.auth.mfa.enroll({factorType:"totp",friendlyName:"Authenticator",issuer:"DesiHerald"});
      if(result.error)throw result.error;
      setEnrollment({id:result.data.id,qr:result.data.totp.qr_code});
    });
  }
  async function verify(id:string){await run(async()=>{
    const result=await supabase.auth.mfa.challengeAndVerify({factorId:id,code});
    if(result.error)throw result.error;
    setEnrollment(null);setCode("");setMessage("Authenticator verified.");
  });}
  async function cancelEnrollment(){if(!enrollment)return;const id=enrollment.id;await run(async()=>{const result=await supabase.auth.mfa.unenroll({factorId:id});if(result.error)throw result.error;setEnrollment(null);setCode("");});}
  async function preferenceSave(){await run(async()=>{
    if(!user)return;
    try{new Intl.DateTimeFormat(locale,{timeZone:timezone});}catch{throw new Error("Choose a valid language and time zone.");}
    const result=await supabase.from("account_preferences_v1").upsert({user_id:user.id,locale,timezone});if(result.error)throw result.error;
    setMessage("Preferences saved.");
  });}
  async function privacy(kind:"export"|"closure"){await run(async()=>{
    await securityRpc("account_privacy_request_v1",{_kind:kind});
    const result=await supabase.from("account_privacy_requests_v1").select("kind,status");if(result.error)throw result.error;
    setRequests(result.data||[]);setMessage("Request recorded for review. No data has been deleted or exported.");
  });}
  if(!user)return null;
  return <div className="space-y-6 max-w-3xl"><h1 className="text-2xl font-bold">Account &amp; security</h1><p role="status" className="text-sm text-muted-foreground">{message}</p>
    <Tabs defaultValue="account"><TabsList className="flex-wrap h-auto"><TabsTrigger value="account">Account</TabsTrigger><TabsTrigger value="security">Security</TabsTrigger><TabsTrigger value="preferences">Preferences</TabsTrigger><TabsTrigger value="privacy">Privacy</TabsTrigger></TabsList>
    <TabsContent value="account" className="space-y-5 pt-4"><h2 className="font-semibold">Your profile</h2><Label htmlFor="display-name">Display name</Label><Input id="display-name" value={name} maxLength={80} onChange={e=>setName(e.target.value)}/><Button disabled={busy} onClick={()=>run(async()=>{const result=await supabase.from("profiles").update({display_name:name.trim()}).eq("user_id",user.id);if(result.error)throw result.error;setMessage("Profile saved.");})}>Save profile</Button>
      <div className="border-t pt-4 space-y-2"><h2 className="font-semibold">Sign-in methods</h2><p className="text-sm break-all">{user.email}</p><p className="text-sm">Email {user.email_confirmed_at?"confirmed":"not confirmed"}</p>{user.identities?.map(identity=><Badge key={identity.id} variant="secondary" className="mr-2">{identity.provider}</Badge>)}<p className="text-sm text-muted-foreground">Email changes and identity linking are unavailable until provider verification and recovery safeguards are validated.</p></div>
    </TabsContent>
    <TabsContent value="security" className="space-y-6 pt-4">
      <section className="space-y-3"><h2 className="font-semibold">Password</h2><p className="text-sm text-muted-foreground">Password changes are disabled in isolated staging. Recovery requires a valid recovery link.</p><Button asChild variant="outline"><Link to="/auth">Password recovery</Link></Button></section>
      <section className="space-y-3 border-t pt-4"><h2 className="font-semibold">Authenticator</h2><p className="text-sm">{summary?.fresh_mfa?"Recent authenticator verification active":"Verify your authenticator before privileged actions."}</p>
        {factors.filter(f=>f.status==="verified").map(f=><div key={f.id} className="flex flex-wrap items-center gap-3"><Badge variant="secondary">{f.friendly_name||"Authenticator"}</Badge><Button disabled={busy||!/^\d{6}$/.test(code)} onClick={()=>verify(f.id)}>Verify</Button></div>)}
        <Label htmlFor="totp-code">Authenticator code</Label><Input id="totp-code" value={code} autoComplete="one-time-code" inputMode="numeric" maxLength={6} onChange={e=>setCode(e.target.value.replace(/\D/g,""))}/>
        {enrollment?<div className="space-y-3"><img src={enrollment.qr} width={200} height={200} alt="Authenticator setup QR code"/><Button disabled={busy||!/^\d{6}$/.test(code)} onClick={()=>verify(enrollment.id)}>Confirm enrollment</Button><Button variant="outline" disabled={busy} onClick={cancelEnrollment}>Cancel setup</Button></div>:<Button variant="outline" disabled={busy} onClick={enroll}>Add authenticator</Button>}
        <p className="text-sm text-muted-foreground">Factor removal and backup recovery are unavailable here; no backup codes are generated.</p>
      </section>
      <section className="space-y-3 border-t pt-4"><h2 className="font-semibold">Current session</h2>{summary?.session?<><p className="text-sm">Started {new Date(summary.session.created_at).toLocaleString()} · {summary.session.assurance}</p><p className="text-sm">{summary.other_sessions} other session(s)</p></>:<p>Session review unavailable for this preview sign-in.</p>}<div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>run(refresh)}>Refresh security status</Button><Button variant="outline" disabled={busy||!summary?.fresh_mfa} onClick={()=>run(async()=>{if(!summary?.fresh_mfa)throw new Error("Recent authenticator verification required");const result=await supabase.auth.signOut({scope:"others"});if(result.error)throw result.error;setMessage("Other refresh sessions signed out. Existing access tokens may remain valid until expiry.");})}>Sign out other sessions</Button><Button variant="outline" onClick={()=>void signOut()}>Sign out this session</Button></div><p className="text-sm text-muted-foreground">Selective device revocation and passkeys are unavailable. Revoked access tokens may remain valid until expiry; privileged actions also check the live session.</p></section>
    </TabsContent>
    <TabsContent value="preferences" className="space-y-4 pt-4"><Label htmlFor="locale">Language</Label><Input id="locale" value={locale} onChange={e=>setLocale(e.target.value)}/><Label htmlFor="timezone">Time zone</Label><Input id="timezone" value={timezone} onChange={e=>setTimezone(e.target.value)}/><Button disabled={busy} onClick={preferenceSave}>Save preferences</Button></TabsContent>
    <TabsContent value="privacy" className="space-y-4 pt-4"><h2 className="font-semibold">Private data and closure</h2><p className="text-sm text-muted-foreground">Requests require review of ownership and retained financial records. Closure never immediately deletes your account.</p><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>privacy("export")}>Request private-data export</Button><Button variant="outline" disabled={busy} onClick={()=>{if(window.confirm("Request a closure review? Your account and data will not be deleted."))void privacy("closure");}}>Request account closure review</Button></div>{requests.map((request,i)=><p key={i} className="text-sm">{request.kind}: {request.status.replace(/_/g," ")}</p>)}</TabsContent></Tabs></div>;
}