import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import NotesPanel from "@/components/admin/NotesPanel";
import StatusBadge from "@/components/admin/StatusBadge";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";
import { Link } from "react-router-dom";
import { CheckCircle2, XCircle, FileEdit, ExternalLink, Clock, MapPin, Video, Loader2, Inbox, MessageSquare, ChevronRight } from "lucide-react";

type Ev = Record<string, any>;

const STATUS_FLOW: { value: string; label: string; tone: string }[] = [
  { value: "draft", label: "Draft", tone: "bg-muted text-muted-foreground" },
  { value: "pending", label: "Pending", tone: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200" },
  { value: "published", label: "Published", tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200" },
  { value: "rejected", label: "Rejected", tone: "bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-200" },
];

export default function PendingApprovalQueue({ onChange }: { onChange?: () => void }) {
  const [rows, setRows] = useState<Ev[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<Ev | null>(null);
  const [noteCounts, setNoteCounts] = useState<Map<string, number>>(new Map());

  const [rejectDlg, setRejectDlg] = useState<Ev | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("events")
      .select("id, title, slug, status, starts_at, ends_at, city, location, cover_image, organizer_id, venue_id, business_id, external_url, virtual_url, is_virtual, is_free, category, description, rejection_reason, created_at, submitter_id")
      .in("status", ["draft", "pending"] as any)
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    const list = (data || []) as Ev[];
    setRows(list);
    setLoading(false);
    if (list.length > 0) setActive((curr) => curr && list.find((r) => r.id === curr.id) || list[0]);
    else setActive(null);

    // Note counts
    if (list.length > 0) {
      const { data: notes } = await (supabase.from("admin_notes" as any) as any)
        .select("record_id")
        .eq("record_table", "events")
        .in("record_id", list.map((r) => r.id));
      const m = new Map<string, number>();
      (notes || []).forEach((n: any) => m.set(n.record_id, (m.get(n.record_id) || 0) + 1));
      setNoteCounts(m);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const setStatus = async (e: Ev, next: string, reason?: string) => {
    setBusy(true);
    const patch: any = { status: next };
    if (next === "rejected") patch.rejection_reason = reason || null;
    if (next === "published") patch.rejection_reason = null;
    const { error } = await supabase.from("events").update(patch).eq("id", e.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await logAudit({ action: `status:${next}`, module: "events", record_table: "events", record_id: e.id, diff: patch });
    await (supabase.from("event_moderation_logs") as any).insert({
      event_id: e.id,
      action: next,
      reason: reason || null,
    });
    toast.success(`Marked ${next}`);
    onChange?.();
    await load();
  };

  const approve = (e: Ev) => setStatus(e, "published");
  const sendBackToDraft = (e: Ev) => setStatus(e, "draft");
  const openReject = (e: Ev) => { setRejectDlg(e); setRejectReason(""); };
  const confirmReject = async () => {
    if (!rejectDlg) return;
    if (!rejectReason.trim()) { toast.error("Provide a rejection reason"); return; }
    await setStatus(rejectDlg, "rejected", rejectReason.trim());
    setRejectDlg(null);
  };

  if (loading) {
    return <Card className="p-8 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading queue…</Card>;
  }

  if (rows.length === 0) {
    return (
      <Card className="p-10 text-center text-sm text-muted-foreground">
        <Inbox className="h-8 w-8 mx-auto mb-3 opacity-50" />
        Queue is empty — no draft or pending events.
      </Card>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4">
        {/* Queue list */}
        <Card className="overflow-hidden">
          <div className="px-4 py-2.5 border-b border-border flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Queue</div>
            <Badge variant="secondary">{rows.length}</Badge>
          </div>
          <ul className="divide-y divide-border max-h-[70vh] overflow-y-auto">
            {rows.map((r) => {
              const isActive = active?.id === r.id;
              const notes = noteCounts.get(r.id) || 0;
              return (
                <li key={r.id}>
                  <button
                    onClick={() => setActive(r)}
                    className={`w-full text-left px-4 py-3 hover:bg-muted/40 transition-colors ${isActive ? "bg-muted/60" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-sm truncate">{r.title || "Untitled event"}</div>
                        <div className="text-xs text-muted-foreground mt-0.5 truncate">
                          {r.starts_at ? new Date(r.starts_at).toLocaleString() : "No date"}
                          {r.city && ` · ${r.city}`}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <StatusBadge status={r.status} />
                        {notes > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                            <MessageSquare className="h-3 w-3" />{notes}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* Active detail + actions */}
        {active && (
          <Card className="overflow-hidden flex flex-col max-h-[78vh]">
            <div className="flex items-start gap-3 p-4 border-b border-border">
              {active.cover_image ? (
                <img src={active.cover_image} alt="" className="h-20 w-32 object-cover rounded shrink-0" />
              ) : (
                <div className="h-20 w-32 rounded bg-muted shrink-0 flex items-center justify-center text-xs text-muted-foreground">No image</div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold truncate">{active.title}</h2>
                  <StatusBadge status={active.status} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground space-y-0.5">
                  <div className="flex items-center gap-1.5"><Clock className="h-3 w-3" />{active.starts_at ? new Date(active.starts_at).toLocaleString() : "No start time"}</div>
                  <div className="flex items-center gap-1.5">
                    {active.is_virtual ? <Video className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                    {active.location || active.city || (active.is_virtual ? "Virtual" : "Location TBD")}
                  </div>
                  {active.category && <div className="capitalize">Category · {active.category}</div>}
                  {!active.is_free && active.external_url && (
                    <div><a href={active.external_url} target="_blank" rel="noreferrer" className="text-primary underline inline-flex items-center gap-1"><ExternalLink className="h-3 w-3" />Ticket link</a></div>
                  )}
                </div>
              </div>
            </div>

            {/* Status flow */}
            <div className="px-4 py-3 border-b border-border">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Status flow</div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {STATUS_FLOW.map((s, idx) => (
                  <div key={s.value} className="flex items-center gap-1.5">
                    <span className={`text-[11px] px-2 py-1 rounded-full font-medium ${active.status === s.value ? s.tone : "bg-muted/40 text-muted-foreground"}`}>
                      {s.label}
                    </span>
                    {idx < STATUS_FLOW.length - 1 && <ChevronRight className="h-3 w-3 text-muted-foreground/60" />}
                  </div>
                ))}
              </div>
              {active.status === "rejected" && active.rejection_reason && (
                <div className="mt-2 text-xs rounded-md bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 p-2 text-rose-800 dark:text-rose-200">
                  <strong>Rejection reason:</strong> {active.rejection_reason}
                </div>
              )}
            </div>

            {/* Action bar */}
            <div className="px-4 py-3 border-b border-border flex flex-wrap gap-2">
              <Button onClick={() => approve(active)} disabled={busy || active.status === "published"} className="bg-emerald-600 hover:bg-emerald-600/90">
                <CheckCircle2 className="h-4 w-4 mr-1.5" />Approve & publish
              </Button>
              <Button variant="outline" onClick={() => openReject(active)} disabled={busy} className="text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/30">
                <XCircle className="h-4 w-4 mr-1.5" />Reject
              </Button>
              <Button variant="outline" onClick={() => sendBackToDraft(active)} disabled={busy || active.status === "draft"}>
                <FileEdit className="h-4 w-4 mr-1.5" />Send back to draft
              </Button>
              {active.slug && (
                <Button asChild variant="ghost" size="sm" className="ml-auto">
                  <Link to={`/events/${active.slug}`} target="_blank"><ExternalLink className="h-3.5 w-3.5 mr-1" />Preview</Link>
                </Button>
              )}
            </div>

            {/* Body + notes */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {active.description && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Description</div>
                  <p className="text-sm whitespace-pre-wrap">{active.description}</p>
                </div>
              )}
              <NotesPanel recordTable="events" recordId={active.id} />
            </div>
          </Card>
        )}
      </div>

      <Dialog open={!!rejectDlg} onOpenChange={(v) => !v && setRejectDlg(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject submission</DialogTitle>
            <DialogDescription>
              Provide a reason — this is saved to the moderation log and shown to the submitter.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reason" className="text-xs">Rejection reason</Label>
            <Textarea id="reason" rows={4} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. Duplicate listing, low-quality image, missing venue details…" />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRejectDlg(null)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmReject} disabled={busy}>
              {busy && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}Confirm rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
