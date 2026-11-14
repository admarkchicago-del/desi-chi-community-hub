import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Loader2, ShieldQuestion, Upload, FileText, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  CLAIM_STATUS_COPY, ClaimStatus, OPEN_CLAIM_STATUSES,
  EVIDENCE_ACCEPT, uploadClaimEvidence, validateEvidenceFile,
} from "@/lib/directory/claims";

export interface PortalClaim {
  id: string;
  business_id: string;
  status: string;
  created_at: string;
  reviewed_at: string | null;
  business_name?: string | null;
  verification_request_reason?: string | null;
  verification_requested_at?: string | null;
  decision_reason?: string | null;
}

const toneClass: Record<string, string> = {
  info: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  warn: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  success: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  error: "bg-destructive/10 text-destructive",
  muted: "bg-muted text-muted-foreground",
};

/**
 * Live claim status for the owner portal. Shows only claimant-safe copy —
 * internal admin notes, staff findings and risk flags are revoked at the
 * column level in the database and never reach this component.
 */
export default function OwnerClaims({ claims, userId, onChanged }: {
  claims: PortalClaim[];
  userId: string;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [responding, setResponding] = useState<string | null>(null);
  const [response, setResponse] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [cancelling, setCancelling] = useState<PortalClaim | null>(null);

  if (!claims.length) return null;

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next: File[] = [];
    for (const f of Array.from(list)) {
      const err = validateEvidenceFile(f);
      if (err) { toast.error(`${f.name}: ${err}`); continue; }
      next.push(f);
    }
    setFiles((prev) => [...prev, ...next].slice(0, 5));
  };

  const withdraw = async (claim: PortalClaim) => {
    setBusy(claim.id);
    const { error } = await supabase.rpc("cancel_own_claim", { _claim_id: claim.id, _reason: "Withdrawn by claimant" });
    setBusy(null);
    setCancelling(null);
    if (error) { toast.error(error.message); return; }
    toast.success("Request withdrawn");
    onChanged();
  };

  const sendResponse = async (claim: PortalClaim) => {
    if (response.trim().length < 5 && files.length === 0) {
      toast.error("Add a note or attach a document");
      return;
    }
    setBusy(claim.id);
    try {
      const paths = files.length ? await uploadClaimEvidence(userId, files) : null;
      const { error } = await supabase.rpc("respond_to_verification_request", {
        _claim_id: claim.id,
        _response: response.trim(),
        _evidence_paths: paths,
      });
      if (error) throw new Error(error.message);
      toast.success("Verification sent to Desi Herald");
      setResponding(null); setResponse(""); setFiles([]);
      onChanged();
    } catch (e: any) {
      toast.error(e.message || "Could not send verification");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <CardContent className="p-4 md:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldQuestion className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold">Ownership requests</p>
        </div>

        {claims.map((c) => {
          const status = c.status as ClaimStatus;
          const copy = CLAIM_STATUS_COPY[status];
          const open = OPEN_CLAIM_STATUSES.includes(status);
          return (
            <div key={c.id} className="rounded-lg border p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-sm">{c.business_name || "Business listing"}</span>
                <Badge variant="secondary" className={toneClass[copy?.tone || "muted"]}>{copy?.label || c.status}</Badge>
                <span className="text-xs text-muted-foreground">
                  Submitted {new Date(c.created_at).toLocaleDateString()}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{copy?.message}</p>

              {status === "verification_required" && (
                <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 space-y-2">
                  <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                    <span>{c.verification_request_reason || "Desi Herald needs additional verification for this request."}</span>
                  </div>
                  {responding === c.id ? (
                    <div className="space-y-2">
                      <Label htmlFor={`resp-${c.id}`} className="text-xs">Your response</Label>
                      <Textarea id={`resp-${c.id}`} rows={3} maxLength={2000} value={response}
                        onChange={(e) => setResponse(e.target.value)} placeholder="Explain how you can be verified, or attach a document." />
                      <label className="flex items-center gap-2 rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground cursor-pointer hover:bg-muted/40">
                        <Upload className="h-3.5 w-3.5" /> Attach document (PNG, JPG, PDF · max 10 MB)
                        <input type="file" multiple accept={EVIDENCE_ACCEPT} className="sr-only" onChange={(e) => addFiles(e.target.files)} />
                      </label>
                      {files.map((f, i) => (
                        <div key={`${f.name}-${i}`} className="flex items-center gap-2 text-xs bg-muted/50 rounded px-2 py-1">
                          <FileText className="h-3.5 w-3.5" /><span className="truncate flex-1">{f.name}</span>
                          <button type="button" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}><X className="h-3.5 w-3.5" /></button>
                        </div>
                      ))}
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => sendResponse(c)} disabled={busy === c.id}>
                          {busy === c.id && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />} Send verification
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => { setResponding(null); setResponse(""); setFiles([]); }}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setResponding(c.id)}>Provide verification</Button>
                  )}
                </div>
              )}

              {status === "rejected" && c.decision_reason && (
                <p className="text-xs text-muted-foreground">Reason: {c.decision_reason}</p>
              )}

              {open && (
                <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive"
                  onClick={() => setCancelling(c)} disabled={busy === c.id}>
                  Withdraw request
                </Button>
              )}
            </div>
          );
        })}
      </CardContent>

      <AlertDialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Withdraw ownership request?</AlertDialogTitle>
            <AlertDialogDescription>
              Your claim for {cancelling?.business_name || "this listing"} will be closed. You can submit a new request later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep request</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => cancelling && withdraw(cancelling)}
            >
              Withdraw request
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
