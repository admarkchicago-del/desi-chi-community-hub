import { supabase } from "@/integrations/supabase/client";
import { dealsErrorMessage } from "@/lib/deals/api";

/**
 * Deals media contract.
 *
 * One image per deal, stored in the private `deal-media` bucket keyed
 * `{business_id}/{deal_id}/{uuid}.{ext}`. Authority lives in storage policies
 * (business owner or Deals staff) and in `deals_set_image` / `deals_clear_image`,
 * which also enforce the draft/rejected lifecycle window.
 *
 * `deals.image_path` is the canonical reference. Signed URLs are never
 * persisted: public surfaces resolve them per request through the
 * `deal-image-urls` broker, and owner/staff surfaces sign on read via
 * `signDealImage` below.
 */
export const DEAL_MEDIA_BUCKET = "deal-media";
export const MAX_DEAL_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_DEAL_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** Short-lived: display only, always re-signed on the next read. */
const SIGNED_TTL = 60 * 60;

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Client-side gate. Storage policies and the RPC re-check everything. */
export function validateDealImage(file: File) {
  if (!ALLOWED_DEAL_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Use a JPEG, PNG or WebP image.");
  }
  if (file.size > MAX_DEAL_IMAGE_BYTES) {
    throw new Error("The photo must be 5MB or smaller.");
  }
}

/**
 * Sign a stored deal object for an owner/staff surface. Returns null when the
 * caller is not allowed to read it (storage policies decide).
 */
export async function signDealImage(path: string | null | undefined) {
  if (!path) return null;
  const signed = await supabase.storage.from(DEAL_MEDIA_BUCKET).createSignedUrl(path, SIGNED_TTL);
  return signed.data?.signedUrl ?? null;
}

/** Sign many stored deal objects at once, de-duplicated by path. */
export async function signDealImages(paths: (string | null | undefined)[]) {
  const unique = Array.from(new Set(paths.filter(Boolean) as string[]));
  const out: Record<string, string> = {};
  await Promise.all(
    unique.map(async (path) => {
      const url = await signDealImage(path);
      if (url) out[path] = url;
    }),
  );
  return out;
}

/** Upload one deal photo and attach it server-side. Returns a signed preview URL. */
export async function uploadDealImage(businessId: string, dealId: string, file: File) {
  validateDealImage(file);
  const path = `${businessId}/${dealId}/${crypto.randomUUID()}.${EXT[file.type] || "jpg"}`;

  const up = await supabase.storage
    .from(DEAL_MEDIA_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) throw new Error(dealsErrorMessage(up.error));

  const { data: previousPath, error } = await (supabase as any).rpc("deals_set_image", {
    _deal_id: dealId,
    _path: path,
  });
  if (error) {
    // Never leave an orphan object behind when the server rejects the write.
    await supabase.storage.from(DEAL_MEDIA_BUCKET).remove([path]);
    throw new Error(dealsErrorMessage(error));
  }
  // Replacing a photo must not leave the superseded object behind.
  if (previousPath && previousPath !== path) {
    await supabase.storage.from(DEAL_MEDIA_BUCKET).remove([previousPath as string]);
  }

  const url = await signDealImage(path);
  if (!url) throw new Error("The photo was saved but could not be previewed. Refresh to try again.");
  return url;
}


/** Detach the deal photo server-side, then remove the stored object. */
export async function removeDealImage(dealId: string) {
  const { data, error } = await (supabase as any).rpc("deals_clear_image", { _deal_id: dealId });
  if (error) throw new Error(dealsErrorMessage(error));
  const path = data as string | null;
  if (path) await supabase.storage.from(DEAL_MEDIA_BUCKET).remove([path]);
}
