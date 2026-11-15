import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { installSubmissionPrompt, installSensitiveRpcBoundary, installSubmissionIdentity, type RawRpc, type RpcResult, type SubmissionRequest } from "@/lib/account/sensitiveInvocation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export default function SensitiveSubmission() {
  const { user, session } = useAuth();
  const [request, setRequest] = useState<SubmissionRequest | null>(null);
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const resolver = useRef<((value: RpcResult) => void) | null>(null);
  const generation = useRef(0);
  const active = useRef(false);
  const pending = useRef<SubmissionRequest | null>(null);
  function close(result: RpcResult = { data: null, error: { message: "Protected action cancelled. No changes were made." } }) {
    generation.current += 1;
    pending.current?.cancel(); pending.current = null;
    resolver.current?.(result); resolver.current = null; active.current = false;
    setRequest(null); setCode(""); setVerified(false); setBusy(false); setMessage("");
  }
  useEffect(() => {
    const removeIdentity = installSubmissionIdentity(async () => {
      const { data, error } = await supabase.auth.getSession();
      const s = data.session;
      if (error || !s) return null;
      // Untrusted token claim is used only to cancel stale UI, never to authorize.
      try { const claim = JSON.parse(atob(s.access_token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))); return `${s.user.id}:${claim.session_id ?? "unsupported"}`; }
      catch { return null; }
    });
    const removeBoundary = installSensitiveRpcBoundary(supabase as unknown as { rpc: RawRpc });
    const removePrompt = installSubmissionPrompt((next) => {
      if (active.current) return Promise.resolve({ data: null, error: { message: "Finish or cancel the open protected action first." } });
      active.current = true; pending.current = next; setRequest(next); setVerified(false); setCode(""); setMessage("");
      return new Promise(resolve => { resolver.current = resolve; });
    });
    return () => { close(); removePrompt(); removeBoundary(); removeIdentity(); };
  }, []);
  useEffect(() => { close(); }, [user?.id, session?.access_token]);
  async function verify() {
    const version = generation.current; setBusy(true); setMessage("");
    try {
      const factors = await supabase.auth.mfa.listFactors();
      const factor = factors.data?.totp.find(f => f.status === "verified");
      if (factors.error || !factor) throw new Error("A verified authenticator and a supported assurance session are required. This preview sign-in cannot authorize this action.");
      const result = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
      if (result.error) throw new Error("Authenticator verification failed. No changes were made.");
      const { data, error } = await supabase.rpc("account_security_summary_v1");
      if (error || !(data as unknown as { fresh_mfa?: boolean } | null)?.fresh_mfa) throw new Error("This session cannot prove recent authenticator verification. No changes were made.");
      if (generation.current === version) { setVerified(true); setCode(""); }
    } catch (error) { if (generation.current === version) setMessage(error instanceof Error ? error.message : "Verification is unavailable."); }
    finally { if (generation.current === version) setBusy(false); }
  }
  async function submit() {
    if (!request || !verified || busy) return;
    setBusy(true); setVerified(false);
    const version = generation.current;
    try { const result = await request.submit(); if (generation.current === version) close(result); }
    catch { if (generation.current === version) close({ data: null, error: { message: "The action result could not be confirmed. Check the current record before reopening; no automatic retry was made." } }); }
  }
  return <Dialog open={!!request} onOpenChange={open => { if (!open && !busy) close(); }}><DialogContent onEscapeKeyDown={e => { if (busy) e.preventDefault(); }} onInteractOutside={e => { if (busy) e.preventDefault(); }}>
    <DialogHeader><DialogTitle>{request?.label}</DialogTitle><DialogDescription>{request?.unavailable ?? "Confirm this exact action after authenticator verification."}</DialogDescription></DialogHeader>
    {!request?.unavailable && <><dl className="max-h-56 overflow-auto space-y-2 text-sm">{Object.entries(request?.args ?? {}).map(([key, value]) => <div key={key}><dt className="font-medium">{key.replace(/^_/, "").replace(/_/g, " ")}</dt><dd className="break-all text-muted-foreground">{typeof value === "object" ? JSON.stringify(value) : String(value ?? "Not set")}</dd></div>)}</dl>
      {!verified && <><Label htmlFor="sensitive-code">Authenticator code</Label><Input id="sensitive-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} inputMode="numeric" autoComplete="one-time-code" maxLength={6}/><Button disabled={busy || !/^\d{6}$/.test(code)} onClick={() => void verify()}>Verify authenticator</Button></>}
      <Button disabled={!verified || busy} onClick={() => void submit()}>Submit action</Button></>}
    <p role="status" className="text-sm text-destructive">{message}</p><Button variant="outline" disabled={busy} onClick={() => close()}>Cancel</Button>
  </DialogContent></Dialog>;
}