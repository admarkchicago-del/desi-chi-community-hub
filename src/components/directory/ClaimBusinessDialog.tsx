import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Loader2, CheckCircle2, AlertTriangle, Upload, X, FileText } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  CLAIM_RELATIONSHIPS, VERIFICATION_METHODS, CLAIM_STATUS_COPY, ClaimStatus,
  EVIDENCE_ACCEPT, uploadClaimEvidence, validateEvidenceFile,
} from "@/lib/directory/claims";

const claimSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(100),
  relationship: z.string().trim().min(2, "Select your relationship to the business"),
  phone: z.string().trim().min(7, "Enter a contact phone number").max(30),
  email: z.string().trim().email("Enter a valid email").max(255),
  verification_method: z.string().trim().min(2, "Choose a verification method"),
  proof_url: z.string().trim().url("Enter a valid URL").max(500).optional().or(z.literal("")),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
});

type Props = { businessId: string; businessName: string; alreadyClaimed: boolean };

const ClaimBusinessDialog = ({ businessId, businessName, alreadyClaimed }: Props) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [existing, setExisting] = useState<{ status: ClaimStatus } | null>(null);
  const [relationship, setRelationship] = useState<string>("owner");
  const [method, setMethod] = useState<string>("business_email");
  const [files, setFiles] = useState<File[]>([]);

  useEffect(() => {
    if (!user || !open) return;
    supabase.from("business_claims")
      .select("status")
      .eq("business_id", businessId)
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => setExisting((data as any) ?? null));
  }, [user, open, businessId]);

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

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    const form = new FormData(e.currentTarget);
    const parsed = claimSchema.safeParse({
      full_name: form.get("full_name"),
      relationship,
      phone: form.get("phone"),
      email: form.get("email"),
      verification_method: method,
      proof_url: form.get("proof_url"),
      message: form.get("message"),
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }

    setSubmitting(true);
    try {
      const evidence = files.length ? await uploadClaimEvidence(user.id, files) : [];
      // The business id is passed as an argument but ownership is resolved
      // server-side from auth.uid(); the payload can never grant ownership.
      const { data, error } = await supabase.rpc("submit_business_claim", {
        _business_id: businessId,
        _full_name: parsed.data.full_name,
        _relationship: parsed.data.relationship as any,
        _phone: parsed.data.phone,
        _email: parsed.data.email,
        _verification_method: parsed.data.verification_method as any,
        _message: parsed.data.message || null,
        _proof_url: parsed.data.proof_url || null,
        _evidence_paths: evidence,
      });
      if (error) throw new Error(error.message);
      const row: any = Array.isArray(data) ? data[0] : data;
      setExisting({ status: (row?.status || "pending") as ClaimStatus });
      setFiles([]);
      toast.success(
        alreadyClaimed
          ? "Request submitted — this listing is already claimed, so extra verification is required."
          : "Claim submitted — we'll review and reach out shortly.",
      );
    } catch (err: any) {
      toast.error(err.message || "Could not submit your claim");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full">
          <ShieldCheck className="h-4 w-4" /> {alreadyClaimed ? "Request ownership" : "Claim this listing"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{alreadyClaimed ? "Request ownership of" : "Claim"} {businessName}</DialogTitle>
          <DialogDescription>
            Tell us about your role at this business and how we can verify it. Our team reviews every request.
          </DialogDescription>
        </DialogHeader>

        {alreadyClaimed && !existing && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>This business is already claimed. Your request will require additional verification and a Desi Herald admin must approve any ownership transfer.</span>
          </div>
        )}

        {!user ? (
          <div className="text-sm text-muted-foreground">
            Please <Link to={`/auth?redirect=${encodeURIComponent(window.location.pathname)}`} className="text-primary font-semibold hover:underline">sign in</Link> to claim a listing.
          </div>
        ) : existing ? (
          <div className="bg-muted/40 rounded-xl p-4 flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-primary mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold text-secondary text-sm">{CLAIM_STATUS_COPY[existing.status]?.label || existing.status}</div>
              <p className="text-xs text-muted-foreground mt-1">{CLAIM_STATUS_COPY[existing.status]?.message}</p>
              <Link to="/dashboard/businesses" className="text-xs text-primary font-medium hover:underline mt-2 inline-block">
                Track this request in your dashboard
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="full_name">Full name</Label>
                <Input id="full_name" name="full_name" required maxLength={100} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="relationship">Relationship to business</Label>
                <Select value={relationship} onValueChange={setRelationship}>
                  <SelectTrigger id="relationship" className="mt-1.5"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CLAIM_RELATIONSHIPS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" name="phone" type="tel" required maxLength={30} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="email">Business email</Label>
                <Input id="email" name="email" type="email" required maxLength={255} className="mt-1.5" />
              </div>
            </div>
            <div>
              <Label htmlFor="method">Preferred verification method</Label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger id="method" className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {VERIFICATION_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground mt-1">
                {VERIFICATION_METHODS.find((m) => m.value === method)?.hint}
              </p>
            </div>
            <div>
              <Label htmlFor="proof_url">Proof of ownership URL <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Input id="proof_url" name="proof_url" type="url" placeholder="Website, licence record, or business profile" maxLength={500} className="mt-1.5" />
            </div>
            <div>
              <Label>Verification documents <span className="text-muted-foreground font-normal">(optional, private)</span></Label>
              <label className="mt-1.5 flex items-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-sm text-muted-foreground cursor-pointer hover:bg-muted/40">
                <Upload className="h-4 w-4" /> Add licence, utility bill or registration (PNG, JPG, PDF · max 10 MB)
                <input type="file" multiple accept={EVIDENCE_ACCEPT} className="sr-only" onChange={(e) => addFiles(e.target.files)} />
              </label>
              {files.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {files.map((f, i) => (
                    <li key={`${f.name}-${i}`} className="flex items-center gap-2 text-xs bg-muted/50 rounded px-2 py-1">
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate flex-1">{f.name}</span>
                      <button type="button" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}>
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[11px] text-muted-foreground mt-1">Documents are stored privately and are only visible to Desi Herald verification staff.</p>
            </div>
            <div>
              <Label htmlFor="message">Anything else? <span className="text-muted-foreground font-normal">(optional)</span></Label>
              <Textarea id="message" name="message" maxLength={1000} rows={3} className="mt-1.5" />
            </div>
            <Button type="submit" variant="hero" className="w-full" disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Submit claim
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ClaimBusinessDialog;
