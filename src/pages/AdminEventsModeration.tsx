import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { CheckCircle2, XCircle, MessageSquare, ExternalLink, PencilLine, BadgeCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { eventErrorMessage, fetchModerationLog, reviewEvent, stateMeta, toneClass } from "@/lib/events/workflow";

type Tab = "pending" | "correction_required" | "approved" | "rejected" | "draft";

const TABS: { value: Tab; label: string }[] = [
  { value: "pending", label: "Awaiting review" },
  { value: "correction_required", label: "Changes requested" },
  { value: "approved", label: "Published" },
  { value: "rejected", label: "Not approved" },
  { value: "draft", label: "Drafts" },
];

export default function AdminEventsModeration() {
  const [tab, setTab] = useState<Tab>("pending");
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [decisionFor, setDecisionFor] = useState<{ event: any; kind: "reject" | "request_correction" } | null>(null);
  const [notes, setNotes] = useState("");
  const [logFor, setLogFor] = useState<any | null>(null);
  const [logs, setLogs] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: dbError } = await supabase.rpc("admin_events_queue", { _moderation_status: tab });
    if (dbError) {
      setEvents([]);
      setError(eventErrorMessage(dbError));
    } else {
      setEvents((data ?? []) as any[]);
    }
    setLoading(false);
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  const decide = async (event: any, kind: "approve" | "reject" | "request_correction", note?: string) => {
    setBusy(event.id);
    try {
      const res = await reviewEvent(event.id, kind, note);
      toast.success(
        kind === "approve" ? "Event approved and published"
          : kind === "reject" ? "Event rejected"
          : "Changes requested from the organizer",
        { description: `Now: ${stateMeta(res.moderation_status).label}` },
      );
      setDecisionFor(null);
      setNotes("");
      await load();
    } catch (err) {
      toast.error(eventErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const openLog = async (e: any) => {
    setLogFor(e);
    try {
      setLogs(await fetchModerationLog(e.id));
    } catch (err) {
      toast.error(eventErrorMessage(err));
      setLogs([]);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Header />
      <main className="container py-8">
        <h1 className="text-2xl md:text-3xl font-bold mb-2">Event moderation</h1>
        <p className="text-muted-foreground mb-6">Review organizer submissions before they go live.</p>

        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList className="flex-wrap h-auto">
            {TABS.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}
          </TabsList>

          <TabsContent value={tab} className="mt-6">
            {error ? (
              <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-sm text-destructive">{error}</div>
            ) : loading ? (
              <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-2xl bg-muted animate-pulse" />)}</div>
            ) : events.length === 0 ? (
              <div className="text-center py-12 border rounded-2xl text-muted-foreground">Nothing in this queue.</div>
            ) : (
              <ul className="space-y-3">
                {events.map((e) => {
                  const meta = stateMeta(e.moderation_status);
                  return (
                    <li key={e.id} className="rounded-2xl border bg-card p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold">{e.title}</h3>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${toneClass(meta.tone)}`}>{meta.label}</span>
                            {e.cancelled_at && <Badge variant="outline">Cancelled</Badge>}
                            {e.is_test && <Badge variant="outline">Test</Badge>}
                          </div>
                          <div className="text-sm text-muted-foreground mt-1">
                            {new Date(e.starts_at).toLocaleString()} • {e.city || e.location || (e.is_virtual ? "Online" : "TBA")}
                          </div>
                          <div className="text-sm mt-1 flex items-center gap-1.5">
                            <span className="text-muted-foreground">Organizer:</span>
                            <span className="font-medium">{e.organizer_name ?? e.business_name ?? "—"}</span>
                            {e.organizer_verified && <BadgeCheck className="h-3.5 w-3.5 text-primary" />}
                            {e.organizer_email && <span className="text-xs text-muted-foreground">· {e.organizer_email}</span>}
                          </div>
                          <p className="text-sm text-muted-foreground mt-2 line-clamp-2 max-w-2xl">{e.description}</p>
                          {e.external_url && (
                            <a href={e.external_url} target="_blank" rel="noreferrer" className="text-xs text-primary underline mt-1 inline-block">
                              Registration link
                            </a>
                          )}
                          {e.correction_notes && <div className="text-xs text-amber-600 mt-1">Requested: {e.correction_notes}</div>}
                          {e.rejection_reason && <div className="text-xs text-destructive mt-1">Reason: {e.rejection_reason}</div>}
                        </div>
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={`/events/${e.slug}`} target="_blank" rel="noreferrer">
                            Preview <ExternalLink className="h-3 w-3 ml-1" />
                          </Link>
                        </Button>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {e.moderation_status !== "approved" && (
                          <Button size="sm" disabled={busy === e.id} onClick={() => decide(e, "approve")}>
                            <CheckCircle2 className="h-4 w-4 mr-1" /> Approve & publish
                          </Button>
                        )}
                        <Button size="sm" variant="outline" disabled={busy === e.id} onClick={() => setDecisionFor({ event: e, kind: "request_correction" })}>
                          <PencilLine className="h-4 w-4 mr-1" /> Request changes
                        </Button>
                        {e.moderation_status !== "rejected" && (
                          <Button size="sm" variant="destructive" disabled={busy === e.id} onClick={() => setDecisionFor({ event: e, kind: "reject" })}>
                            <XCircle className="h-4 w-4 mr-1" /> Reject
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => openLog(e)}>
                          <MessageSquare className="h-4 w-4 mr-1" /> History
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={!!decisionFor} onOpenChange={(o) => { if (!o) { setDecisionFor(null); setNotes(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {decisionFor?.kind === "reject" ? "Reject" : "Request changes to"} "{decisionFor?.event?.title}"
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {decisionFor?.kind === "reject"
              ? "The organizer sees this reason and can fix and resubmit."
              : "Tell the organizer exactly what to change. The event returns to their dashboard for edits."}
          </p>
          <Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Be specific — this is shown to the organizer." />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecisionFor(null)}>Cancel</Button>
            <Button
              variant={decisionFor?.kind === "reject" ? "destructive" : "default"}
              disabled={!notes.trim() || !!busy}
              onClick={() => decisionFor && decide(decisionFor.event, decisionFor.kind, notes.trim())}
            >
              {decisionFor?.kind === "reject" ? "Reject event" : "Send request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!logFor} onOpenChange={(o) => !o && setLogFor(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Moderation history — {logFor?.title}</DialogTitle></DialogHeader>
          <div className="max-h-72 overflow-y-auto space-y-2 text-sm">
            {logs.length === 0 ? (
              <p className="text-muted-foreground">No history yet.</p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="rounded border p-2">
                  <div className="font-medium capitalize">{String(l.action).replace(/_/g, " ")}</div>
                  {l.notes && <div className="text-muted-foreground">{l.notes}</div>}
                  <div className="text-xs text-muted-foreground mt-1">{new Date(l.created_at).toLocaleString()}</div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Footer />
      <MobileNav />
    </div>
  );
}
