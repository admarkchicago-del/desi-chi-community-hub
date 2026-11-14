import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertTriangle, BarChart3, Calendar, CheckCircle2, Clock, Eye, MapPin, Pencil, Plus, Send, UserCog, XCircle,
} from "lucide-react";
import StatCard from "@/components/dashboard/StatCard";
import EmptyState from "@/components/dashboard/EmptyState";
import { toast } from "sonner";
import { useMyEvents, useMyOrganizers, type OrganizerEvent } from "@/hooks/useOrganizer";
import { cancelEvent, eventErrorMessage, stateMeta, submitEventForReview, toneClass } from "@/lib/events/workflow";

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Date TBA";

export default function DashboardEvents() {
  const { events, loading, error, refetch } = useMyEvents();
  const { organizers, loading: orgLoading } = useMyOrganizers();
  const [tab, setTab] = useState("active");
  const [busy, setBusy] = useState<string | null>(null);
  const [cancelFor, setCancelFor] = useState<OrganizerEvent | null>(null);
  const [reason, setReason] = useState("");

  const groups = useMemo(() => {
    const live = events.filter((e) => !e.cancelled_at && e.moderation_status === "approved");
    const inReview = events.filter((e) => !e.cancelled_at && ["pending", "correction_required", "rejected"].includes(e.moderation_status));
    const drafts = events.filter((e) => !e.cancelled_at && e.moderation_status === "draft");
    const closed = events.filter((e) => e.cancelled_at || e.moderation_status === "archived");
    return { live, inReview, drafts, closed };
  }, [events]);

  const needsAttention = events.filter(
    (e) => !e.cancelled_at && ["correction_required", "rejected"].includes(e.moderation_status),
  );

  const doSubmit = async (e: OrganizerEvent) => {
    setBusy(e.id);
    try {
      const res = await submitEventForReview(e.id);
      toast.success("Submitted for review", { description: stateMeta(res.moderation_status).label });
      await refetch();
    } catch (err) {
      toast.error(eventErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const doCancel = async () => {
    if (!cancelFor) return;
    setBusy(cancelFor.id);
    try {
      await cancelEvent(cancelFor.id, reason.trim());
      toast.success("Event cancelled", { description: "Attendees will see a cancellation notice." });
      setCancelFor(null);
      setReason("");
      await refetch();
    } catch (err) {
      toast.error(eventErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const EventRow = ({ e }: { e: OrganizerEvent }) => {
    const meta = stateMeta(e.cancelled_at ? "archived" : e.moderation_status);
    return (
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${toneClass(e.cancelled_at ? "muted" : meta.tone)}`}>
                {e.cancelled_at ? "Cancelled" : meta.label}
              </span>
              <span className="text-xs text-muted-foreground capitalize">{e.category?.replace(/_/g, " ")}</span>
              {e.organizer_name && <span className="text-xs text-muted-foreground">· {e.organizer_name}</span>}
            </div>
            <h3 className="font-semibold mt-1 truncate">{e.title}</h3>
            <div className="text-xs text-muted-foreground flex items-center gap-1 mt-1"><Clock className="h-3 w-3" />{fmt(e.starts_at)}</div>
            <div className="text-xs text-muted-foreground flex items-center gap-1">
              <MapPin className="h-3 w-3" />{[e.location, e.city].filter(Boolean).join(", ") || "Online"}
            </div>
            {e.correction_notes && (
              <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-xs">
                <span className="font-semibold">Changes requested:</span> {e.correction_notes}
              </div>
            )}
            {e.moderation_status === "rejected" && e.rejection_reason && (
              <div className="mt-2 rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-xs">
                <span className="font-semibold">Not approved:</span> {e.rejection_reason}
              </div>
            )}
            {e.cancelled_at && e.cancellation_reason && (
              <div className="mt-2 rounded-lg border bg-muted p-2 text-xs">Cancelled: {e.cancellation_reason}</div>
            )}
            {e.moderation_status === "approved" && !e.cancelled_at && (
              <div className="text-xs text-muted-foreground mt-2 inline-flex items-center gap-1">
                <Eye className="h-3 w-3" />{e.view_count ?? 0} views
              </div>
            )}
          </div>
          <div className="flex md:flex-col gap-2 shrink-0 flex-wrap">
            {!e.cancelled_at && (
              <Button size="sm" variant="outline" asChild>
                <Link to={`/events/submit?id=${e.id}`}><Pencil className="h-3.5 w-3.5 mr-1" />Edit</Link>
              </Button>
            )}
            {!e.cancelled_at && ["draft", "correction_required", "rejected"].includes(e.moderation_status) && (
              <Button size="sm" disabled={busy === e.id} onClick={() => doSubmit(e)}>
                <Send className="h-3.5 w-3.5 mr-1" />Submit
              </Button>
            )}
            {e.moderation_status === "approved" && !e.cancelled_at && (
              <Button size="sm" variant="ghost" asChild>
                <Link to={`/events/${e.slug}`}><Eye className="h-3.5 w-3.5 mr-1" />View live</Link>
              </Button>
            )}
            {!e.cancelled_at && (
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setCancelFor(e)}>
                <XCircle className="h-3.5 w-3.5 mr-1" />Cancel
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  const List = ({ items, empty }: { items: OrganizerEvent[]; empty: React.ReactNode }) =>
    items.length === 0 ? <>{empty}</> : <div className="space-y-3">{items.map((e) => <EventRow key={e.id} e={e} />)}</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My events</h1>
          <p className="text-sm text-muted-foreground">Create, submit and manage the events you organize.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild><Link to="/dashboard/events/organizer"><UserCog className="h-4 w-4 mr-1.5" />Organizer profile</Link></Button>
          <Button asChild><Link to="/events/submit"><Plus className="h-4 w-4 mr-1.5" />Create event</Link></Button>
        </div>
      </div>

      {!orgLoading && organizers.length === 0 && (
        <Card>
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <div className="font-semibold">Set up your organizer profile</div>
              <p className="text-muted-foreground">You need an organizer identity before you can publish events.</p>
            </div>
            <Button asChild size="sm"><Link to="/dashboard/events/organizer">Get started</Link></Button>
          </CardContent>
        </Card>
      )}

      {needsAttention.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 text-amber-600" />
          <span>{needsAttention.length} event{needsAttention.length === 1 ? "" : "s"} need your attention before they can go live.</span>
        </div>
      )}

      {error && <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard icon={CheckCircle2} label="Published" value={groups.live.length} hint="live on DesiHerald" />
        <StatCard icon={Clock} label="In review" value={groups.inReview.length} hint={`${needsAttention.length} need action`} />
        <StatCard icon={Calendar} label="Drafts" value={groups.drafts.length} hint="not submitted yet" />
        <StatCard icon={BarChart3} label="Total views" value={events.reduce((s, e) => s + Number(e.view_count ?? 0), 0)} hint="published events" />
      </div>

      {loading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-xl bg-muted animate-pulse" />)}</div>
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="active">Published <span className="ml-1.5 text-[11px] text-muted-foreground">{groups.live.length}</span></TabsTrigger>
            <TabsTrigger value="review">In review <span className="ml-1.5 text-[11px] text-muted-foreground">{groups.inReview.length}</span></TabsTrigger>
            <TabsTrigger value="drafts">Drafts <span className="ml-1.5 text-[11px] text-muted-foreground">{groups.drafts.length}</span></TabsTrigger>
            <TabsTrigger value="closed">Cancelled <span className="ml-1.5 text-[11px] text-muted-foreground">{groups.closed.length}</span></TabsTrigger>
          </TabsList>

          <TabsContent value="active" className="mt-4">
            <List items={groups.live} empty={<EmptyState icon={Calendar} title="Nothing published yet" description="Once an event is approved it appears here with its live link and view count." ctaLabel="Create event" ctaHref="/events/submit" />} />
          </TabsContent>
          <TabsContent value="review" className="mt-4">
            <List items={groups.inReview} empty={<EmptyState icon={Clock} title="No events in review" description="Submitted events show up here while our team reviews them." />} />
          </TabsContent>
          <TabsContent value="drafts" className="mt-4">
            <List items={groups.drafts} empty={<EmptyState icon={Pencil} title="No drafts" description="Start an event and save it as a draft — nothing is public until you submit and we approve it." ctaLabel="Create event" ctaHref="/events/submit" />} />
          </TabsContent>
          <TabsContent value="closed" className="mt-4">
            <List items={groups.closed} empty={<EmptyState icon={XCircle} title="Nothing cancelled" description="Cancelled and archived events are kept here for your records." />} />
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={!!cancelFor} onOpenChange={(o) => { if (!o) { setCancelFor(null); setReason(""); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Cancel "{cancelFor?.title}"?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            The event stays visible with a cancellation notice so attendees aren't left guessing. This can't be undone.
          </p>
          <Textarea rows={3} placeholder="Why is this event cancelled? (shown publicly)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelFor(null)}>Keep event</Button>
            <Button variant="destructive" disabled={!reason.trim() || !!busy} onClick={doCancel}>Cancel event</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
