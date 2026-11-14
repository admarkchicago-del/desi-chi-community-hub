/**
 * DesiHeraldTV — DTV3 Editorial Newsroom.
 *
 * The single staff surface for running DesiHeraldTV: ingest a video from a
 * provider URL, review the submission queue, correct editorial metadata,
 * approve / schedule / reject / archive, and control featured + sponsored
 * placement. Every mutation goes through a server-authoritative RPC — this
 * page never writes lifecycle columns directly.
 */
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Loader2, RefreshCw, Star, Check, X, Archive, Send, Plus, ExternalLink, Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAdminPermissions } from "@/hooks/useAdminPermissions";
import { useVideoQueue } from "@/hooks/useVideos";
import { videosApi, videoErrorMessage, videoHref, type VideoStatus, type WorkspaceVideo } from "@/lib/videos/api";
import { VIDEO_CATEGORIES, labelForCategory, type VideoCategory } from "@/lib/videoCategories";

const TABS: Array<{ value: VideoStatus | "all"; label: string }> = [
  { value: "pending", label: "Review queue" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Drafts" },
  { value: "rejected", label: "Rejected" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All" },
];

const statusTone: Record<VideoStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  pending: "bg-amber-500/15 text-amber-600",
  published: "bg-emerald-500/15 text-emerald-600",
  rejected: "bg-destructive/15 text-destructive",
  archived: "bg-muted text-muted-foreground",
};

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

const duration = (s: number | null) =>
  s && s > 0 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : null;

/** Everything an editor must have before a video may go live. */
const readiness = (v: WorkspaceVideo) => [
  { label: "Title (8+ chars)", ok: v.title.trim().length >= 8 },
  { label: "Description (20+ chars)", ok: (v.description ?? "").trim().length >= 20 },
  { label: "Playable source", ok: Boolean(v.embed_url && v.external_video_id) },
  { label: "Thumbnail", ok: Boolean(v.thumbnail) },
  { label: "Canonical category", ok: Boolean(v.category) },
  { label: "Provider-verified duration", ok: Boolean(v.duration_seconds), optional: true },
];

export default function AdminVideos() {
  const perms = useAdminPermissions();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<VideoStatus | "all">("pending");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [selected, setSelected] = useState<WorkspaceVideo | null>(null);
  const [rejecting, setRejecting] = useState<WorkspaceVideo | null>(null);
  const [reason, setReason] = useState("");
  const [ingestOpen, setIngestOpen] = useState(false);

  const canReview = perms.isStaff;
  const { data = [], isLoading, error, refetch } = useVideoQueue(tab, canReview);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data;
    return data.filter((v) =>
      [v.title, v.channel_name, v.submitter_name, v.submitter_email, v.category]
        .filter(Boolean)
        .some((f) => String(f).toLowerCase().includes(q)));
  }, [data, search]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const v of data) c[v.status] = (c[v.status] ?? 0) + 1;
    return c;
  }, [data]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["videos"] });

  const run = async (id: string, label: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    try {
      await fn();
      toast({ title: label });
      await invalidate();
      await refetch();
      setSelected(null);
    } catch (e) {
      toast({ title: "Action failed", description: videoErrorMessage(e), variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  if (!canReview) {
    return (
      <div className="p-6">
        <Card><CardContent className="py-10 text-center text-muted-foreground">
          You need DesiHeraldTV editorial access to open this console.
        </CardContent></Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">DesiHeraldTV Newsroom</h1>
          <p className="text-sm text-muted-foreground">
            Ingest, review, correct and publish DesiHeraldTV programming. Lifecycle changes are server-enforced and audited.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />Refresh
          </Button>
          <Button size="sm" onClick={() => setIngestOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />Ingest video
          </Button>
        </div>
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as VideoStatus | "all")}>
        <TabsList className="flex flex-wrap h-auto">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
              {tab === t.value && counts[t.value] ? (
                <span className="ml-2 text-xs text-muted-foreground">{counts[t.value]}</span>
              ) : null}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by title, channel, submitter or category…"
        className="max-w-md"
      />

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />)}
        </div>
      ) : error ? (
        <Card><CardContent className="py-8 text-center text-destructive">
          {videoErrorMessage(error, "Could not load the DesiHeraldTV queue.")}
        </CardContent></Card>
      ) : rows.length === 0 ? (
        <Card><CardContent className="py-12 text-center space-y-3">
          <p className="font-medium">Nothing in “{TABS.find((t) => t.value === tab)?.label}”.</p>
          <p className="text-sm text-muted-foreground">
            DesiHeraldTV shows only real, approved programming — an empty queue means nothing is waiting on you.
          </p>
          <Button size="sm" onClick={() => setIngestOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />Ingest a video
          </Button>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {rows.map((v) => {
            const d = duration(v.duration_seconds);
            const blockers = readiness(v).filter((r) => !r.ok && !r.optional);
            return (
              <Card key={v.id} className="overflow-hidden">
                <CardContent className="p-4 flex flex-col sm:flex-row gap-4">
                  <div className="w-full sm:w-40 shrink-0 aspect-video rounded-lg bg-muted overflow-hidden">
                    {v.thumbnail ? (
                      <img src={v.thumbnail} alt={`${v.title} thumbnail`} loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full grid place-items-center text-xs text-muted-foreground">No thumbnail</div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={statusTone[v.status]}>{v.status}</Badge>
                      <Badge variant="outline">{labelForCategory(v.category)}</Badge>
                      {v.is_featured && <Badge variant="outline"><Star className="h-3 w-3 mr-1" />Featured</Badge>}
                      {v.is_sponsored && <Badge variant="outline">{v.sponsor_label || "Sponsored"}</Badge>}
                      {d && <span className="text-xs text-muted-foreground">{d}</span>}
                      {v.provider_sync_status === "failed" && (
                        <Badge variant="outline" className="text-destructive">Provider sync failed</Badge>
                      )}
                    </div>
                    <p className="font-semibold truncate">{v.title}</p>
                    <p className="text-sm text-muted-foreground line-clamp-2">{v.description || "No description yet."}</p>
                    <p className="text-xs text-muted-foreground">
                      {v.channel_name || "Unknown channel"} · {v.provider} · submitted {fmt(v.submitted_at)}
                      {v.submitter_name ? ` by ${v.submitter_name}` : ""}
                      {v.status === "published" ? ` · live ${fmt(v.published_at)}` : ""}
                    </p>
                    {v.rejection_reason && v.status === "rejected" && (
                      <p className="text-xs text-destructive">Rejected: {v.rejection_reason}</p>
                    )}
                    {blockers.length > 0 && v.status !== "published" && (
                      <p className="text-xs text-amber-600">Missing: {blockers.map((b) => b.label).join(", ")}</p>
                    )}
                  </div>

                  <div className="flex sm:flex-col gap-2 flex-wrap sm:w-44 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => setSelected(v)} className="flex-1">Open</Button>
                    {v.status === "pending" && (
                      <>
                        <Button size="sm" disabled={busy === v.id || blockers.length > 0}
                          onClick={() => run(v.id, "Video published", () => videosApi.approve(v.id))} className="flex-1">
                          {busy === v.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Check className="h-4 w-4 mr-1" />Approve</>}
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1"
                          onClick={() => { setRejecting(v); setReason(""); }}>
                          <X className="h-4 w-4 mr-1" />Reject
                        </Button>
                      </>
                    )}
                    {v.status === "published" && (
                      <>
                        <Button size="sm" variant="outline" className="flex-1" disabled={busy === v.id}
                          onClick={() => run(v.id, v.is_featured ? "Unfeatured" : "Featured", () => videosApi.setFeatured(v.id, !v.is_featured))}>
                          <Star className="h-4 w-4 mr-1" />{v.is_featured ? "Unfeature" : "Feature"}
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1" asChild>
                          <Link to={videoHref(v)} target="_blank"><ExternalLink className="h-4 w-4 mr-1" />View</Link>
                        </Button>
                      </>
                    )}
                    {v.status !== "archived" && v.status !== "draft" && (
                      <Button size="sm" variant="ghost" className="flex-1" disabled={busy === v.id}
                        onClick={() => run(v.id, "Video archived", () => videosApi.archive(v.id))}>
                        <Archive className="h-4 w-4 mr-1" />Archive
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {selected && (
        <EditorialDrawer
          video={selected}
          busy={busy === selected.id}
          onClose={() => setSelected(null)}
          onSync={() => run(selected.id, "Provider metadata refreshed", () => videosApi.syncProvider([selected.id]))}
          onSave={(payload) => run(selected.id, "Editorial changes saved", () => videosApi.editorialUpdate(selected.id, payload))}
          onSponsor={(on, label) => run(selected.id, on ? "Marked sponsored" : "Sponsorship removed", () => videosApi.setSponsored(selected.id, on, label))}
        />
      )}

      <Dialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject “{rejecting?.title}”</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reason">Reason sent back to the contributor</Label>
            <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={4}
              placeholder="Explain what must change before this can be published." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="destructive" disabled={reason.trim().length < 5 || !!busy}
              onClick={() => { const v = rejecting!; setRejecting(null); run(v.id, "Video rejected", () => videosApi.reject(v.id, reason.trim())); }}>
              Reject video
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <IngestDialog open={ingestOpen} onClose={() => setIngestOpen(false)} onDone={async () => { await invalidate(); await refetch(); }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function EditorialDrawer({
  video, busy, onClose, onSave, onSync, onSponsor,
}: {
  video: WorkspaceVideo;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
  onSync: () => void;
  onSponsor: (on: boolean, label: string | null) => void;
}) {
  const [title, setTitle] = useState(video.title);
  const [description, setDescription] = useState(video.description ?? "");
  const [category, setCategory] = useState<VideoCategory>(video.category);
  const [tags, setTags] = useState((video.tags ?? []).join(", "));
  const [channel, setChannel] = useState(video.channel_name ?? "");
  const [city, setCity] = useState(video.city ?? "");
  const [state, setState] = useState(video.state ?? "");
  const [thumbnail, setThumbnail] = useState(video.thumbnail ?? "");
  const [sponsorLabel, setSponsorLabel] = useState(video.sponsor_label ?? "");

  const checks = readiness(video);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Editorial detail</DialogTitle></DialogHeader>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <div><Label>Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
            <div><Label>Description</Label><Textarea rows={5} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
            <div>
              <Label>Category</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as VideoCategory)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {VIDEO_CATEGORIES.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label>Tags (comma separated)</Label><Input value={tags} onChange={(e) => setTags(e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>City</Label><Input value={city} onChange={(e) => setCity(e.target.value)} /></div>
              <div><Label>State</Label><Input value={state} onChange={(e) => setState(e.target.value)} /></div>
            </div>
            <div><Label>Channel / creator</Label><Input value={channel} onChange={(e) => setChannel(e.target.value)} /></div>
            <div><Label>Thumbnail URL</Label><Input value={thumbnail} onChange={(e) => setThumbnail(e.target.value)} /></div>
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Publishing readiness</CardTitle></CardHeader>
              <CardContent className="space-y-1.5">
                {checks.map((c) => (
                  <div key={c.label} className="flex items-center gap-2 text-sm">
                    {c.ok ? <Check className="h-4 w-4 text-emerald-600" /> : <X className={`h-4 w-4 ${c.optional ? "text-muted-foreground" : "text-destructive"}`} />}
                    <span className={c.ok ? "" : "text-muted-foreground"}>{c.label}{c.optional ? " (optional)" : ""}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Provider metadata</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <p>Source: {video.provider} · {video.external_video_id || "no reference"}</p>
                <p>Last sync: {fmt(video.provider_synced_at)} ({video.provider_sync_status})</p>
                {video.provider_sync_error && <p className="text-destructive">{video.provider_sync_error}</p>}
                <Button size="sm" variant="outline" disabled={busy} onClick={onSync}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}
                  Refresh from provider
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Sponsorship</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <Input value={sponsorLabel} onChange={(e) => setSponsorLabel(e.target.value)} placeholder="Sponsor label (e.g. Presented by …)" />
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={busy}
                    onClick={() => onSponsor(true, sponsorLabel.trim() || null)}>Mark sponsored</Button>
                  <Button size="sm" variant="ghost" disabled={busy || !video.is_sponsored}
                    onClick={() => onSponsor(false, null)}>Clear</Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button disabled={busy} onClick={() => onSave({
            title: title.trim(),
            description: description.trim(),
            category,
            tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
            channel_name: channel.trim(),
            city: city.trim(),
            state: state.trim(),
            thumbnail: thumbnail.trim(),
          })}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */

function IngestDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => Promise<void> }) {
  const { toast } = useToast();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<VideoCategory>("community_events");
  const [publishNow, setPublishNow] = useState(true);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const id = await videosApi.saveDraft(null, {
        title: title.trim(),
        description: description.trim(),
        category,
        video_url: url.trim(),
        source_type: "desiherald_original",
      });
      await videosApi.submit(id);
      // Enrich from the provider before publishing so duration / thumbnail are real.
      try { await videosApi.syncProvider([id]); } catch { /* metadata is best-effort */ }
      if (publishNow) await videosApi.approve(id);
      toast({ title: publishNow ? "Video published" : "Video queued for review" });
      setUrl(""); setTitle(""); setDescription("");
      await onDone();
      onClose();
    } catch (e) {
      toast({ title: "Could not ingest video", description: videoErrorMessage(e), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Ingest a DesiHeraldTV video</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>YouTube or Vimeo URL</Label>
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" /></div>
          <div><Label>Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="At least 8 characters" /></div>
          <div><Label>Description</Label>
            <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="At least 20 characters" /></div>
          <div><Label>Category</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as VideoCategory)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{VIDEO_CATEGORIES.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={publishNow} onChange={(e) => setPublishNow(e.target.checked)} />
            Publish immediately (otherwise it lands in the review queue)
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={busy || url.trim().length < 8 || title.trim().length < 8 || description.trim().length < 20} onClick={submit}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
            {publishNow ? "Ingest & publish" : "Ingest to queue"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
