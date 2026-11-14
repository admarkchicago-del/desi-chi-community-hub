/**
 * DesiHeraldTV — canonical client contract.
 *
 * Every read goes through the server-side public read model
 * (`videos_public_v` / `video_public_detail`), which only ever exposes
 * approved + published + non-archived videos. Every write goes through a
 * lifecycle RPC — the client never writes `status`, `published_at`,
 * `is_featured`, `is_sponsored` or counters directly.
 */
import { supabase } from "@/integrations/supabase/client";
import type { VideoCategory } from "@/lib/videoCategories";

export type VideoStatus = "draft" | "pending" | "published" | "rejected" | "archived";
export type VideoSourceType = "external_embed" | "desiherald_original" | "partner_contributor";
export type VideoProvider = "youtube" | "vimeo";

/** Public-safe video record — mirrors `public.videos_public_v`. */
export interface PublicVideo {
  id: string;
  slug: string | null;
  title: string;
  description: string | null;
  category: VideoCategory;
  tags: string[];
  provider: VideoProvider;
  source_type: VideoSourceType;
  external_video_id: string | null;
  canonical_url: string | null;
  embed_url: string | null;
  thumbnail: string | null;
  duration_seconds: number | null;
  channel_name: string | null;
  publisher_name: string | null;
  location: string | null;
  city: string | null;
  state: string | null;
  business_id: string | null;
  event_id: string | null;
  deal_id: string | null;
  is_featured: boolean;
  is_sponsored: boolean;
  sponsor_label: string | null;
  /** Canonical News story this video is tied to (DTV2 News↔TV relationship). */
  news_article_id: string | null;
  published_at: string;
}

/** Provider sync state — editorial surfaces only. */
export type ProviderSyncStatus = "never" | "ok" | "failed" | "unsupported";

/** Editorial record — staff / owner surfaces only. */
export interface WorkspaceVideo extends Omit<PublicVideo, "published_at"> {
  status: VideoStatus;
  provider_title: string | null;
  provider_thumbnail: string | null;
  provider_channel_name: string | null;
  provider_duration_seconds: number | null;
  provider_published_at: string | null;
  provider_synced_at: string | null;
  provider_sync_status: ProviderSyncStatus;
  provider_sync_error: string | null;
  published_at: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  rejection_reason: string | null;
  archived_at: string | null;
  submitter_id: string | null;
  submitter_name: string | null;
  submitter_email: string | null;
  created_at: string;
  updated_at: string;
}

const PUBLIC_COLS =
  "id, slug, title, description, category, tags, provider, source_type, external_video_id, canonical_url, embed_url, thumbnail, duration_seconds, channel_name, publisher_name, location, city, state, business_id, event_id, deal_id, is_featured, is_sponsored, sponsor_label, news_article_id, published_at";

const WORKSPACE_COLS = `${PUBLIC_COLS}, status, provider_title, provider_thumbnail, provider_channel_name, provider_duration_seconds, provider_published_at, provider_synced_at, provider_sync_status, provider_sync_error, submitted_at, reviewed_at, reviewed_by, rejection_reason, archived_at, submitter_id, submitter_name, submitter_email, created_at, updated_at`;

const normalizePublic = (row: any): PublicVideo => ({
  ...row,
  tags: row.tags ?? [],
  // Duration is only ever provider-verified. Unknown stays null so the UI can
  // omit it rather than rendering a fabricated 0:00.
  duration_seconds:
    row.duration_seconds != null && Number(row.duration_seconds) > 0 ? Number(row.duration_seconds) : null,
});

export interface VideoDraftPayload {
  title?: string;
  description?: string;
  category?: VideoCategory;
  tags?: string[];
  video_url?: string;
  channel_name?: string;
  location?: string;
  city?: string;
  state?: string;
  business_id?: string | null;
  source_type?: VideoSourceType;
  submitter_name?: string;
  submitter_email?: string;
  submitter_phone?: string;
}

