import MediaUploadField from "@/components/media/MediaUploadField";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, ImageOff, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MAX_IMAGE_BYTES, MAX_LISTING_IMAGES,
  fetchListingMedia, removeListingImage, saveMediaOrder, setPrimaryImage,
  uploadListingImage, type ListingMedia,
} from "@/lib/marketplace/media";

/**
 * Seller-facing gallery manager for one listing (M6).
 * Ownership, file validation and image count are all enforced server-side —
 * this UI only makes the rules visible.
 */
export default function ListingMediaManager({
  listingId,
  onChanged,
}: {
  listingId: string;
  onChanged?: () => void;
}) {
  const [items, setItems] = useState<ListingMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [representative,setRepresentative]=useState("");

  const load = useCallback(async () => {
    try {
      setItems(await fetchListingMedia(listingId));
    } catch (e: unknown) {
      toast.error((e instanceof Error?e.message:null) || "Could not load photos.");
    }
    setLoading(false);
  }, [listingId]);

  useEffect(() => { load(); }, [load]);

  const refresh = async () => { await load(); onChanged?.(); };

  const move = async (index: number, dir: -1 | 1) => {
    const next = [...items];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setItems(next);
    setBusy(true);
    try {
      await saveMediaOrder(next);
      await refresh();
    } catch (e: unknown) {
      toast.error((e instanceof Error?e.message:null) || "Could not save the new order.");
      await load();
    }
    setBusy(false);
  };

  const makeCover = async (m: ListingMedia) => {
    setBusy(true);
    try {
      await setPrimaryImage(listingId, m.id);
      await refresh();
      toast.success("Cover photo updated");
    } catch (e: unknown) {
      toast.error((e instanceof Error?e.message:null) || "Could not set the cover photo.");
    }
    setBusy(false);
  };

  const remove = async (m: ListingMedia) => {
    setBusy(true);
    try {
      await removeListingImage(m);
      await refresh();
      toast.success("Photo removed");
    } catch (e: unknown) {
      toast.error((e instanceof Error?e.message:null) || "Could not remove this photo.");
    }
    setBusy(false);
  };

  const coverId = items.find((i) => i.is_primary)?.id ?? items[0]?.id;

  return (
    <section className="bg-card border border-border/60 rounded-2xl p-5 space-y-4">
      <MediaUploadField label="Upload listing cover" module="marketplace" role="primary" recordId={listingId} value={representative} onChange={setRepresentative}/>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Photos</h2>
          <p className="text-xs text-muted-foreground mt-1">
            {items.length}/{MAX_LISTING_IMAGES} · JPEG, PNG or WebP · up to 5MB each. The first photo is your cover.
          </p>
        </div>
        <label className="text-xs">Add legacy gallery photo<input aria-label="Add legacy gallery photo" type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||items.length>=MAX_LISTING_IMAGES} onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;setBusy(true);try{await uploadListingImage(listingId,file,items.length);await refresh();}catch(error){toast.error(error instanceof Error?error.message:"Upload failed");}finally{setBusy(false);}}}/></label>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[4/3] rounded-xl bg-muted animate-pulse" />)}
        </div>
      ) : items.length === 0 ? (
        <div className="border border-dashed rounded-xl p-8 text-center text-sm text-muted-foreground">
          <ImageOff className="h-5 w-5 mx-auto mb-2" />
          No photos yet. Listings with photos get far more responses.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {items.map((m, i) => (
            <div key={m.id} className="rounded-xl border overflow-hidden bg-background">
              <div className="relative">
                <img src={m.url} alt={`Listing photo ${i + 1}`} loading="lazy" className="w-full aspect-[4/3] object-cover" />
                {m.id === coverId && (
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold px-2 py-0.5">
                    Cover
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between p-1.5 gap-0.5">
                <div className="flex">
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="Move photo earlier">
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={busy || i === items.length - 1} onClick={() => move(i, 1)} aria-label="Move photo later">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="flex">
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" disabled={busy || m.id === coverId} onClick={() => makeCover(m)} aria-label="Make cover photo">
                    <Star className={`h-3.5 w-3.5 ${m.id === coverId ? "fill-current" : ""}`} />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7 text-destructive" disabled={busy} onClick={() => remove(m)} aria-label="Remove photo">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-[11px] text-muted-foreground">
        Max file size {(MAX_IMAGE_BYTES / (1024 * 1024)).toFixed(0)}MB. Changing photos on a live listing sends it back for a quick review.
      </p>
    </section>
  );
}
