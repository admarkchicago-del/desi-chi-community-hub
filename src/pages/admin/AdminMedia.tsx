import ResolvedMedia from "@/components/media/ResolvedMedia";
import { reviewMedia, prepareMedia,decideRecommendation,cleanupMedia } from "@/lib/media/client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Image as ImageIcon, ExternalLink, Upload, Search, Trash2, Loader2, FileText, Film, Link as LinkIcon } from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";
import { validateUpload, type UploadKind } from "@/lib/admin/uploadValidation";

type MediaKind = "image" | "logo" | "video" | "document" | "thumbnail" | "banner";

type MediaAsset = {
  id: string;
  contract_version?:number|null;
  asset_version?:number;
  moderation_state?:string;
  processing_state?:string;
  source_module?:string;
  source_record_id?:string|null;
  media_role?:string;
  analysis?:{status?:string;decision?:string};
  kind: MediaKind | string;
  url: string;
  storage_path: string | null;
  mime_type: string | null;
  file_size: number | null;
  width: number | null;
  height: number | null;
  alt_text: string | null;
  caption: string | null;
  original_filename: string | null;
  uploaded_by: string | null;
  used_in: any[];
  created_at: string;
};

type RefAsset = {
  id: string;
  url: string;
  caption?: string | null;
  source: string;
  record_id: string;
  created_at: string;
  kind: "image" | "video";
};

const KINDS: MediaKind[] = ["image", "logo", "video", "document", "thumbnail", "banner"];

function fmtBytes(n: number | null | undefined) {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function detectKind(file: File): MediaKind {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("image/")) return "image";
  return "document";
}

async function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/")) return null;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { resolve({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { resolve(null); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

