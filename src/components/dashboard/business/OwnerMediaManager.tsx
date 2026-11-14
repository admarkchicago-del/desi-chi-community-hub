import {assetId} from "@/lib/media/client";
import DirectoryImages from '@/components/media/DirectoryImages';
import MediaUploadField from "@/components/media/MediaUploadField";
import { useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2, Trash2, Upload, ImageOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { saveOwnerBusiness, friendlyError } from "@/lib/directory/ownerSave";
import { useBusinessEntitlements } from "@/hooks/useBusinessEntitlements";
import type { OwnerBusiness } from "@/hooks/useOwnerBusinesses";

const BUCKET = "business-media";
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const SIGNED_TTL = 60 * 60 * 24 * 365 * 5;
// Gallery capacity is an entitlement resolved server-side; the backend trigger
// rejects anything above it, so this value is a UX hint only.
const FALLBACK_GALLERY = 5;

type Slot = "logo" | "cover_image" | "gallery";

export default function OwnerMediaManager({
  business,
  onSaved,
}: {
  business: OwnerBusiness;
  onSaved: (row: any) => void;
}) {
  const [busy, setBusy] = useState<Slot | null>(null);
  const [photoRefresh, setPhotoRefresh] = useState(0);
  const { limit, loading: entLoading } = useBusinessEntitlements(business.id);
  const maxGallery = entLoading ? FALLBACK_GALLERY : limit("profile.gallery_limit");
  const gallery: string[] = Array.isArray(business.gallery) ? business.gallery : [];

  async function uploadFile(file: File): Promise<string> {
    if (!ALLOWED.includes(file.type)) throw new Error("Only JPG, PNG, WebP or AVIF images are allowed.");
    if (file.size > MAX_BYTES) throw new Error("Image must be 5MB or smaller.");
    // Storage path is always scoped to this business id — RLS enforces ownership.
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${business.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    const { data: signed, error: sErr } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_TTL);
    if (sErr || !signed?.signedUrl) throw sErr || new Error("Could not generate image URL.");
    return signed.signedUrl;
  }

  async function handleUpload(slot: Slot, files: FileList | null) {
    if (!files?.length) return;
    setBusy(slot);
    try {
      if (slot === "gallery") {
        const room = maxGallery - gallery.length;
        if (room <= 0) throw new Error(`Your plan includes ${maxGallery} gallery photos. Existing photos are never removed — remove one or ask the Desi Herald team about Premium.`);
        const picked = Array.from(files).slice(0, room);
        const urls: string[] = [];
        for (const f of picked) urls.push(await uploadFile(f));
        const { data, error } = await saveOwnerBusiness(business.id, { gallery: [...gallery, ...urls] });
        if (error || !data) throw error || new Error("Save failed");
        onSaved(data);
      } else {
        const url = await uploadFile(files[0]);
        const { data, error } = await saveOwnerBusiness(business.id, { [slot]: url });
        if (error || !data) throw error || new Error("Save failed");
        onSaved(data);
      }
      toast.success("Photo uploaded");
    } catch (e: any) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  async function removeStored(url: string) {
    const marker = `/${BUCKET}/`;
    const idx = url.indexOf(marker);
    if (idx === -1) return;
    let path = url.slice(idx + marker.length).split("?")[0];
    try { path = decodeURIComponent(path); } catch { /* keep raw */ }
    if (!path.startsWith(`${business.id}/`)) return; // never touch another business's files
    await supabase.storage.from(BUCKET).remove([path]);
  }

  async function handleRemove(slot: Slot, url?: string) {
    setBusy(slot);
    try {
      const patch = slot === "gallery" ? { gallery: gallery.filter((g) => g !== url) } : { [slot]: null };
      const { data, error } = await saveOwnerBusiness(business.id, patch);
      if (error || !data) throw error || new Error("Save failed");
      await removeStored(url || (business as any)[slot] || "");
      onSaved(data);
      toast.success("Photo removed");
    } catch (e: any) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <DirectoryImages key={business.id} listing={business} refresh={photoRefresh} />
      <div className="grid gap-4 sm:grid-cols-2">
        <MediaUploadField key={`${business.id}:logo`} label="Upload logo" module="directory" role="logo" recordId={business.id} value={business.logo} onReplacementRemoved={()=>setPhotoRefresh(n=>n+1)} onChange={async value=>{setPhotoRefresh(n=>n+1);if(assetId(value)){toast.success("Replacement saved for media review; current approved image is unchanged.");return;}const {data,error}=await saveOwnerBusiness(business.id,{logo:value||null});if(error)toast.error(friendlyError(error));else if(data)onSaved(data);}} />
        <MediaUploadField key={`${business.id}:cover`} label="Upload cover photo" module="directory" role="cover" recordId={business.id} value={business.cover_image} onReplacementRemoved={()=>setPhotoRefresh(n=>n+1)} onChange={async value=>{setPhotoRefresh(n=>n+1);if(assetId(value)){toast.success("Replacement saved for media review; current approved image is unchanged.");return;}const {data,error}=await saveOwnerBusiness(business.id,{cover_image:value||null});if(error)toast.error(friendlyError(error));else if(data)onSaved(data);}} />
      </div>

      <Card>
        <CardHeader className="pb-3 flex-row items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base">Gallery</CardTitle>
            <p className="text-xs text-muted-foreground">{gallery.length}/{maxGallery} photos</p>
          </div>
          <PickButton busy={busy === "gallery"} multiple label="Add photos" onPick={(f) => handleUpload("gallery", f)} />
        </CardHeader>
        <CardContent>
          {gallery.length === 0 ? (
            <div className="border border-dashed rounded-lg p-8 text-center text-sm text-muted-foreground">
              <ImageOff className="h-5 w-5 mx-auto mb-2" />
              No gallery photos yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {gallery.map((g) => (
                <div key={g} className="relative group rounded-lg overflow-hidden border">
                  <img src={g} alt="Business gallery photo" loading="lazy" className="w-full aspect-[4/3] object-contain bg-muted" />
                  <Button
                    type="button" size="icon" variant="destructive"
                    className="absolute top-1.5 right-1.5 h-7 w-7 opacity-90"
                    disabled={busy === "gallery"} onClick={() => handleRemove("gallery", g)}
                    aria-label="Remove photo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SingleSlot({
  title, hint, url, busy, onPick, onRemove, aspect,
}: { title: string; hint: string; url?: string | null; busy: boolean; onPick: (f: FileList | null) => void; onRemove: () => void; aspect: string }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {url ? (
          <img src={url} alt={`${title} preview`} className={`w-full ${aspect} object-cover rounded-lg border`} />
        ) : (
          <div className={`w-full ${aspect} rounded-lg border border-dashed grid place-items-center text-muted-foreground`}>
            <ImageOff className="h-5 w-5" />
          </div>
        )}
        <div className="flex gap-2">
          <PickButton busy={busy} label={url ? "Replace" : "Upload"} onPick={onPick} />
          {url && (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
              <Trash2 className="h-3.5 w-3.5 mr-1" />Remove
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function PickButton({ busy, label, multiple, onPick }: { busy: boolean; label: string; multiple?: boolean; onPick: (f: FileList | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref} type="file" accept={ALLOWED.join(",")} multiple={multiple} className="hidden"
        onChange={(e) => { onPick(e.target.files); e.currentTarget.value = ""; }}
      />
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => ref.current?.click()}>
        {busy ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Upload className="h-3.5 w-3.5 mr-1" />}
        {label}
      </Button>
    </>
  );
}
