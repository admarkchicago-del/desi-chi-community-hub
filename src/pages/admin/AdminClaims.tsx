import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ShieldCheck, ShieldAlert, Loader2, ExternalLink, FileText, Search,
  AlertTriangle, Clock, ArrowRightLeft, RefreshCw, UserMinus,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, ErrorState, parseError } from "@/components/admin/StateViews";
import { ListSkeleton } from "@/components/admin/Skeletons";
import {
  CLAIM_STATUS_COPY, ClaimStatus, OPEN_CLAIM_STATUSES, RELATIONSHIP_LABEL,
  VERIFICATION_METHODS, VERIFICATION_METHOD_LABEL, RISK_FLAG_COPY,
  signEvidence, claimAgeDays, isStaleClaim,
} from "@/lib/directory/claims";

type QueueRow = {
  id: string; business_id: string; business_name: string; business_slug: string;
  business_city: string | null; business_state: string | null; business_website: string | null;
  business_email: string | null; business_phone: string | null; business_verified: boolean;
  listing_status: string;
  user_id: string; full_name: string; email: string; phone: string;
  relationship: string; verification_method: string | null;
  message: string | null; proof_url: string | null; evidence_paths: string[];
  status: string; created_at: string; expires_at: string | null;
  review_started_at: string | null; reviewed_at: string | null; reviewer_name: string | null;
  current_owner_id: string | null; current_owner_name: string | null;
  is_transfer_request: boolean;
  risk_flags: any; staff_findings: string | null; admin_notes: string | null;
  decision_reason: string | null;
  verification_request_reason: string | null; verification_requested_at: string | null;
  verification_response: string | null; verification_responded_at: string | null;
  claimant_name: string | null;
};

const TABS: { value: string; label: string; statuses: string[] }[] = [
  { value: "open", label: "Open queue", statuses: OPEN_CLAIM_STATUSES },
  { value: "pending", label: "New", statuses: ["pending"] },
  { value: "under_review", label: "In review", statuses: ["under_review"] },
  { value: "verification_required", label: "Awaiting claimant", statuses: ["verification_required"] },
  { value: "approved", label: "Approved", statuses: ["approved"] },
  { value: "rejected", label: "Closed", statuses: ["rejected", "cancelled", "revoked"] },
];

const statusTone: Record<string, string> = {
  pending: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  under_review: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300",
  verification_required: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  approved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  rejected: "bg-destructive/10 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
  revoked: "bg-destructive/10 text-destructive",
};

/**
 * Admin claim verification & ownership operations queue (Phase D3).
 * Every decision routes through a security-definer RPC so approval,
 * ownership grant and audit logging happen atomically server-side.
 */
