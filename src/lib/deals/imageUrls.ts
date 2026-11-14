/**
 * DesiHerald Deals — D4.2 read-time image URL resolution.
 *
 * Canonical value in the database is `deals.image_path`. Signed URLs are
 * minted at read time by the `deal-image-urls` edge function (1 hour TTL) and
 * memoized here for less than half that lifetime, so a cached response can
 * never outlive its URL. Nothing here ever persists a signed URL.
 */
import { supabase } from "@/integrations/supabase/client";

/** Signed URL lifetime issued by the broker. */
export const DEAL_IMAGE_TTL_MS = 60 * 60 * 1000;
/** Client memo window — deliberately well under the TTL. */
export const DEAL_IMAGE_CACHE_MS = 20 * 60 * 1000;

type Entry = { url: string; expiresAt: number };

const cache = new Map<string, Entry>();
let inflight: Map<string, Promise<Record<string, string>>> = new Map();

type ImageRow = { id: string; image_path?: string | null; image?: string | null };

const fresh = (id: string): string | null => {
  const hit = cache.get(id);
  if (hit && hit.expiresAt > Date.now()) return hit.url;
  if (hit) cache.delete(id);
  return null;
};

async function signBatch(ids: string[]): Promise<Record<string, string>> {
  const { data, error } = await supabase.functions.invoke("deal-image-urls", {
    body: { dealIds: ids },
  });
  if (error) throw error;
  const urls = ((data as any)?.urls ?? {}) as Record<string, string>;
  const expiresAt = Date.now() + DEAL_IMAGE_CACHE_MS;
  for (const [id, url] of Object.entries(urls)) cache.set(id, { url, expiresAt });
  return urls;
}

/**
 * Replace `image` on each row with a fresh signed URL derived from
 * `image_path`. Rows without a path keep whatever they had (legacy records).
 * One network call per page of results — never per row, never per render.
 */
export async function withDealImageUrls<T extends ImageRow>(rows: T[]): Promise<T[]> {
  const needed = rows
    .filter((r) => r.image_path && !fresh(r.id))
    .map((r) => r.id);

  if (needed.length) {
    const key = needed.slice().sort().join(",");
    let job = inflight.get(key);
    if (!job) {
      job = signBatch(needed).finally(() => inflight.delete(key));
      inflight.set(key, job);
    }
    try {
      await job;
    } catch {
      // Signing failure must not break the listing — rows fall back to placeholders.
    }
  }

  return rows.map((r) => (r.image_path ? { ...r, image: fresh(r.id) ?? null } : r));
}

/** Single row helper (deal detail). */
export async function withDealImageUrl<T extends ImageRow>(row: T | null): Promise<T | null> {
  if (!row) return row;
  const [out] = await withDealImageUrls([row]);
  return out;
}

/**
 * Error recovery: an image that fails to load (expired or rotated URL) drops
 * its memo entry and is re-signed once. Returns the fresh URL or null.
 */
export async function refreshDealImageUrl(dealId: string): Promise<string | null> {
  cache.delete(dealId);
  try {
    const urls = await signBatch([dealId]);
    return urls[dealId] ?? null;
  } catch {
    return null;
  }
}

/** Test/QA hook — clears the memo without touching storage. */
export function __clearDealImageCache() {
  cache.clear();
  inflight = new Map();
}
