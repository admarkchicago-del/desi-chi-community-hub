import ReelPosterPicker from "@/components/reels/ReelPosterPicker";
/**
 * Creator Reel editor (R3) — /dashboard/reels/new and /dashboard/reels/:id.
 *
 * Single canonical creator flow: draft → upload → preview → submit.
 * Every write is server-authoritative; the UI mirrors (never replaces) the
 * backend lifecycle guard. Locked states are read-only detail views.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ExternalLink, Film, Loader2, RotateCcw, Send, Upload, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { REEL_CATEGORIES, invalidateReelMedia, resolveReelMedia } from "@/lib/reels/api";
import { useReelTelemetry } from "@/lib/reels/telemetry";
import { EMPTY_LINKABLE, fetchLinkableEntities, type LinkableEntities } from "@/lib/reels/links";
import {
  MAX_VIDEO_BYTES, STATUS_META, SUPPORTED_VIDEO_LABEL, aspectWarning, canEdit, creatorError,
  getCreatorReel, mediaPath, probeVideo, removeMedia, reviseReel, saveDraft, setReelMedia,
  submitReel, uploadReelFile, validateImageFile, validateVideoFile,
  type CreatorReel,
} from "@/lib/reels/creator";

interface FormState {
  title: string;
  caption: string;
  category: string;
  tags: string;
  location: string;
  city: string;
  state: string;
  /** Cross-module associations (R7). "none" means no link. */
  businessId: string;
  dealId: string;
  eventId: string;
  newsId: string;
}

const NONE = "none";

const emptyForm: FormState = {
  title: "", caption: "", category: "", tags: "", location: "", city: "", state: "",
  businessId: NONE, dealId: NONE, eventId: NONE, newsId: NONE,
};

const fromReel = (r: CreatorReel): FormState => ({
  title: r.title === "Untitled reel" ? "" : r.title,
  caption: r.caption ?? "",
  category: r.category ?? "",
  tags: (r.hashtags || []).join(" "),
  location: r.location ?? "",
  city: r.city ?? "",
  state: r.state ?? "",
  businessId: r.business_id ?? NONE,
  dealId: r.deal_id ?? NONE,
  eventId: r.event_id ?? NONE,
  newsId: r.news_article_id ?? NONE,
});