export default function AdminClaims() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState("open");
  const [search, setSearch] = useState(params.get("q") || "");
  const [staleOnly, setStaleOnly] = useState(false);
  const [rows, setRows] = useState<QueueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any>(null);
  const [active, setActive] = useState<QueueRow | null>(null);

  const statuses = useMemo(() => TABS.find((t) => t.value === tab)?.statuses ?? OPEN_CLAIM_STATUSES, [tab]);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const { data, error } = await supabase.rpc("admin_claim_queue", {
      _statuses: statuses,
      _search: search.trim() || undefined,
      _stale_only: staleOnly,
      _limit: 200,
      _offset: 0,
    });
    if (error) setError(error);
    else setRows((data as any[]) as QueueRow[]);
    setLoading(false);
  }, [statuses, search, staleOnly]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!active) return;
    const fresh = rows.find((r) => r.id === active.id);
    if (fresh) setActive(fresh);
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => ({
    stale: rows.filter(isStaleClaim).length,
    transfers: rows.filter((r) => r.is_transfer_request && OPEN_CLAIM_STATUSES.includes(r.status as ClaimStatus)).length,
  }), [rows]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" /> Claim Verification
          </h1>
          <p className="text-sm text-muted-foreground">
            Verify who controls each business listing, and manage ownership transfers.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      {(counts.stale > 0 || counts.transfers > 0) && (
        <div className="flex flex-wrap gap-2">
          {counts.stale > 0 && (
            <Badge variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
              <Clock className="h-3 w-3 mr-1" /> {counts.stale} pending too long
            </Badge>
          )}
          {counts.transfers > 0 && (
            <Badge variant="secondary" className="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
              <ArrowRightLeft className="h-3 w-3 mr-1" /> {counts.transfers} ownership transfer request(s)
            </Badge>
          )}
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap h-auto">
          {TABS.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search business, claimant or email"
            className="pl-8" aria-label="Search claims" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={staleOnly} onCheckedChange={(v) => setStaleOnly(!!v)} /> Stale only
        </label>
      </div>

      {loading ? (
        <ListSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={parseError(error).message} nextSteps={parseError(error).nextSteps} onRetry={load} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="No claims in this view"
          description="New ownership requests from business owners will appear here for verification."
        />
      ) : (
        <div className="space-y-2">
          {rows.map((r) => (
            <ClaimRow key={r.id} row={r} onOpen={() => setActive(r)} />
          ))}
        </div>
      )}

      <ClaimReviewDialog row={active} onClose={() => setActive(null)} onChanged={load} />
    </div>
  );
}

function ClaimRow({ row, onOpen }: { row: QueueRow; onOpen: () => void }) {
  const flags = Array.isArray(row.risk_flags) ? row.risk_flags : [];
  const stale = isStaleClaim(row);
  return (
    <Card className="hover:border-primary/40 transition cursor-pointer" onClick={onOpen}>
      <CardContent className="p-4 flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-[240px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{row.business_name}</span>
            <Badge variant="secondary" className={statusTone[row.status]}>{CLAIM_STATUS_COPY[row.status as ClaimStatus]?.label || row.status}</Badge>
            {row.is_transfer_request && (
              <Badge variant="secondary" className="bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                <ArrowRightLeft className="h-3 w-3 mr-1" /> Transfer
              </Badge>
            )}
            {stale && (
              <Badge variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                <Clock className="h-3 w-3 mr-1" /> {claimAgeDays(row.created_at)}d
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {row.full_name} · {RELATIONSHIP_LABEL[row.relationship] || row.relationship} · {row.email}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {[row.business_city, row.business_state].filter(Boolean).join(", ") || "No location"} ·
            {" "}Submitted {new Date(row.created_at).toLocaleDateString()}
            {row.reviewer_name ? ` · Reviewer ${row.reviewer_name}` : ""}
          </p>
          {flags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {flags.slice(0, 3).map((f: string) => (
                <span key={f} className="inline-flex items-center gap-1 text-[11px] rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2 py-0.5">
                  <AlertTriangle className="h-3 w-3" /> {RISK_FLAG_COPY[f] || f}
                </span>
              ))}
              {flags.length > 3 && <span className="text-[11px] text-muted-foreground">+{flags.length - 3} more</span>}
            </div>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); onOpen(); }}>Review</Button>
      </CardContent>
    </Card>
  );
}

function ClaimReviewDialog({ row, onClose, onChanged }: { row: QueueRow | null; onClose: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [findings, setFindings] = useState("");
  const [reason, setReason] = useState("");
  const [method, setMethod] = useState<string>("business_email");
  const [allowTransfer, setAllowTransfer] = useState(false);
  const [mode, setMode] = useState<null | "approve" | "reject" | "verify" | "revoke">(null);

  useEffect(() => {
    setFindings(""); setReason(""); setAllowTransfer(false); setMode(null);
    setMethod(row?.verification_method || "business_email");
  }, [row?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!row) return null;
  const flags: string[] = Array.isArray(row.risk_flags) ? row.risk_flags : [];
  const open = OPEN_CLAIM_STATUSES.includes(row.status as ClaimStatus);

  const run = async (fn: () => Promise<{ error: any }>, okMsg: string) => {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(okMsg);
    setMode(null); setReason(""); setFindings("");
    onChanged();
    onClose();
  };

  const beginReview = () => run(
    () => supabase.rpc("admin_claim_begin_review", { _claim_id: row.id }).then((r) => ({ error: r.error })) as Promise<{ error: any }>,
    "Claim moved to in-review",
  );

  const approve = () => {
    if (row.is_transfer_request && !allowTransfer) {
      toast.error("Confirm the ownership transfer checkbox before approving");
      return;
    }
    return run(
      () => supabase.rpc("admin_claim_approve", {
        _claim_id: row.id, _notes: findings.trim() || undefined, _allow_transfer: allowTransfer,
      }).then((r) => ({ error: r.error })) as Promise<{ error: any }>,
      "Claim approved and ownership granted",
    );
  };

  const reject = () => {
    if (reason.trim().length < 5) { toast.error("Give the claimant a clear reason"); return; }
    return run(
      () => supabase.rpc("admin_claim_reject", {
        _claim_id: row.id, _reason: reason.trim(), _findings: findings.trim() || undefined,
      }).then((r) => ({ error: r.error })) as Promise<{ error: any }>,
      "Claim rejected",
    );
  };

  const requestVerification = () => {
    if (reason.trim().length < 5) { toast.error("Explain what the claimant must provide"); return; }
    return run(
      () => supabase.rpc("admin_claim_request_verification", {
        _claim_id: row.id, _reason: reason.trim(), _method: method as any,
      }).then((r) => ({ error: r.error })) as Promise<{ error: any }>,
      "Verification requested from claimant",
    );
  };

  const revoke = () => {
    if (reason.trim().length < 5) { toast.error("A revocation reason is required"); return; }
    return run(
      () => supabase.rpc("admin_revoke_business_ownership", {
        _business_id: row.business_id, _reason: reason.trim(),
      }).then((r) => ({ error: r.error })) as Promise<{ error: any }>,
      "Ownership revoked",
    );
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {row.business_name}
            <Badge variant="secondary" className={statusTone[row.status]}>
              {CLAIM_STATUS_COPY[row.status as ClaimStatus]?.label || row.status}
            </Badge>
          </DialogTitle>
          <DialogDescription>
            Verify the requester's authority before granting control of this listing.
          </DialogDescription>
        </DialogHeader>

        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <section className="space-y-1">
            <p className="text-xs font-semibold uppercase text-muted-foreground">Requester</p>
            <p className="font-medium">{row.full_name}</p>
            <p className="text-muted-foreground">{RELATIONSHIP_LABEL[row.relationship] || row.relationship}</p>
            <p className="text-muted-foreground break-all">{row.email}</p>
            <p className="text-muted-foreground">{row.phone}</p>
            <p className="text-xs text-muted-foreground">
              Prefers {VERIFICATION_METHOD_LABEL[row.verification_method || ""] || "manual review"}
            </p>
          </section>
          <section className="space-y-1">
            <p className="text-xs font-semibold uppercase text-muted-foreground">Listing</p>
            <p className="text-muted-foreground">{[row.business_city, row.business_state].filter(Boolean).join(", ") || "No location"}</p>
            <p className="text-muted-foreground">Status: {row.listing_status}{row.business_verified ? " · verified" : ""}</p>
            <p className="text-muted-foreground break-all">{row.business_email || "No listing email"}</p>
            <p className="text-muted-foreground">{row.business_phone || "No listing phone"}</p>
            {row.business_website && (
              <a href={row.business_website} target="_blank" rel="noopener noreferrer" className="text-primary text-xs inline-flex items-center gap-1 hover:underline">
                Visit website <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <Link to={`/directory/${row.business_slug}`} target="_blank" className="text-primary text-xs inline-flex items-center gap-1 hover:underline">
              Open listing <ExternalLink className="h-3 w-3" />
            </Link>
          </section>
        </div>

        {row.current_owner_id && (
          <div className="rounded-md border border-indigo-500/40 bg-indigo-500/10 p-3 text-xs">
            <span className="font-semibold">Currently owned by {row.current_owner_name || "another account"}.</span>{" "}
            Approving this claim transfers control away from the existing owner.
          </div>
        )}

        {flags.length > 0 && (
          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3">
            <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4" /> Review signals
            </p>
            <ul className="mt-1.5 space-y-1 text-xs text-amber-800 dark:text-amber-300 list-disc pl-4">
              {flags.map((f) => <li key={f}>{RISK_FLAG_COPY[f] || f}</li>)}
            </ul>
          </div>
        )}

        {row.message && (
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">Claimant message</p>
            <p className="text-sm mt-1 whitespace-pre-wrap">{row.message}</p>
          </div>
        )}

        {row.verification_response && (
          <div className="rounded-md bg-muted/50 p-3">
            <p className="text-xs font-semibold uppercase text-muted-foreground">Verification response</p>
            <p className="text-sm mt-1 whitespace-pre-wrap">{row.verification_response}</p>
            {row.verification_responded_at && (
              <p className="text-[11px] text-muted-foreground mt-1">
                Received {new Date(row.verification_responded_at).toLocaleString()}
              </p>
            )}
          </div>
        )}

        <EvidenceList proofUrl={row.proof_url} paths={row.evidence_paths || []} />

        {open && (
          <div className="space-y-3 border-t pt-4">
            {row.status === "pending" && (
              <Button variant="outline" size="sm" onClick={beginReview} disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 animate-spin mr-1" />} Start review
              </Button>
            )}

            <div>
              <Label htmlFor="findings" className="text-xs">Internal findings (staff only)</Label>
              <Textarea id="findings" rows={2} maxLength={2000} value={findings} onChange={(e) => setFindings(e.target.value)}
                placeholder="What did you check? e.g. called listed number, matched domain." className="mt-1.5" />
            </div>

            {mode && mode !== "approve" && (
              <div className="space-y-2">
                <Label htmlFor="reason" className="text-xs">
                  {mode === "verify" ? "What must the claimant provide? (sent to claimant)" : "Reason (sent to claimant)"}
                </Label>
                <Textarea id="reason" rows={2} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
                {mode === "verify" && (
                  <Select value={method} onValueChange={setMethod}>
                    <SelectTrigger><SelectValue placeholder="Verification method" /></SelectTrigger>
                    <SelectContent>
                      {VERIFICATION_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {row.is_transfer_request && (
              <label className="flex items-start gap-2 text-xs rounded-md border border-destructive/40 bg-destructive/5 p-3">
                <Checkbox checked={allowTransfer} onCheckedChange={(v) => setAllowTransfer(!!v)} className="mt-0.5" />
                <span>I confirm this ownership transfer is authorised. The current owner will lose access to this listing.</span>
              </label>
            )}

            <DialogFooter className="gap-2 sm:gap-2">
              {mode === null ? (
                <>
                  <Button variant="outline" onClick={() => setMode("verify")} disabled={busy}>Request verification</Button>
                  <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setMode("reject")} disabled={busy}>Reject</Button>
                  <Button onClick={approve} disabled={busy}>
                    {busy && <Loader2 className="h-4 w-4 animate-spin mr-1" />} Approve & grant ownership
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" onClick={() => { setMode(null); setReason(""); }} disabled={busy}>Back</Button>
                  <Button
                    variant={mode === "reject" ? "destructive" : "default"}
                    onClick={mode === "reject" ? reject : requestVerification}
                    disabled={busy}
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                    {mode === "reject" ? "Reject claim" : "Send verification request"}
                  </Button>
                </>
              )}
            </DialogFooter>
          </div>
        )}

        {row.status === "approved" && row.current_owner_id && (
          <div className="border-t pt-4 space-y-2">
            <Label htmlFor="revoke-reason" className="text-xs">Revoke ownership reason</Label>
            <Textarea id="revoke-reason" rows={2} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. business sold, fraudulent claim discovered" />
            <Button variant="outline" className="text-destructive hover:text-destructive" onClick={revoke} disabled={busy}>
              <UserMinus className="h-4 w-4" /> Revoke ownership
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function EvidenceList({ proofUrl, paths }: { proofUrl: string | null; paths: string[] }) {
  const [opening, setOpening] = useState<string | null>(null);

  const openEvidence = async (path: string) => {
    setOpening(path);
    const url = await signEvidence(path);
    setOpening(null);
    if (!url) { toast.error("Could not open this document"); return; }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  if (!proofUrl && paths.length === 0) {
    return <p className="text-xs text-muted-foreground">No documents or proof link attached.</p>;
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase text-muted-foreground">Evidence</p>
      <div className="mt-1.5 space-y-1.5">
        {proofUrl && (
          <a href={proofUrl} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm text-primary hover:underline break-all">
            <ExternalLink className="h-3.5 w-3.5 shrink-0" /> {proofUrl}
          </a>
        )}
        {paths.map((p) => (
          <button key={p} type="button" onClick={() => openEvidence(p)}
            className="flex items-center gap-2 text-sm text-primary hover:underline">
            {opening === p ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
            {p.split("/").pop()}
          </button>
        ))}
      </div>
    </div>
  );
}