export const videosApi = {
  /** Published DesiHeraldTV catalogue. Returns [] when nothing is published. */
  async published(limit = 200): Promise<PublicVideo[]> {
    const { data, error } = await supabase
      .from("videos_public_v")
      .select(PUBLIC_COLS)
      .order("is_featured", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []).map(normalizePublic);
  },

  /**
   * A page of published videos, newest first. Featured placement is an
   * editorial flag surfaced separately by the hub hero, not a ranking signal
   * inside the chronological feed.
   */
  async page(opts: { category?: VideoCategory | "all"; offset?: number; limit?: number } = {}): Promise<PublicVideo[]> {
    const limit = opts.limit ?? 12;
    const offset = opts.offset ?? 0;
    let q = supabase
      .from("videos_public_v")
      .select(PUBLIC_COLS)
      .order("published_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (opts.category && opts.category !== "all") q = q.eq("category", opts.category);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map(normalizePublic);
  },

  /**
   * Deterministic related videos: same category first, then shared tags, then
   * recency. Server-side, so drafts / pending / rejected / archived records can
   * never leak in.
   */
  async related(videoId: string, limit = 6): Promise<PublicVideo[]> {
    const { data, error } = await supabase.rpc("videos_public_related", { _video_id: videoId, _limit: limit });
    if (error) throw error;
    return ((data ?? []) as any[]).map(normalizePublic);
  },

  /**
   * Staff-only provider metadata enrichment. Never creates records and never
   * overwrites editorial fields — see supabase/functions/video-provider-sync.
   */
  async syncProvider(videoIds: string[]): Promise<{ synced: number; failed: number }> {
    const { data, error } = await supabase.functions.invoke("video-provider-sync", {
      body: { video_ids: videoIds },
    });
    if (error) throw error;
    return { synced: (data as any)?.synced ?? 0, failed: (data as any)?.failed ?? 0 };
  },

  /** Canonical watch-page resolution by slug (or legacy uuid). */
  async detail(ref: string): Promise<PublicVideo | null> {
    const { data, error } = await supabase.rpc("video_public_detail", { _ref: ref });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    return row ? normalizePublic(row) : null;
  },

  /**
   * Videos the signed-in user submitted or owns (any lifecycle state).
   * Submitter contact details are only readable through this owner/staff RPC —
   * the table API no longer exposes them.
   */
  async mine(): Promise<WorkspaceVideo[]> {
    const { data, error } = await supabase.rpc("videos_workspace", {
      _scope: "mine",
      _status: null,
      _limit: 300,
    } as never);
    if (error) throw error;
    return (data ?? []) as unknown as WorkspaceVideo[];
  },

  /** Staff review queue. The RPC re-checks staff membership server-side. */
  async queue(status?: VideoStatus | "all"): Promise<WorkspaceVideo[]> {
    const { data, error } = await supabase.rpc("videos_workspace", {
      _scope: "queue",
      _status: status && status !== "all" ? status : null,
      _limit: 300,
    } as never);
    if (error) throw error;
    return (data ?? []) as unknown as WorkspaceVideo[];
  },


  async saveDraft(videoId: string | null, payload: VideoDraftPayload): Promise<string> {
    const { data, error } = await supabase.rpc("video_save_draft", {
      _video_id: videoId,
      _payload: payload as never,
    });
    if (error) throw error;
    return data as unknown as string;
  },

  async submit(videoId: string): Promise<void> {
    const { error } = await supabase.rpc("video_submit", { _video_id: videoId });
    if (error) throw error;
  },

  async approve(videoId: string, publishAt?: string | null): Promise<void> {
    const { error } = await supabase.rpc("admin_video_approve", {
      _video_id: videoId,
      _publish_at: publishAt ?? null,
    });
    if (error) throw error;
  },

  async reject(videoId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc("admin_video_reject", { _video_id: videoId, _reason: reason });
    if (error) throw error;
  },

  async archive(videoId: string): Promise<void> {
    const { error } = await supabase.rpc("video_archive", { _video_id: videoId });
    if (error) throw error;
  },

  /**
   * Staff-only editorial correction of a video's descriptive metadata.
   * Lifecycle state, publication timestamps and placement flags are never
   * writable here — those stay behind their own audited RPCs.
   */
  async editorialUpdate(videoId: string, payload: Record<string, unknown>): Promise<void> {
    const { error } = await supabase.rpc("admin_video_editorial_update", {
      _video_id: videoId,
      _payload: payload as never,
    });
    if (error) throw error;
  },


  async setFeatured(videoId: string, featured: boolean): Promise<void> {
    const { error } = await supabase.rpc("admin_video_set_featured", {
      _video_id: videoId,
      _featured: featured,
      _start: null,
      _end: null,
    });
    if (error) throw error;
  },

  async setSponsored(videoId: string, sponsored: boolean, label?: string | null): Promise<void> {
    const { error } = await supabase.rpc("admin_video_set_sponsored", {
      _video_id: videoId,
      _sponsored: sponsored,
      _label: label ?? null,
    });
    if (error) throw error;
  },
};

/** Canonical public watch-page path for a video. */
export const videoHref = (v: { slug?: string | null; id: string }) => `/videos/${v.slug || v.id}`;

/** Human-readable message for a DesiHeraldTV RPC failure. */
export const videoErrorMessage = (err: unknown, fallback = "Something went wrong. Please try again."): string => {
  const msg = (err as { message?: string })?.message?.trim();
  if (!msg) return fallback;
  return msg.replace(/^.*violates row-level security.*$/i, "You are not authorized to do that.");
};
