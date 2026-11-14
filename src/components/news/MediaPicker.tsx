import ResolvedMedia from "@/components/media/ResolvedMedia";
import { uploadMedia } from "@/lib/media/client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Loader2, Search, Upload, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { validateUpload } from "@/lib/admin/uploadValidation";

/**
 * Shared Media Library picker for News.
 *
 * Reuses the existing `media_assets` table and the `media` storage bucket — no
 * News-only bucket, no weakened upload rules. Alt text, caption and credit are
 * stored on the asset so they travel with the image everywhere it is used.
 */

export type PickedMedia = {
  url: string;
  alt: string | null;
  caption: string | null;
  credit: string | null;
};

type Asset = {
  id: string;
  url: string;
  alt_text: string | null;
  caption: string | null;
  credit: string | null;
  original_filename: string | null;
  kind: string;
  created_at: string;
};

const SELECT = "id,url,alt_text,caption,credit,original_filename,kind,created_at";

export async function loadMediaByUrl(url: string | null | undefined): Promise<PickedMedia | null> {
  if (!url) return null;
  const { data } = await supabase
    .from("media_assets")
    .select(SELECT)
    .eq("url", url)
    .maybeSingle();
  if (!data) return null;
  const a = data as unknown as Asset;
  return { url: a.url, alt: a.alt_text, caption: a.caption, credit: a.credit };
}

export default function MediaPicker({
  open,
  onOpenChange,
  onSelect,
  title = "Choose an image",
  description = "Pick an image from the DesiHerald Media Library or upload a new one.",
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSelect: (m: PickedMedia) => void;
  title?: string;
  description?: string;
}) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Asset | null>(null);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [credit, setCredit] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("media_assets")
      .select(SELECT)
      .in("kind", ["image", "thumbnail", "banner", "logo"])
      .order("created_at", { ascending: false })
      .limit(60);
    if (q.trim()) query = query.or(`original_filename.ilike.%${q.trim()}%,alt_text.ilike.%${q.trim()}%`);
    const { data, error } = await query;
    if (error) toast.error(error.message);
    setAssets((data as unknown as Asset[]) || []);
    setLoading(false);
  }, [q]);

  useEffect(() => { if (open) load(); }, [open, load]);

  useEffect(() => {
    if (!selected) return;
    setAlt(selected.alt_text || "");
    setCaption(selected.caption || "");
    setCredit(selected.credit || "");
  }, [selected]);

  const upload = async (file: File) => {
    const check = (await validateUpload(file, "image")) as { ok: boolean; reason?: string };
    if (!check.ok) { toast.error(check.reason || "That file is not allowed."); return; }
    setUploading(true);
    try {
      const next=await uploadMedia(file,"news","cover",()=>{});
      const {data:inserted,error:insErr}=await supabase.from("media_assets").select(SELECT).eq("id",next.id).single();
      if(insErr)throw insErr;
      toast.success("Uploaded to the Media Library");
      const a = inserted as unknown as Asset;
      setAssets((prev) => [a, ...prev]);
      setSelected(a);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const confirm = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("media_assets")
        .update({ alt_text: alt || null, caption: caption || null, credit: credit || null })
        .eq("id", selected.id);
      if (error) throw error;
      onSelect({ url: selected.url, alt: alt || null, caption: caption || null, credit: credit || null });
      onOpenChange(false);
      setSelected(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the image details");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden />
            <Input
              className="pl-8"
              placeholder="Search the Media Library by filename or alt text"
              aria-label="Search the Media Library"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") load(); }}
            />
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label="Upload a new image"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }}
          />
          <Button variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Upload className="w-4 h-4 mr-1" />}
            Upload new
          </Button>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-muted-foreground">Loading the Media Library…</div>
        ) : assets.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            <ImageIcon className="w-6 h-6 mx-auto mb-2" aria-hidden />
            No images found. Upload one to get started.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {assets.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelected(a)}
                aria-pressed={selected?.id === a.id}
                className={`relative rounded border overflow-hidden aspect-[4/3] focus:outline-none focus:ring-2 focus:ring-ring ${
                  selected?.id === a.id ? "ring-2 ring-primary border-primary" : ""
                }`}
              >
                <ResolvedMedia privatePreview src={a.url} alt={a.alt_text || a.original_filename || "Media asset"} className="w-full h-full object-cover" />
                {selected?.id === a.id && (
                  <span className="absolute bottom-0 inset-x-0 bg-primary text-primary-foreground text-[10px] py-0.5">Selected</span>
                )}
              </button>
            ))}
          </div>
        )}

        {selected && (
          <div className="space-y-3 border-t pt-3">
            <div>
              <Label htmlFor="media-alt">Alt text</Label>
              <Input id="media-alt" value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="Describe the image for screen readers" />
            </div>
            <div>
              <Label htmlFor="media-caption">Caption</Label>
              <Textarea id="media-caption" rows={2} value={caption} onChange={(e) => setCaption(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="media-credit">Photographer / source credit</Label>
              <Input id="media-credit" value={credit} onChange={(e) => setCredit(e.target.value)} placeholder="e.g. Priya Nair / DesiHerald" />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={confirm} disabled={!selected || saving}>
            {saving && <Loader2 className="w-4 h-4 mr-1 animate-spin" />} Use this image
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