export default function AdminMedia() {
  const [tab, setTab] = useState<"library" | "references">("library");

  // Library state
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadKind, setUploadKind] = useState<MediaKind>("image");

  // References state (legacy aggregation)
  const [refs, setRefs] = useState<RefAsset[]>([]);
  const [refsLoading, setRefsLoading] = useState(false);
  const [refsSource, setRefsSource] = useState("all");

  const loadAssets = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("media_assets")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) toast.error(error.message);
    setAssets((data as any) || []);
    setLoading(false);
  };

  const loadRefs = async () => {
    setRefsLoading(true);
    const [biz, deals, reels, news] = await Promise.all([
      supabase.from("business_media").select("id,url,caption,business_id,created_at").order("created_at", { ascending: false }).limit(300),
      supabase.from("deals").select("id,images,title,created_at").not("images", "is", null).order("created_at", { ascending: false }).limit(300),
      supabase.from("reels").select("id,video_url,caption,created_at").order("created_at", { ascending: false }).limit(200),
      supabase.from("news_articles").select("id,cover_image,title,created_at").not("cover_image", "is", null).order("created_at", { ascending: false }).limit(200),
    ]);
    const out: RefAsset[] = [];
    ((biz.data as any[]) || []).forEach((b) => out.push({ id: b.id, url: b.url, caption: b.caption, source: "directory", record_id: b.business_id, created_at: b.created_at, kind: "image" }));
    ((deals.data as any[]) || []).forEach((d) => {
      const imgs = Array.isArray(d.images) ? d.images : [];
      imgs.forEach((u: any, i: number) => out.push({ id: `${d.id}-${i}`, url: String(u), caption: d.title, source: "deals", record_id: d.id, created_at: d.created_at, kind: "image" }));
    });
    ((reels.data as any[]) || []).forEach((r) => out.push({ id: r.id, url: r.video_url, caption: r.caption, source: "reels", record_id: r.id, created_at: r.created_at, kind: "video" }));
    ((news.data as any[]) || []).forEach((n) => out.push({ id: n.id, url: n.cover_image, caption: n.title, source: "news", record_id: n.id, created_at: n.created_at, kind: "image" }));
    setRefs(out);
    setRefsLoading(false);
  };

  useEffect(() => { loadAssets(); }, []);
  useEffect(() => { if (tab === "references" && refs.length === 0) loadRefs(); }, [tab]);

  const filtered = useMemo(() => {
    return assets.filter((a) => {
      if (kindFilter !== "all" && a.kind !== kindFilter) return false;
      if (q) {
        const needle = q.toLowerCase();
        const hay = `${a.alt_text || ""} ${a.caption || ""} ${a.original_filename || ""} ${a.url}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [assets, kindFilter, q]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: assets.length };
    assets.forEach((a) => (c[a.kind] = (c[a.kind] || 0) + 1));
    return c;
  }, [assets]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) { toast.error("Sign in required"); return; }
    setUploading(true);
    let success = 0;
    for (const file of Array.from(files)) {
      try {
        const detected = (uploadKind || detectKind(file)) as UploadKind;
        const v = await validateUpload(file, detected);
        if (v.ok === false) { toast.error(`${file.name}: ${v.reason}`); continue; }
        const ext = file.name.split(".").pop() || "bin";
        const path = `${u.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: upErr } = await supabase.storage.from("media").upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) throw upErr;
        const { data: signed } = await supabase.storage.from("media").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
        const url = signed?.signedUrl || supabase.storage.from("media").getPublicUrl(path).data.publicUrl;
        const { error: insErr } = await supabase.from("media_assets").insert({
          kind: detected, url, storage_path: path,
          mime_type: file.type, file_size: file.size,
          width: v.meta.width ?? null, height: v.meta.height ?? null,
          original_filename: file.name, uploaded_by: u.user.id,
        });
        if (insErr) throw insErr;
        success++;
      } catch (e: any) {
        toast.error(`${file.name}: ${e.message}`);
      }
    }
    setUploading(false);
    if (success > 0) {
      toast.success(`Uploaded ${success} file${success === 1 ? "" : "s"}`);
      await logAudit({ action: "upload", module: "media", record_table: "media_assets", diff: { count: success } });
      loadAssets();
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const saveEdit = async () => {
    if (!editing) return;
    if(editing.contract_version===1){toast.error("Use media review controls for versioned uploads.");return;}
    const { error } = await supabase.from("media_assets").update({
      alt_text: editing.alt_text, caption: editing.caption, kind: editing.kind,
    }).eq("id", editing.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Saved");
    await logAudit({ action: "update", module: "media", record_table: "media_assets", record_id: editing.id });
    setEditing(null); loadAssets();
  };

  const removeAsset = async (a: MediaAsset) => {
    if(a.contract_version===1){toast.error("Versioned originals are preserved. Reject from the review controls instead.");return;}
    if (!confirm(`Delete ${a.original_filename || "asset"}?`)) return;
    if (a.storage_path) {
      await supabase.storage.from("media").remove([a.storage_path]);
    }
    const { error } = await supabase.from("media_assets").delete().eq("id", a.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Deleted");
    await logAudit({ action: "delete", module: "media", record_table: "media_assets", record_id: a.id });
    loadAssets();
  };

  const filteredRefs = useMemo(() => refs.filter((r) => refsSource === "all" || r.source === refsSource), [refs, refsSource]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Media Library</h1>
          <p className="text-sm text-muted-foreground">Upload, organize, and reuse images, logos, videos, banners, and documents.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" className="gap-1.5">
            <Link to="/videos/submit"><ExternalLink className="h-4 w-4" /> Submit a Video</Link>
          </Button>
          <Select value={uploadKind} onValueChange={(v) => setUploadKind(v as MediaKind)}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>{KINDS.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
          </Select>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => handleUpload(e.target.files)}
            accept="image/*,video/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
          />
          <Button onClick={() => fileInputRef.current?.click()} disabled={uploading} className="gap-1.5">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Upload
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList>
          <TabsTrigger value="library">Library ({assets.length})</TabsTrigger>
          <TabsTrigger value="references">In-use references</TabsTrigger>
        </TabsList>

        <TabsContent value="library" className="space-y-4"><Button variant="outline" onClick={async()=>{try{const result=await cleanupMedia();toast.info(`Dry run: ${result.candidates?.length||0} unattached expired uploads; nothing removed.`);}catch(e){toast.error(e instanceof Error?e.message:"Cleanup unavailable");}}}>Preview orphan cleanup</Button>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {["all", ...KINDS].map((s) => (
              <Card key={s} className={`p-3 cursor-pointer transition ${kindFilter === s ? "ring-2 ring-primary" : "hover:bg-muted/40"}`} onClick={() => setKindFilter(s)}>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">{s}</div>
                <div className="text-xl font-semibold">{counts[s] || 0}</div>
              </Card>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative max-w-sm flex-1">
              <Search className="h-4 w-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search alt text, captions, filenames…" className="pl-8" />
            </div>
            <Select value={kindFilter} onValueChange={setKindFilter}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {KINDS.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
          ) : filtered.length === 0 ? (
            <Card className="p-10 text-center text-sm text-muted-foreground">
              No media yet. Click <strong>Upload</strong> to add files.
            </Card>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {filtered.map((a) => (
                <Card key={a.id} className="overflow-hidden group">
                  <button onClick={() => setEditing(a)} className="block w-full text-left">
                    <div className="aspect-square bg-muted/40 relative">
                      {a.kind === "video" || a.mime_type?.startsWith("video/") ? (
                        <div className="h-full w-full flex items-center justify-center text-muted-foreground"><Film className="h-8 w-8" /></div>
                      ) : a.kind === "document" || (a.mime_type && !a.mime_type.startsWith("image/")) ? (
                        <div className="h-full w-full flex items-center justify-center text-muted-foreground"><FileText className="h-8 w-8" /></div>
                      ) : (
                        <ResolvedMedia privatePreview src={a.url} alt={a.alt_text||""} className="h-full w-full"/>
                      )}
                      <div className="absolute top-1 left-1 text-[10px] uppercase tracking-wider bg-background/80 backdrop-blur px-1.5 py-0.5 rounded">{a.kind}</div>
                    </div>
                  </button>
                  <div className="p-2 space-y-1">
                    <div className="text-xs font-medium truncate">{a.original_filename || a.alt_text || "Untitled"}</div>
                    <div className="text-[11px] text-muted-foreground flex items-center justify-between gap-1">
                      <span>{fmtBytes(a.file_size)}</span>
                      <span>{a.width && a.height ? `${a.width}×${a.height}` : ""}</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">{new Date(a.created_at).toLocaleDateString()}</div>
                  {a.contract_version===1&&<div className="space-y-2"><p className="text-xs">Recommendation: {a.analysis?.status||'not requested'} · {a.analysis?.decision||'undecided'}</p><p className="text-xs">{a.moderation_state==='approved'?'Approved candidate; public delivery requires an eligible record.':'Replacement pending/rejected: previous approved media remains selected.'}</p>{(['accept','adjust','ignore','reject'] as const).map(decision=><Button key={decision} size="sm" variant="outline" onClick={async()=>{try{await decideRecommendation(a.id,a.asset_version||1,decision,decision==='adjust'?{mode:'contain',x:.5,y:.5}:undefined);void loadAssets();}catch(e){toast.error(e instanceof Error?e.message:'Decision failed');}}}>{decision==='adjust'?'Adjust to full image':decision[0].toUpperCase()+decision.slice(1)}</Button>)}<p className="text-xs">{a.source_module} · {a.moderation_state} · {a.processing_state}</p><Button size="sm" variant="outline" onClick={async()=>{try{await prepareMedia(a.id,a.asset_version||1);void loadAssets();}catch(e){toast.error(e instanceof Error?e.message:"Processing failed");}}}>Prepare previews</Button><Button size="sm" variant="outline" onClick={async()=>{try{await reviewMedia(a.id,a.asset_version||1,"approved");void loadAssets();}catch(e){toast.error(e instanceof Error?e.message:"Review failed");}}}>Approve media</Button><Button size="sm" variant="ghost" onClick={async()=>{try{await reviewMedia(a.id,a.asset_version||1,"rejected");void loadAssets();}catch(e){toast.error(e instanceof Error?e.message:"Review failed");}}}>Reject</Button></div>}
                    <div className="flex items-center gap-1 pt-1">
                      <a href={a.url} target="_blank" rel="noreferrer" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"><ExternalLink className="h-3 w-3" /> Open</a>
                      <Button size="icon" variant="ghost" className="ml-auto h-7 w-7" onClick={() => removeAsset(a)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="references" className="space-y-4">
          <p className="text-sm text-muted-foreground">Media currently referenced by records across modules.</p>
          <div className="flex items-center gap-2">
            <Select value={refsSource} onValueChange={setRefsSource}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["all", "directory", "deals", "reels", "news"].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" onClick={loadRefs} disabled={refsLoading}>
              {refsLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Refresh"}
            </Button>
          </div>
          {refsLoading ? (
            <div className="text-sm text-muted-foreground">Loading…</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {filteredRefs.slice(0, 240).map((a) => (
                <a key={`${a.source}-${a.id}`} href={a.url} target="_blank" rel="noreferrer" className="group block">
                  <div className="aspect-square overflow-hidden rounded-md border border-border bg-muted/40 relative">
                    {a.kind === "video" ? (
                      <div className="h-full w-full flex items-center justify-center text-muted-foreground"><Film className="h-6 w-6" /></div>
                    ) : (
                      <img src={a.url} alt={a.caption || ""} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                    )}
                    <div className="absolute top-1 left-1 text-[10px] uppercase tracking-wider bg-background/80 backdrop-blur px-1.5 py-0.5 rounded">{a.source}</div>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground truncate flex items-center gap-1">
                    <LinkIcon className="h-3 w-3 shrink-0" />
                    <span className="truncate">{a.caption || "Untitled"}</span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Edit media</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-muted/40 rounded-md overflow-hidden aspect-square flex items-center justify-center">
                {editing.kind === "video" || editing.mime_type?.startsWith("video/") ? (
                  <video src={editing.url} controls className="h-full w-full object-contain" />
                ) : editing.mime_type?.startsWith("image/") || ["image", "logo", "thumbnail", "banner"].includes(editing.kind) ? (
                  <ResolvedMedia privatePreview src={editing.url} alt={editing.alt_text||""} className="h-full w-full"/>
                ) : (
                  <FileText className="h-12 w-12 text-muted-foreground" />
                )}
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <Label>Type</Label>
                  <Select value={editing.kind as string} onValueChange={(v) => setEditing({ ...editing, kind: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{KINDS.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Alt text</Label>
                  <Input value={editing.alt_text || ""} onChange={(e) => setEditing({ ...editing, alt_text: e.target.value })} placeholder="Describe this image for accessibility" />
                </div>
                <div>
                  <Label>Caption</Label>
                  <Textarea value={editing.caption || ""} onChange={(e) => setEditing({ ...editing, caption: e.target.value })} rows={2} />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground pt-2 border-t border-border">
                  <div><div className="font-medium text-foreground">Filename</div><div className="truncate">{editing.original_filename || "—"}</div></div>
                  <div><div className="font-medium text-foreground">Size</div>{fmtBytes(editing.file_size)}</div>
                  <div><div className="font-medium text-foreground">Dimensions</div>{editing.width && editing.height ? `${editing.width}×${editing.height}` : "—"}</div>
                  <div><div className="font-medium text-foreground">Type</div>{editing.mime_type || "—"}</div>
                  <div><div className="font-medium text-foreground">Uploaded</div>{new Date(editing.created_at).toLocaleString()}</div>
                  <div><div className="font-medium text-foreground">Uploaded by</div><span className="truncate block">{editing.uploaded_by?.slice(0, 8) || "—"}</span></div>
                </div>
                <div>
                  <Label>URL</Label>
                  <Input readOnly value={editing.url} onClick={(e) => (e.target as HTMLInputElement).select()} />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEdit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