export default function DashboardReelEditor() {
  const { id } = useParams<{ id: string }>();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const { user } = useAuth();

  const [reel, setReel] = useState<CreatorReel | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [loading, setLoading] = useState(!isNew);
  const [notFound, setNotFound] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  /** R9: the creator must confirm rights on every submission, never by default. */
  const [rightsAttested, setRightsAttested] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [linkable, setLinkable] = useState<LinkableEntities>(EMPTY_LINKABLE);
  const [linksLoading, setLinksLoading] = useState(true);


  /**
   * The creator watching their own draft is an operational preview, not
   * audience consumption. The server flags it `is_preview` and it is excluded
   * from every public performance aggregate.
   */
  const previewTelemetry = useReelTelemetry({
    reelId: reel?.id ?? "",
    surface: "creator_workspace_preview",
    durationSeconds: reel?.duration_seconds ?? null,
    active: true,
    disabled: !reel?.id,
  });

  const reload = useCallback(async (reelId: string) => {
    setLoading(true);
    try {
      const r = await getCreatorReel(reelId);
      if (!r) { setNotFound(true); return; }
      setReel(r);
      setForm(fromReel(r));
      setDirty(false);
    } catch (e) {
      toast({ title: "Couldn’t open this reel", description: creatorError(e), variant: "destructive" });
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (!isNew && id) void reload(id); }, [id, isNew, reload]);

  /* Server-authorized link options (R7). Never guessed client-side. */
  useEffect(() => {
    let cancelled = false;
    fetchLinkableEntities()
      .then((l) => { if (!cancelled) setLinkable(l); })
      .catch(() => { if (!cancelled) setLinkable(EMPTY_LINKABLE); })
      .finally(() => { if (!cancelled) setLinksLoading(false); });
    return () => { cancelled = true; };
  }, []);


  /* Creator-authorized private preview — short-lived signed URL, never persisted. */
  useEffect(() => {
    let cancelled = false;
    if (!reel?.video_path) { setPreviewUrl(null); return; }
    resolveReelMedia(reel.video_path, { force: true }).then((u) => { if (!cancelled) setPreviewUrl(u); });
    return () => { cancelled = true; };
  }, [reel?.video_path]);

  /* Explicit save model — warn only when there is unsaved work. */
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const editable = !reel || canEdit(reel);
  const statusMeta = reel ? STATUS_META[reel.status] : null;

  const set = (patch: Partial<FormState>) => { setForm((f) => ({ ...f, ...patch })); setDirty(true); };

  const payload = useMemo(() => ({
    title: form.title.trim().slice(0, 120),
    caption: form.caption.trim(),
    category: form.category || undefined,
    hashtags: form.tags.split(/[\s,]+/).map((t) => t.replace(/^#/, "").trim()).filter(Boolean).slice(0, 10),
    location: form.location.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    source_type: "upload" as const,
    business_id: form.businessId === NONE ? null : form.businessId,
    deal_id: form.dealId === NONE ? null : form.dealId,
    event_id: form.eventId === NONE ? null : form.eventId,
    news_article_id: form.newsId === NONE ? null : form.newsId,
  }), [form]);

  /** Save draft. Returns the canonical reel id (created once, never duplicated). */
  const persist = async (): Promise<string | null> => {
    if (saving) return reel?.id ?? null;
    setSaving(true);
    try {
      const rid = await saveDraft(reel?.id ?? null, payload);
      setDirty(false);
      if (!reel) {
        navigate(`/dashboard/reels/${rid}`, { replace: true });
        await reload(rid);
      } else {
        await reload(rid);
      }
      return rid;
    } catch (e) {
      toast({ title: "Couldn’t save", description: creatorError(e), variant: "destructive" });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    const rid = await persist();
    if (rid) toast({ title: "Draft saved" });
  };

  /* ---- media upload (one at a time, recoverable, no false success) ---- */
  const handleVideo = async (file: File | null) => {
    if (!file || !user) return;
    if (uploading) return;
    const invalid = validateVideoFile(file);
    if (invalid) { toast({ title: "Can’t use that file", description: invalid, variant: "destructive" }); return; }

    const probe = await probeVideo(file);
    setWarning(aspectWarning(probe));

    // The reel row must exist before media can be attached to it.
    const rid = reel?.id ?? (await persist());
    if (!rid) return;

    const previousPath = reel?.video_path ?? null;
    const path = mediaPath(user.id, rid, file, "video");
    setUploading(true);
    setUploadError(null);
    setProgress(0);
    abortRef.current = new AbortController();
    try {
      await uploadReelFile({ path, file, onProgress: setProgress, signal: abortRef.current.signal });
      await setReelMedia({ reelId: rid, videoPath: path, videoMime: file.type, durationSeconds: probe?.duration ?? null });
      if (previousPath && previousPath !== path) {
        invalidateReelMedia(previousPath);
        await removeMedia([previousPath]); // replaced draft media is not left orphaned
      }
      await reload(rid);
      toast({ title: "Video uploaded" });
    } catch (e) {
      const msg = creatorError(e, "Video upload failed. Try again.");
      setUploadError(msg);
      toast({ title: "Upload failed", description: msg, variant: "destructive" });
      // Never leave a half-written object behind; the draft itself stays recoverable.
      await removeMedia([path]);
    } finally {
      setUploading(false);
      setProgress(0);
      abortRef.current = null;
    }
  };

  /* ---- submit / resubmit ---- */
  const handleSubmit = async () => {
    if (submitting || uploading || !rightsAttested) return;
    setSubmitting(true);
    try {
      const rid = dirty ? await persist() : reel?.id ?? null;
      if (!rid) return;
      await submitReel(rid, true);
      toast({ title: "Submitted for review", description: "Our editorial team will review your reel." });
      navigate("/dashboard/reels?status=pending");
    } catch (e) {
      toast({ title: "Couldn’t submit", description: creatorError(e), variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevise = async () => {
    if (!reel) return;
    try {
      await reviseReel(reel.id);
      await reload(reel.id);
      toast({ title: "Reopened for edits" });
    } catch (e) {
      toast({ title: "Couldn’t reopen", description: creatorError(e), variant: "destructive" });
    }
  };

  if (loading) {
    return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 w-full" /></div>;
  }

  if (notFound) {
    return (
      <Card><CardContent className="p-10 text-center space-y-3">
        <Film className="h-8 w-8 mx-auto text-muted-foreground" />
        <p className="font-medium">This reel isn’t available</p>
        <p className="text-sm text-muted-foreground">It may have been removed, or it belongs to another creator.</p>
        <Button asChild variant="outline"><Link to="/dashboard/reels">Back to My Reels</Link></Button>
      </CardContent></Card>
    );
  }

  return (
    <div className="space-y-6 pb-24 md:pb-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="icon"><Link to="/dashboard/reels" aria-label="Back to My Reels"><ArrowLeft className="h-4 w-4" /></Link></Button>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight truncate">{isNew ? "Create Reel" : reel?.title || "Reel"}</h1>
          <p className="text-sm text-muted-foreground">{statusMeta ? statusMeta.help : "Save a draft, upload your video, then submit for review."}</p>
        </div>
        {statusMeta && <Badge variant="outline" className={`${statusMeta.cls} font-normal ml-auto`}>{statusMeta.label}</Badge>}
      </div>

      {reel?.status === "rejected" && (
        <Card className="border-orange-500/40 bg-orange-500/5">
          <CardContent className="p-4 space-y-2">
            <p className="text-sm font-semibold text-orange-800">Changes required</p>
            <p className="text-sm text-orange-900/90">
              {reel.rejection_reason || "An editor asked for changes before this reel can be published."}
            </p>
            <Button size="sm" onClick={handleRevise}><RotateCcw className="h-3.5 w-3.5 mr-1" /> Reopen for edits</Button>
          </CardContent>
        </Card>
      )}

      {reel?.status === "pending" && (
        <Card className="border-amber-500/40 bg-amber-500/5"><CardContent className="p-4 text-sm text-amber-900">
          <span className="font-semibold">Under review.</span> Editing and media replacement are locked while our team reviews this reel.
        </CardContent></Card>
      )}

      {reel?.status === "approved" && (
        <Card className="border-emerald-500/40 bg-emerald-500/5"><CardContent className="p-4 flex flex-wrap items-center gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4" />
          <span className="font-semibold">Published.</span>
          <span>Metadata changes go through editorial review, so this reel is read-only here.</span>
          {reel.slug && (
            <Button asChild size="sm" variant="outline" className="ml-auto">
              <Link to={`/reels/${reel.slug}`}><ExternalLink className="h-3.5 w-3.5 mr-1" /> View public reel</Link>
            </Button>
          )}
        </CardContent></Card>
      )}

      {reel?.status === "archived" && (
        <Card><CardContent className="p-4 text-sm text-muted-foreground">
          This reel is archived and no longer distributed publicly. Contact support to restore it.
        </CardContent></Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">Reel details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="title">Title</Label>
              <Input id="title" value={form.title} disabled={!editable} maxLength={120}
                placeholder="e.g. Late-night chaat in Devon Ave"
                onChange={(e) => set({ title: e.target.value })} />
              <p className="text-xs text-muted-foreground">At least 6 characters is required to submit.</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="caption">Caption</Label>
              <Textarea id="caption" rows={3} value={form.caption} disabled={!editable}
                onChange={(e) => set({ caption: e.target.value })} placeholder="Tell viewers what this reel is about." />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={form.category} disabled={!editable} onValueChange={(v) => set({ category: v })}>
                  <SelectTrigger><SelectValue placeholder="Choose a category" /></SelectTrigger>
                  <SelectContent>
                    {REEL_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tags">Hashtags</Label>
                <Input id="tags" value={form.tags} disabled={!editable} placeholder="chicago food streetfood"
                  onChange={(e) => set({ tags: e.target.value })} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="location">Location</Label>
                <Input id="location" value={form.location} disabled={!editable} onChange={(e) => set({ location: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="city">City</Label>
                <Input id="city" value={form.city} disabled={!editable} onChange={(e) => set({ city: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="state">State</Label>
                <Input id="state" value={form.state} disabled={!editable} maxLength={2}
                  onChange={(e) => set({ state: e.target.value.toUpperCase() })} />
              </div>
            </div>

            {/* Cross-module links (R7). Only entities the server says this
                creator controls are offered; a link is dropped from the public
                reel automatically if the target stops being live. */}
            <div className="space-y-3 rounded-lg border p-4">
              <div>
                <p className="text-sm font-medium">Link this reel</p>
                <p className="text-xs text-muted-foreground">
                  Optional. Attach a business, deal, event or story you manage so viewers get a real destination.
                </p>
              </div>
              {linksLoading ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {([
                    { key: "businessId" as const, label: "Business", options: linkable.businesses },
                    { key: "dealId" as const, label: "Deal", options: linkable.deals },
                    { key: "eventId" as const, label: "Event", options: linkable.events },
                    { key: "newsId" as const, label: "Story", options: linkable.news },
                  ]).map(({ key, label, options }) => (
                    <div key={key} className="space-y-1.5">
                      <Label>{label}</Label>
                      <Select
                        value={form[key]}
                        disabled={!editable || options.length === 0}
                        onValueChange={(v) => set({ [key]: v } as Partial<FormState>)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={options.length ? `No ${label.toLowerCase()} linked` : `No ${label.toLowerCase()} available`} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>No {label.toLowerCase()}</SelectItem>
                          {options.map((o) => (
                            <SelectItem key={o.id} value={o.id}>
                              {o.label}{o.subtitle ? ` · ${o.subtitle}` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              )}
            </div>


            {editable && (
              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{reel?.video_path ? "Replace video" : "Upload video"}</p>
                    <p className="text-xs text-muted-foreground">{SUPPORTED_VIDEO_LABEL} · vertical 9:16 · up to {Math.round(MAX_VIDEO_BYTES / (1024 * 1024))}MB</p>
                  </div>
                  {uploading && (
                    <Button size="sm" variant="ghost" onClick={() => abortRef.current?.abort()}>
                      <X className="h-3.5 w-3.5 mr-1" /> Cancel
                    </Button>
                  )}
                </div>

                <Input type="file" accept="video/mp4,video/quicktime,video/webm" disabled={uploading}
                  onChange={(e) => void handleVideo(e.target.files?.[0] ?? null)} />

                {uploading && (
                  <div className="space-y-1">
                    <Progress value={progress} />
                    <p className="text-xs text-muted-foreground">Uploading… {progress}%</p>
                  </div>
                )}
                {uploadError && (
                  <p className="text-xs text-destructive">{uploadError} Your draft is saved — pick the file again to retry.</p>
                )}
                {warning && <p className="text-xs text-amber-700">{warning}</p>}

              </div>
            )}
            <ReelPosterPicker key={reel?.id ?? 'new'} reelId={reel?.id} videoUrl={previewUrl} ensureRecordId={persist} disabled={uploading||!editable}/>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Preview</CardTitle></CardHeader>
            <CardContent>
              <div className="mx-auto w-full max-w-[220px] aspect-[9/16] rounded-lg bg-black overflow-hidden grid place-items-center">
                {previewUrl ? (
                  <video
                    src={previewUrl}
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
                  <div className="text-center text-white/60 text-xs px-4">
                    <Film className="h-6 w-6 mx-auto mb-2" />
                    {reel?.video_path ? "Loading your video…" : "Upload a video to preview it here."}
                  </div>
                )}
              </div>
              <div className="mt-3 space-y-1 text-sm">
                <p className="font-medium truncate">{form.title || "Untitled reel"}</p>
                {form.caption && <p className="text-xs text-muted-foreground line-clamp-3">{form.caption}</p>}
                <p className="text-xs text-muted-foreground">
                  {[form.category, form.location].filter(Boolean).join(" · ") || "No category yet"}
                </p>
              </div>
            </CardContent>
          </Card>

          {editable && (
            <div className="sticky bottom-0 lg:static bg-background/95 backdrop-blur border rounded-lg p-3 flex flex-col gap-2">
              <Button variant="outline" onClick={handleSave} disabled={saving || uploading}>
                {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
                Save draft
              </Button>
              <label className="flex items-start gap-2 rounded-md border bg-muted/40 p-2 text-xs">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={rightsAttested}
                  onChange={(e) => setRightsAttested(e.target.checked)}
                />
                <span>
                  I have the rights to publish this video and its music, and it follows the{" "}
                  <Link to="/reels/guidelines" className="underline" target="_blank" rel="noreferrer">
                    Reels guidelines
                  </Link>.
                </span>
              </label>
              <Button onClick={handleSubmit} disabled={submitting || uploading || saving || !rightsAttested}>
                {submitting ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}
                {reel?.status === "rejected" ? "Resubmit for review" : "Submit for review"}
              </Button>
              {dirty && <p className="text-xs text-muted-foreground text-center">You have unsaved changes.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
