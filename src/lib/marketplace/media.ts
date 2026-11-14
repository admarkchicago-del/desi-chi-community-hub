import { supabase } from "@/integrations/supabase/client";

/**
 * Marketplace M6 — canonical listing media access layer.
 *
 * One model: `marketplace_listing_media` rows + objects in the private
 * `marketplace-media` bucket, keyed `{listing_id}/{uuid}.{ext}`.
 * The path is predictable on purpose — authority comes from storage policies and
 * table RLS (listing owner or Marketplace staff), never from path obscurity.
 *
 * `classifieds_listings.images` is a derived mirror maintained by a database
 * trigger so search, cards and the M2 material-edit detector keep working.
 */
export const MARKETPLACE_MEDIA_BUCKET = "marketplace-media";
export const MAX_LISTING_IMAGES = 8;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** Signed-URL lifetime for stored media references (mirrors the Directory convention). */
const SIGNED_TTL = 60 * 60 * 24 * 365 * 5;

export interface ListingMedia {
  id: string;
  listing_id: string;
  storage_path: string;
  url: string;
  mime_type: string;
  byte_size: number | null;
  sort_order: number;
  is_primary: boolean;
  created_at: string;
}

export async function fetchListingMedia(listingId: string): Promise<ListingMedia[]> {
  const { data, error } = await supabase
    .from("marketplace_listing_media" as any)
    .select("id,listing_id,storage_path,url,mime_type,byte_size,sort_order,is_primary,created_at")
    .eq("listing_id", listingId)
    .order("is_primary", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return ((data as any[]) || []) as ListingMedia[];
}

function extensionFor(file: File) {
  const fromType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  return fromType[file.type] || "jpg";
}

/** Client-side gate. The database trigger and storage policies re-check everything. */
export function validateImage(file: File) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Only JPEG, PNG or WebP images are allowed.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Each image must be 5MB or smaller.");
  }
}

export async function uploadListingImage(listingId: string, file: File, sortOrder: number) {
  validateImage(file);
  // Safe, non-identifying object name — never the original filename.
  const path = `${listingId}/${crypto.randomUUID()}.${extensionFor(file)}`;
  const up = await supabase.storage
    .from(MARKETPLACE_MEDIA_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) throw new Error(up.error.message);

  const signed = await supabase.storage.from(MARKETPLACE_MEDIA_BUCKET).createSignedUrl(path, SIGNED_TTL);
  if (signed.error || !signed.data?.signedUrl) {
    await supabase.storage.from(MARKETPLACE_MEDIA_BUCKET).remove([path]);
    throw new Error(signed.error?.message || "Could not generate an image URL.");
  }

  const { data, error } = await supabase
    .from("marketplace_listing_media" as any)
    .insert({
      listing_id: listingId,
      storage_path: path,
      url: signed.data.signedUrl,
      mime_type: file.type,
      byte_size: file.size,
      sort_order: sortOrder,
    } as any)
    .select("id")
    .single();

  if (error) {
    // Never leave an orphan object behind when the row is rejected.
    await supabase.storage.from(MARKETPLACE_MEDIA_BUCKET).remove([path]);
    throw new Error(error.message);
  }
  return data as unknown as { id: string };
}

export async function removeListingImage(media: ListingMedia) {
  const { error } = await supabase.from("marketplace_listing_media" as any).delete().eq("id", media.id);
  if (error) throw new Error(error.message);
  await supabase.storage.from(MARKETPLACE_MEDIA_BUCKET).remove([media.storage_path]);
}

/** Persist gallery order. Order is server-side state, never a client-only concern. */
export async function saveMediaOrder(items: ListingMedia[]) {
  for (let i = 0; i < items.length; i++) {
    const { error } = await supabase
      .from("marketplace_listing_media" as any)
      .update({ sort_order: i } as any)
      .eq("id", items[i].id);
    if (error) throw new Error(error.message);
  }
}

/** Exactly one primary image per listing (enforced by a partial unique index). */
export async function setPrimaryImage(listingId: string, mediaId: string) {
  const clear = await supabase
    .from("marketplace_listing_media" as any)
    .update({ is_primary: false } as any)
    .eq("listing_id", listingId)
    .neq("id", mediaId);
  if (clear.error) throw new Error(clear.error.message);
  const { error } = await supabase
    .from("marketplace_listing_media" as any)
    .update({ is_primary: true } as any)
    .eq("id", mediaId);
  if (error) throw new Error(error.message);
}
