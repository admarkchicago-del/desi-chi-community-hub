/**
 * DesiHerald Reels — R4 review screen (`/admin/reels/:id`).
 *
 * Single place where a moderator gets full context (media, creator history,
 * duplicate signals, reports, internal notes, audit timeline) and takes a
 * decision. All mutations are optimistic-concurrency guarded: the current
 * status is sent back to the server so two reviewers can't overwrite each other.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import ReelPosterPicker from '@/components/reels/ReelPosterPicker';
import type { ReelPosterState } from '@/lib/reels/posters';
import { useReelTelemetry } from "@/lib/reels/telemetry";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, Loader2, ShieldAlert, Flag, Clock, RotateCcw, CheckCircle2, XCircle, Archive,
  ExternalLink, Copy, History, MessageSquare, Sparkles, Megaphone, Pencil, Link2 as LinkIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { resolveReelMedia, REEL_CATEGORIES, formatReelDuration } from "@/lib/reels/api";
import {
  reelsAdmin, adminError, waitingFor, STATUS_LABEL, STATUS_TONE, AUDIT_LABEL,
  type ReelAdminStatus, type ReelCapabilities, type ReelDetailPayload, type ModerationNote, type TimelineEvent,
} from "@/lib/reels/admin";

const REJECTION_PRESETS = [
  "Video quality is too low to publish.",
  "Content doesn't fit DesiHerald community guidelines.",
  "Contains promotional content without a sponsorship arrangement.",
  "Copyright or ownership of the footage is unclear.",
  "Title or caption is misleading.",
];

export default function AdminReelReview() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [caps, setCaps] = useState<ReelCapabilities | null>(null);
  const [data, setData] = useState<ReelDetailPayload | null>(null);
  const [notes, setNotes] = useState<ModerationNote[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [posterState,setPosterState]=useState<ReelPosterState>();

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectNote, setRejectNote] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveReason, setArchiveReason] = useState("");
  const [approveNote, setApproveNote] = useState("");
  const [newNote, setNewNote] = useState("");

  const reel = data?.reel as Record<string, any> | undefined;

  /**
   * Staff review playback is recorded as an *operational* preview event
   * (`admin_review`). The server flags it `is_preview` and every public
   * performance aggregate filters it out, so moderation never inflates a
   * creator's audience numbers.
   */
  const previewTelemetry = useReelTelemetry({
    reelId: (reel?.id as string) ?? "",
    surface: "admin_review",
    durationSeconds: (reel?.duration_seconds as number | null) ?? null,
    active: true,
    disabled: !reel?.id,
  });
  const status = (reel?.status ?? "pending") as ReelAdminStatus;

  const loadAll = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [d, n, t] = await Promise.all([
        reelsAdmin.detail(id),
        reelsAdmin.notes(id).catch(() => []),
        reelsAdmin.timeline(id).catch(() => []),
      ]);
      setData(d); setNotes(n); setTimeline(t);
    } catch (e) {
      setError(adminError(e));
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => {
    reelsAdmin.capabilities()
      .then(setCaps)
      .catch(() => setCaps({ can_view: false, can_review: false, can_commercial: false }));
  }, []);

  useEffect(() => { if (caps?.can_view) void loadAll(); else if (caps) setLoading(false); }, [caps, loadAll]);

  useEffect(() => {
    let cancelled = false;
    setMediaUrl(null);
    if (reel?.video_path) {
      resolveReelMedia(reel.video_path).then((u) => { if (!cancelled) setMediaUrl(u); });
    } else if (reel?.youtube_id) {
      setMediaUrl(`https://www.youtube.com/embed/${reel.youtube_id}?rel=0&modestbranding=1`);
    }
    return () => { cancelled = true; };
  }, [reel?.video_path, reel?.youtube_id]);

  const act = async (fn: () => Promise<void>, success: string) => {
    setBusy(true);
    try {
      await fn();
      toast({ title: success });
      await loadAll();
    } catch (e) {
      toast({ title: "Action failed", description: adminError(e), variant: "destructive" });
    } finally { setBusy(false); }
  };

  if (!caps || loading) {
    return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  if (!caps.can_view) {
    return (
      <Card className="max-w-lg">
        <CardContent className="p-8 text-center space-y-3">
          <ShieldAlert className="h-8 w-8 mx-auto text-destructive" />
          <h1 className="text-lg font-bold">Reel moderation is restricted</h1>
          <p className="text-sm text-muted-foreground">Your account can't review Reels.</p>
        </CardContent>
      </Card>
    );
  }

  if (error || !reel) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin/reels")}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back to queue
        </Button>
        <Card><CardContent className="p-8 text-center space-y-3">
          <p className="text-sm text-destructive">{error ?? "This reel no longer exists."}</p>
          <Button variant="outline" size="sm" onClick={() => void loadAll()}>Try again</Button>
        </CardContent></Card>
      </div>
    );
  }

  const dup = data?.duplicate_signals ?? {same_media:0,same_title:0,same_youtube:0};
  const hasDuplicates = dup.same_media > 0 || dup.same_title > 0 || dup.same_youtube > 0;
  const canReview = caps.can_review;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/admin/reels"><ArrowLeft className="h-4 w-4 mr-1" /> Back to queue</Link>
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
          {status === "approved" && reel.slug && (
            <Button variant="outline" size="sm" asChild>
              <a href={`/reels/${reel.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4 mr-1" /> View live
              </a>
            </Button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,320px)_1fr] gap-5 items-start">
        {/* ---------------- media + decisions ---------------- */}
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="aspect-[9/16] bg-black grid place-items-center">
              {reel.youtube_id ? (
                <iframe src={mediaUrl ?? ""} className="h-full w-full" allow="encrypted-media" title={reel.title} />
              ) : mediaUrl ? (
                <video
                  src={mediaUrl}
                  controls
                  playsInline
                  className="h-full w-full object-contain"
                  onPlaying={previewTelemetry.onPlaying}
                  onPause={previewTelemetry.onPause}
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    previewTelemetry.onTimeUpdate(v.currentTime, Number.isFinite(v.duration) ? v.duration : 0);
                  }}
                  onEnded={previewTelemetry.onEnded}
                />
              ) : (
                <Loader2 className="h-6 w-6 animate-spin text-white/50" />
              )}
            </div>
            <CardContent className="p-3 text-xs text-muted-foreground flex flex-wrap gap-2 justify-between">
              <span>{reel.source_type === "youtube" ? "YouTube" : "Uploaded"}</span>
              <span>{formatReelDuration(reel.duration_seconds) ?? "Duration unknown"}</span>
            </CardContent>
          </Card>

          {canReview ? (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Decision</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {(status === "pending" || status === "archived") && (
                  <>
                    <Textarea
                      placeholder="Optional internal note recorded with the approval"
                      value={approveNote}
                      onChange={(e) => setApproveNote(e.target.value)}
                    />
                    <Button
                      className="w-full" disabled={busy || (posterState?.reel_id===id && posterState.enforce_on_approve && reel.source_type==='upload' && !posterState.ready)}
                      onClick={() => act(() => reelsAdmin.approve(id, status, approveNote), "Reel published")}
                    >
                      <CheckCircle2 className="h-4 w-4 mr-1" /> Approve &amp; publish
                    </Button>
                    {posterState?.reel_id===id&&posterState.enforce_on_approve&&reel.source_type==='upload'&&!posterState.ready&&<p role="status" className="text-sm text-destructive">Approve and prepare the poster before publishing this Reel.</p>}
                  </>
                )}
                {(status === "pending" || status === "approved") && (
                  <Button variant="destructive" className="w-full" disabled={busy} onClick={() => setRejectOpen(true)}>
                    <XCircle className="h-4 w-4 mr-1" /> Reject &amp; send back
                  </Button>
                )}
                {status !== "archived" && (
                  <Button variant="outline" className="w-full" disabled={busy} onClick={() => setArchiveOpen(true)}>
                    <Archive className="h-4 w-4 mr-1" /> Archive (remove from public)
                  </Button>
                )}
                {status === "draft" && (
                  <p className="text-xs text-muted-foreground">
                    This reel is still a creator draft. It hasn't been submitted for review yet.
                  </p>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card><CardContent className="p-4 text-xs text-muted-foreground">
              You have read-only access. Moderation decisions require a moderator or content manager role.
            </CardContent></Card>
          )}

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Creator</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-1">
              <p className="font-medium">{data!.creator?.display_name || "Unnamed creator"}</p>
              <p className="text-xs text-muted-foreground">
                {data!.creator?.total_reels ?? 0} reels · {data!.creator?.approved_reels ?? 0} published ·{" "}
                {data!.creator?.rejected_reels ?? 0} rejected
              </p>
              {data!.creator?.member_since && (
                <p className="text-xs text-muted-foreground">
                  Member since {new Date(data!.creator.member_since).toLocaleDateString()}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* ---------------- context ---------------- */}
        <div className="space-y-4 min-w-0">
          {reel.source_type==='upload'&&<ReelPosterPicker key={id} reelId={id} videoUrl={mediaUrl} staff canReview={canReview} onState={setPosterState}/>}
          <Card>
            <CardContent className="p-5 space-y-3">
              <h1 className="text-xl font-bold leading-tight">{reel.title}</h1>
              {reel.caption && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{reel.caption}</p>}
              <div className="flex flex-wrap gap-2 text-xs">
                {reel.category && <Badge variant="secondary">{reel.category}</Badge>}
                {(reel.city || reel.state) && <Badge variant="secondary">{[reel.city, reel.state].filter(Boolean).join(", ")}</Badge>}
                {reel.is_featured && <Badge className="bg-amber-500 hover:bg-amber-500">Featured</Badge>}
                {reel.is_sponsored && <Badge className="bg-purple-500 hover:bg-purple-500">{reel.sponsor_label || "Sponsored"}</Badge>}
                {data!.open_reports > 0 && (
                  <Badge variant="destructive" className="gap-1"><Flag className="h-3 w-3" /> {data!.open_reports} open reports</Badge>
                )}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {reel.submitted_at && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Submitted {new Date(reel.submitted_at).toLocaleString()}
                    {status === "pending" && <> · waiting {waitingFor(reel.submitted_at)}</>}
                  </span>
                )}
                {reel.published_at && <span>Published {new Date(reel.published_at).toLocaleString()}</span>}
                {reel.slug && (
                  <button
                    className="inline-flex items-center gap-1 hover:text-foreground"
                    onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/reels/${reel.slug}`); toast({ title: "Link copied" }); }}
                  >
                    <Copy className="h-3 w-3" /> Copy permalink
                  </button>
                )}
              </div>
              {status === "rejected" && reel.rejection_reason && (
                <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
                  <p className="font-medium text-destructive">Sent back to the creator</p>
                  <p className="text-muted-foreground">{reel.rejection_reason}</p>
                </div>
              )}
              {hasDuplicates && (
                <div className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
                  <p className="font-medium text-amber-600 flex items-center gap-1">
                    <RotateCcw className="h-4 w-4" /> Possible duplicate
                  </p>
                  <ul className="text-xs text-muted-foreground list-disc ml-5 mt-1">
                    {dup.same_media > 0 && <li>{dup.same_media} other reel(s) use the same uploaded file</li>}
                    {dup.same_youtube > 0 && <li>{dup.same_youtube} other reel(s) use the same YouTube video</li>}
                    {dup.same_title > 0 && <li>{dup.same_title} other reel(s) share this title</li>}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Tabs defaultValue="notes">
            <TabsList>
              <TabsTrigger value="notes"><MessageSquare className="h-4 w-4 mr-1" /> Internal notes</TabsTrigger>
              <TabsTrigger value="timeline"><History className="h-4 w-4 mr-1" /> Timeline</TabsTrigger>
              <TabsTrigger value="metadata"><Pencil className="h-4 w-4 mr-1" /> Metadata</TabsTrigger>
              <TabsTrigger value="links"><LinkIcon className="h-4 w-4 mr-1" /> Links</TabsTrigger>
              <TabsTrigger value="placement"><Sparkles className="h-4 w-4 mr-1" /> Placement</TabsTrigger>
            </TabsList>


            <TabsContent value="notes" className="mt-3">
              <Card><CardContent className="p-4 space-y-4">
                {canReview && (
                  <div className="space-y-2">
                    <Textarea
                      placeholder="Add a staff-only note (creators never see this)"
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                    />
                    <Button
                      size="sm" disabled={busy || !newNote.trim()}
                      onClick={() => act(async () => { await reelsAdmin.addNote(id, newNote.trim()); setNewNote(""); }, "Note added")}
                    >
                      Add note
                    </Button>
                  </div>
                )}
                {notes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No internal notes yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {notes.map((n) => (
                      <li key={n.id} className="text-sm border-l-2 pl-3">
                        <p className="whitespace-pre-wrap">{n.note}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {n.author_name || "Staff"} · {new Date(n.created_at).toLocaleString()}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent></Card>
            </TabsContent>

            <TabsContent value="timeline" className="mt-3">
              <Card><CardContent className="p-4">
                {timeline.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No recorded activity yet.</p>
                ) : (
                  <ol className="space-y-3">
                    {timeline.map((t) => (
                      <li key={t.id} className="text-sm flex gap-3">
                        <span className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0" />
                        <div>
                          <p className="font-medium">{AUDIT_LABEL[t.action] ?? t.action}</p>
                          <p className="text-xs text-muted-foreground">
                            {t.actor_name || "System"} · {new Date(t.created_at).toLocaleString()}
                          </p>
                          {t.diff?.reason ? (
                            <p className="text-xs text-muted-foreground mt-0.5">Reason: {String(t.diff.reason)}</p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent></Card>
            </TabsContent>

            <TabsContent value="metadata" className="mt-3">
              <MetadataForm reel={reel} disabled={!canReview || busy} onSave={(payload) =>
                act(() => reelsAdmin.editorialUpdate(id, payload), "Metadata updated")} />
            </TabsContent>

            <TabsContent value="links" className="mt-3">
              <LinksPanel
                reel={reel}
                resolved={{ business: data!.business, deal: data!.deal, event: data!.event, news: data!.news ?? null }}
                disabled={!canReview || busy}
                onClear={(field) =>
                  act(
                    () =>
                      reelsAdmin.linkEntities(id, {
                        business_id: field === "business_id" ? null : (reel.business_id ?? null),
                        deal_id: field === "deal_id" ? null : (reel.deal_id ?? null),
                        event_id: field === "event_id" ? null : (reel.event_id ?? null),
                        news_article_id: field === "news_article_id" ? null : (reel.news_article_id ?? null),
                      }),
                    "Link removed",
                  )
                }
              />
            </TabsContent>



            <TabsContent value="placement" className="mt-3">
              <PlacementPanel
                reel={reel}
                canCommercial={caps.can_commercial}
                disabled={busy}
                onFeatured={(v, s, e) => act(() => reelsAdmin.setFeatured(id, v, s, e), v ? "Reel featured" : "Feature removed")}
                onSponsored={(v, label) => act(() => reelsAdmin.setSponsored(id, v, label), v ? "Sponsorship set" : "Sponsorship removed")}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Reject dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject this reel</DialogTitle>
            <DialogDescription>
              The reason is shown to the creator so they can fix and resubmit. It's also stored in the audit trail.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Select onValueChange={(v) => setRejectReason(v)}>
              <SelectTrigger><SelectValue placeholder="Pick a common reason (optional)" /></SelectTrigger>
              <SelectContent>
                {REJECTION_PRESETS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
            <Textarea
              placeholder="Reason shown to the creator (required)"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <Textarea
              placeholder="Internal note (optional, staff-only)"
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)} disabled={busy}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={busy || rejectReason.trim().length < 4}
              onClick={async () => {
                await act(() => reelsAdmin.reject(id, status, rejectReason.trim(), rejectNote), "Reel sent back to the creator");
                setRejectOpen(false); setRejectReason(""); setRejectNote("");
              }}
            >
              {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Archive dialog */}
      <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive this reel</DialogTitle>
            <DialogDescription>
              Archiving removes the reel from every public surface immediately, including search and the homepage rail.
              The creator keeps the record, and you can restore it later by approving it again.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Reason (optional, recorded in the audit trail)"
            value={archiveReason}
            onChange={(e) => setArchiveReason(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setArchiveOpen(false)} disabled={busy}>Cancel</Button>
            <Button
              variant="destructive" disabled={busy}
              onClick={async () => {
                await act(() => reelsAdmin.archive(id, status, archiveReason), "Reel archived");
                setArchiveOpen(false); setArchiveReason("");
              }}
            >
              {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Archive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function MetadataForm({
  reel, disabled, onSave,
}: { reel: Record<string, any>; disabled: boolean; onSave: (payload: Record<string, unknown>) => void }) {
  const [title, setTitle] = useState(reel.title ?? "");
  const [caption, setCaption] = useState(reel.caption ?? "");
  const [category, setCategory] = useState(reel.category ?? "");
  const [city, setCity] = useState(reel.city ?? "");
  const [stateCode, setStateCode] = useState(reel.state ?? "");
  const [location, setLocation] = useState(reel.location ?? "");

  useEffect(() => {
    setTitle(reel.title ?? ""); setCaption(reel.caption ?? ""); setCategory(reel.category ?? "");
    setCity(reel.city ?? ""); setStateCode(reel.state ?? ""); setLocation(reel.location ?? "");
  }, [reel]);

  const dirty = useMemo(() =>
    title !== (reel.title ?? "") || caption !== (reel.caption ?? "") || category !== (reel.category ?? "") ||
    city !== (reel.city ?? "") || stateCode !== (reel.state ?? "") || location !== (reel.location ?? ""),
    [title, caption, category, city, stateCode, location, reel]);

  return (
    <Card><CardContent className="p-4 space-y-3">
      <p className="text-xs text-muted-foreground">
        Editorial corrections. Changes are attributed to you in the audit trail.
      </p>
      <div className="space-y-1"><Label>Title</Label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} disabled={disabled} /></div>
      <div className="space-y-1"><Label>Caption</Label>
        <Textarea value={caption} onChange={(e) => setCaption(e.target.value)} disabled={disabled} /></div>
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="space-y-1"><Label>Category</Label>
          <Select value={category} onValueChange={setCategory} disabled={disabled}>
            <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
            <SelectContent>{REEL_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select></div>
        <div className="space-y-1"><Label>City</Label>
          <Input value={city} onChange={(e) => setCity(e.target.value)} disabled={disabled} /></div>
        <div className="space-y-1"><Label>State</Label>
          <Input value={stateCode} onChange={(e) => setStateCode(e.target.value)} disabled={disabled} /></div>
      </div>
      <div className="space-y-1"><Label>Location label</Label>
        <Input value={location} onChange={(e) => setLocation(e.target.value)} disabled={disabled} /></div>
      <Button
        size="sm" disabled={disabled || !dirty || !title.trim()}
        onClick={() => onSave({
          title: title.trim(), caption: caption.trim() || null, category: category || null,
          city: city.trim() || null, state: stateCode.trim() || null, location: location.trim() || null,
        })}
      >
        Save corrections
      </Button>
    </CardContent></Card>
  );
}

function PlacementPanel({
  reel, canCommercial, disabled, onFeatured, onSponsored,
}: {
  reel: Record<string, any>;
  canCommercial: boolean;
  disabled: boolean;
  onFeatured: (v: boolean, start: string | null, end: string | null) => void;
  onSponsored: (v: boolean, label: string | null) => void;
}) {
  const [label, setLabel] = useState(reel.sponsor_label ?? "");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  if (!canCommercial) {
    return (
      <Card><CardContent className="p-4 text-sm text-muted-foreground">
        Featured and sponsored placement is managed by commercial staff. You can see the current state on the reel header.
      </CardContent></Card>
    );
  }

  return (
    <Card><CardContent className="p-4 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium flex items-center gap-1"><Sparkles className="h-4 w-4" /> Featured</p>
          <p className="text-xs text-muted-foreground">Promotes the reel on curated rails. Only published reels can be featured.</p>
        </div>
        <Switch
          checked={!!reel.is_featured}
          disabled={disabled || reel.status !== "approved"}
          onCheckedChange={(v) => onFeatured(v, v ? (start || null) : null, v ? (end || null) : null)}
        />
      </div>
      {!reel.is_featured && (
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1"><Label className="text-xs">Feature from (optional)</Label>
            <Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} disabled={disabled} /></div>
          <div className="space-y-1"><Label className="text-xs">Feature until (optional)</Label>
            <Input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} disabled={disabled} /></div>
        </div>
      )}

      <Separator />

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-medium flex items-center gap-1"><Megaphone className="h-4 w-4" /> Sponsored</p>
          <p className="text-xs text-muted-foreground">Adds a visible disclosure label on every public surface.</p>
        </div>
        <Switch
          checked={!!reel.is_sponsored}
          disabled={disabled}
          onCheckedChange={(v) => onSponsored(v, v ? (label.trim() || "Sponsored") : null)}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Disclosure label</Label>
        <Input
          value={label} placeholder="Sponsored" disabled={disabled}
          onChange={(e) => setLabel(e.target.value)}
          onBlur={() => { if (reel.is_sponsored) onSponsored(true, label.trim() || "Sponsored"); }}
        />
      </div>
    </CardContent></Card>
  );
}

/* --------------------------------------------------------------- links tab */

type LinkField = "business_id" | "deal_id" | "event_id" | "news_article_id";

/**
 * Cross-module links (R7). Staff can audit and remove an association here.
 * Creating a link stays with the authorized owner in the creator workspace —
 * moderators never invent an association the creator has no rights to.
 */
function LinksPanel({
  reel, resolved, disabled, onClear,
}: {
  reel: Record<string, any>;
  resolved: {
    business: { id: string; name: string } | null;
    deal: { id: string; title: string } | null;
    event: { id: string; title: string } | null;
    news: { id: string; title: string } | null;
  };
  disabled: boolean;
  onClear: (field: LinkField) => void;
}) {
  const rows: { field: LinkField; label: string; id: string | null; name: string | null }[] = [
    { field: "business_id", label: "Business", id: reel.business_id ?? null, name: resolved.business?.name ?? null },
    { field: "deal_id", label: "Deal", id: reel.deal_id ?? null, name: resolved.deal?.title ?? null },
    { field: "event_id", label: "Event", id: reel.event_id ?? null, name: resolved.event?.title ?? null },
    { field: "news_article_id", label: "Story", id: reel.news_article_id ?? null, name: resolved.news?.title ?? null },
  ];

  return (
    <Card><CardContent className="p-4 space-y-3">
      <p className="text-xs text-muted-foreground">
        Links only appear publicly while the linked item is live. Removing a link here does not change the linked item.
      </p>
      {rows.map((r) => (
        <div key={r.field} className="flex items-center justify-between gap-3 rounded-md border p-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{r.label}</p>
            <p className="text-sm truncate">
              {r.id ? (r.name ?? "Linked item is not currently visible") : <span className="text-muted-foreground">Not linked</span>}
            </p>
          </div>
          {r.id && (
            <Button size="sm" variant="outline" disabled={disabled} onClick={() => onClear(r.field)}>
              Remove
            </Button>
          )}
        </div>
      ))}
    </CardContent></Card>
  );
}
