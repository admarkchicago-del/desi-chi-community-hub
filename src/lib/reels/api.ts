/**
 * DesiHerald Reels — canonical public client contract (R2).
 *
 * Every public read goes through the server-side read model
 * (`reels_public_feed`, `reels_public_search`, `reels_public_detail`), which
 * only ever exposes `status = 'approved'` reels. Drafts, pending, rejected and
 * archived reels — plus moderation notes, reviewer ids and audit metadata —
 * never leave the database.
 *
 * Media is stored in a **private** bucket. Playback URLs are minted on demand
 * as short-lived signed URLs and are NEVER written back into `public.reels`;
 * `video_path` / `thumbnail_path` remain the only persisted media references.
 */
import { supabase } from "@/integrations/supabase/client";
import { createSignedMediaCache } from "./mediaCache";

export type ReelCategoryValue = "Food" | "Events" | "Deals" | "Business" | "Community";
export const REEL_CATEGORIES: ReelCategoryValue[] = ["Food", "Events", "Deals", "Business", "Community"];

/** Public-safe reel record — mirrors the columns returned by the public RPCs. */
export interface PublicReel {
  id: string;
  slug: string | null;
  title: string;
  caption: string | null;
  category: ReelCategoryValue;
  hashtags: string[];
  location: string | null;
  city: string | null;
  state: string | null;
  source_type: "upload" | "youtube";
  youtube_id: string | null;
  embed_url: string | null;
  video_path: string | null;
  thumbnail_path: string | null;
  /** Only ever populated from verified media metadata — never fabricated. */
  duration_seconds: number | null;
  business_id: string | null;
  deal_id: string | null;
  event_id: string | null;
  is_sponsored: boolean;
  sponsor_label: string | null;
  is_featured: boolean;
  /**
   * R8 — how this row was delivered. `promoted` means a paid, labelled slot
   * granted by the server; the client never infers it.
   */
  placement: "organic" | "promoted";
  promotion_kind: "featured_feed" | "sponsored" | "spotlight" | null;
  published_at: string;
}

export interface FeedCursor {
  published_at: string;
  id: string;
}

export interface FeedPage {
  reels: PublicReel[];
  cursor: FeedCursor | null;
  /** False once the server returned fewer rows than requested. */
  hasMore: boolean;
}

const normalize = (row: Partial<PublicReel> & Pick<PublicReel, "id" | "published_at">): PublicReel => ({
  id: row.id,
  slug: row.slug ?? null,
  title: row.title ?? "Untitled reel",
  caption: row.caption ?? null,
  category: (row.category ?? "Community") as ReelCategoryValue,
  hashtags: row.hashtags ?? [],
  location: row.location ?? null,
  city: row.city ?? null,
  state: row.state ?? null,
  source_type: row.source_type === "youtube" ? "youtube" : "upload",
  youtube_id: row.youtube_id ?? null,
  embed_url: row.embed_url ?? null,
  video_path: row.video_path ?? null,
  thumbnail_path: row.thumbnail_path ?? null,
  duration_seconds: typeof row.duration_seconds === "number" ? row.duration_seconds : null,
  business_id: row.business_id ?? null,
  deal_id: row.deal_id ?? null,
  event_id: row.event_id ?? null,
  is_sponsored: !!row.is_sponsored,
  sponsor_label: row.sponsor_label ?? null,
  is_featured: !!row.is_featured,
  placement: row.placement === "promoted" ? "promoted" : "organic",
  promotion_kind: row.promotion_kind ?? null,
  published_at: row.published_at,
});

export interface FeedOptions {
  category?: ReelCategoryValue | null;
  city?: string | null;
  state?: string | null;
  limit?: number;
  cursor?: FeedCursor | null;
}

export const reelsApi = {
  /**
   * Canonical public feed. Ordered `published_at DESC, id DESC` — a truthful,
   * deterministic ordering (no invented trending/popularity signal), with an
   * (timestamp, id) cursor so pages never duplicate or skip rows.
   */
  async feed({ category, city, state, limit = 12, cursor }: FeedOptions = {}): Promise<FeedPage> {
    const { data, error } = await supabase.rpc("reels_public_feed", {
      _category: category ?? null,
      _city: city ?? null,
      _state: state ?? null,
      _limit: limit,
      _cursor: cursor?.published_at ?? null,
      _cursor_id: cursor?.id ?? null,
    } as never);
    if (error) throw error;
    const reels = ((data as unknown as PublicReel[]) || []).map(normalize);
    const last = reels[reels.length - 1];
    return {
      reels,
      cursor: last ? { published_at: last.published_at, id: last.id } : null,
      hasMore: reels.length === limit,
    };
  },

  /** Server-side reel search (approved only). Never filters client-side. */
  async search(q: string, limit = 24): Promise<PublicReel[]> {
    const { data, error } = await supabase.rpc("reels_public_search", { _q: q, _limit: limit } as never);
    if (error) throw error;
    return ((data as unknown as PublicReel[]) || []).map(normalize);
  },

  /** Canonical detail read for `/reels/:slug`. Returns null when unavailable. */
  async detail(slug: string): Promise<PublicReel | null> {
    const { data, error } = await supabase.rpc("reels_public_detail", { _slug: slug } as never);
    if (error) throw error;
    const row = ((data as unknown as PublicReel[]) || [])[0];
    return row ? normalize(row) : null;
  },
};

/* ------------------------------------------------------------------ */
/* Secure media resolution                                             */
/* ------------------------------------------------------------------ */

/** Signed URL lifetime. Short-lived by design — refreshed on demand. */
export const SIGNED_MEDIA_TTL_SECONDS = 10 * 60;
const signedMedia = createSignedMediaCache(async (path, ttl) => {
  const { data, error } = await supabase.storage.from("reels").createSignedUrl(path, ttl);
  return error ? null : data?.signedUrl ?? null;
});
export async function resolveReelMedia(path: string | null | undefined, opts: { force?: boolean; ttlSeconds?: number } = {}) {
  return path ? signedMedia.resolve(path, opts.ttlSeconds ?? SIGNED_MEDIA_TTL_SECONDS, opts.force) : null;
}
export function invalidateReelMedia(path: string | null | undefined) {
  if (path) signedMedia.invalidate(path);
}

/** YouTube-sourced reels play through the provider embed, not signed storage. */
export const reelEmbedSrc = (reel: PublicReel, { active, muted }: { active: boolean; muted: boolean }) =>
  reel.youtube_id
    ? `https://www.youtube.com/embed/${reel.youtube_id}?autoplay=${active ? 1 : 0}&mute=${muted ? 1 : 0}&controls=1&modestbranding=1&rel=0&playsinline=1&loop=1&playlist=${reel.youtube_id}`
    : reel.embed_url ?? null;

export const reelHref = (reel: Pick<PublicReel, "slug" | "id">) => `/reels/${reel.slug ?? reel.id}`;

/** Only render duration when it came from verified media metadata. */
export const formatReelDuration = (seconds: number | null | undefined) => {
  if (!seconds || seconds <= 0) return null;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};
