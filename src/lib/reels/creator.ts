import { resolveBackend } from "@/lib/staging/environment"; // STAGING-ONLY hunk: portable code reads import.meta.env directly
/**
 * DesiHerald Reels — creator workspace contract (R3).
 *
 * Every write goes through the R1 server-authoritative lifecycle
 * (`reels_save_draft`, `reels_set_media`, `reels_submit`, `reels_revise`,
 * `reels_creator_archive`, `reels_creator_delete_draft`). The client never
 * INSERTs/UPDATEs `public.reels` directly and never supplies `user_id`.
 *
 * Reads use `reels_creator_list` / `reels_creator_counts`, which are scoped to
 * `auth.uid()` and never return internal staff moderation notes.
 */
import { supabase } from "@/integrations/supabase/client";
import type { ReelCategoryValue } from "@/lib/reels/api";

export type CreatorReelStatus = "draft" | "pending" | "approved" | "rejected" | "archived";

export interface CreatorReel {
  id: string;
  slug: string | null;
  title: string;
  caption: string | null;
  category: ReelCategoryValue;
  hashtags: string[];
  location: string | null;
  city: string | null;
  state: string | null;
  status: CreatorReelStatus;
  source_type: "upload" | "youtube";
  youtube_id: string | null;
  embed_url: string | null;
  video_path: string | null;
  thumbnail_path: string | null;
  duration_seconds: number | null;
  is_sponsored: boolean;
  is_featured: boolean;
  /** Cross-module associations (R7). Server-authorized; may be null. */
  business_id: string | null;
  deal_id: string | null;
  event_id: string | null;
  news_article_id: string | null;
  /** Creator-visible editorial feedback only — internal notes never leave the DB. */
  rejection_reason: string | null;
  submitted_at: string | null;
  published_at: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

const normalize = (row: any): CreatorReel => ({
  id: row.id,
  slug: row.slug ?? null,
  title: row.title ?? "Untitled reel",
  caption: row.caption ?? null,
  category: (row.category ?? "Community") as ReelCategoryValue,
  hashtags: row.hashtags ?? [],
  location: row.location ?? null,
  city: row.city ?? null,
  state: row.state ?? null,
  status: (row.status ?? "draft") as CreatorReelStatus,
  source_type: row.source_type === "youtube" ? "youtube" : "upload",
  youtube_id: row.youtube_id ?? null,
  embed_url: row.embed_url ?? null,
  video_path: row.video_path ?? null,
  thumbnail_path: row.thumbnail_path ?? null,
  duration_seconds: typeof row.duration_seconds === "number" ? row.duration_seconds : null,
  is_sponsored: !!row.is_sponsored,
  is_featured: !!row.is_featured,
  business_id: row.business_id ?? null,
  deal_id: row.deal_id ?? null,
  event_id: row.event_id ?? null,
  news_article_id: row.news_article_id ?? null,
  rejection_reason: row.rejection_reason ?? null,
  submitted_at: row.submitted_at ?? null,
  published_at: row.published_at ?? null,
  archived_at: row.archived_at ?? null,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

/* ------------------------------------------------------------------ */
/* Status presentation (creator language, explicit DB mapping)         */
/* ------------------------------------------------------------------ */

export const STATUS_META: Record<CreatorReelStatus, { label: string; help: string; cls: string }> = {
  draft:    { label: "Draft",            help: "Not submitted yet.",                                cls: "bg-muted text-muted-foreground border-border" },
  pending:  { label: "Pending Review",   help: "Submitted and waiting for editorial review.",       cls: "bg-amber-500/15 text-amber-700 border-amber-500/30" },
  approved: { label: "Published",        help: "Approved and publicly available.",                  cls: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30" },
  rejected: { label: "Changes Required", help: "An editor asked for changes before publishing.",    cls: "bg-orange-500/15 text-orange-700 border-orange-500/30" },
  archived: { label: "Archived",         help: "No longer distributed publicly.",                   cls: "bg-zinc-500/15 text-zinc-700 border-zinc-500/30" },
};

export const CREATOR_FILTERS: { key: "all" | CreatorReelStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "draft", label: "Drafts" },
  { key: "pending", label: "Pending Review" },
  { key: "approved", label: "Published" },
  { key: "rejected", label: "Changes Required" },
  { key: "archived", label: "Archived" },
];

/** Editing is allowed only where the R1 backend guard also allows it. */
export const canEdit = (r: Pick<CreatorReel, "status">) => r.status === "draft" || r.status === "rejected";
export const canReplaceMedia = canEdit;

/* ------------------------------------------------------------------ */
/* Media policy — mirrors the backend/storage constraints exactly      */
/* ------------------------------------------------------------------ */

/** `reels_set_media` rejects anything outside this list. */
export const ALLOWED_VIDEO_MIME = ["video/mp4", "video/quicktime", "video/webm"] as const;
export const SUPPORTED_VIDEO_LABEL = "MP4, MOV or WebM";
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const validateVideoFile = (file: File): string | null => {
  if (!(ALLOWED_VIDEO_MIME as readonly string[]).includes(file.type)) {
    return `This media file is not supported. Use ${SUPPORTED_VIDEO_LABEL}.`;
  }
  if (file.size > MAX_VIDEO_BYTES) return "That video is larger than 100MB. Please upload a smaller file.";
  return null;
};

export const validateImageFile = (file: File): string | null => {
  if (!(ALLOWED_IMAGE_MIME as readonly string[]).includes(file.type)) return "Use a JPG, PNG or WebP image.";
  if (file.size > MAX_IMAGE_BYTES) return "That image is larger than 5MB.";
  return null;
};

export interface VideoProbe { width: number; height: number; duration: number | null }

/** Read real dimensions/duration from the browser — never fabricated metadata. */
export const probeVideo = (file: File): Promise<VideoProbe | null> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      const probe = {
        width: v.videoWidth,
        height: v.videoHeight,
        duration: Number.isFinite(v.duration) && v.duration > 0 ? Math.round(v.duration) : null,
      };
      URL.revokeObjectURL(url);
      resolve(probe.width && probe.height ? probe : null);
    };
    v.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    v.src = url;
  });

/**
 * Reels is a vertical product. We warn (never transcode or crop) when the
 * source is not roughly portrait — there is no processing pipeline.
 */
export const aspectWarning = (probe: VideoProbe | null): string | null => {
  if (!probe) return null;
  const ratio = probe.width / probe.height;
  if (ratio > 1) return "This video is landscape. Reels display vertically (9:16), so it will be letterboxed.";
  if (ratio > 0.62) return "This video is nearly square. Vertical 9:16 video fills the Reels screen best.";
  return null;
};

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

export const CREATOR_PAGE_SIZE = 10;

export interface CreatorPage { reels: CreatorReel[]; total: number }

export async function listCreatorReels(
  { status, limit = CREATOR_PAGE_SIZE, offset = 0 }: { status?: CreatorReelStatus | null; limit?: number; offset?: number } = {},
): Promise<CreatorPage> {
  const { data, error } = await supabase.rpc("reels_creator_list", {
    _status: status ?? null,
    _limit: limit,
    _offset: offset,
  } as never);
  if (error) throw error;
  const rows = (data as any[]) || [];
  return { reels: rows.map(normalize), total: rows.length ? Number(rows[0].total_count ?? rows.length) : 0 };
}

export async function creatorCounts(): Promise<Record<string, number>> {
  const { data, error } = await supabase.rpc("reels_creator_counts" as never);
  if (error) throw error;
  const raw = (data as Record<string, number>) || {};
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Number(v) || 0]));
}

export async function getCreatorReel(id: string): Promise<CreatorReel | null> {
  // The list RPC is already owner-scoped; fetching a single row through it keeps
  // one authorization path (another creator's UUID simply returns nothing).
  const { data, error } = await supabase.rpc("reels_creator_list", { _status: null, _limit: 50, _offset: 0 } as never);
  if (error) throw error;
  const row = ((data as any[]) || []).find((r) => r.id === id);
  return row ? normalize(row) : null;
}

/* ------------------------------------------------------------------ */
/* Writes — all server-authoritative                                   */
/* ------------------------------------------------------------------ */

export interface DraftPayload {
  title?: string;
  caption?: string | null;
  category?: string;
  hashtags?: string[];
  location?: string | null;
  city?: string | null;
  state?: string | null;
  source_type?: "upload" | "youtube";
  youtube_id?: string | null;
  embed_url?: string | null;
  original_url?: string | null;
  /**
   * Cross-module associations (R7). Sending an id you are not authorized to
   * link is rejected by the server — the picker only ever offers allowed ids.
   */
  business_id?: string | null;
  deal_id?: string | null;
  event_id?: string | null;
  news_article_id?: string | null;
}

export async function saveDraft(reelId: string | null, payload: DraftPayload): Promise<string> {
  const { data, error } = await supabase.rpc("reels_save_draft", { _reel_id: reelId, _payload: payload } as never);
  if (error) throw error;
  return data as string;
}

export async function setReelMedia(args: {
  reelId: string;
  videoPath?: string | null;
  thumbnailPath?: string | null;
  videoMime?: string | null;
  durationSeconds?: number | null;
}): Promise<void> {
  const { error } = await supabase.rpc("reels_set_media", {
    _reel_id: args.reelId,
    _video_path: args.videoPath ?? null,
    _thumbnail_path: args.thumbnailPath ?? null,
    _video_mime: args.videoMime ?? null,
    _duration_seconds: args.durationSeconds ?? null,
  } as never);
  if (error) throw error;
}

/**
 * Submitting requires an explicit rights attestation (R9). The server records
 * the attestation timestamp and refuses the submission without it, so this
 * flag can never be defaulted to true on the client's behalf.
 */
export async function submitReel(reelId: string, rightsAttested = false): Promise<void> {
  const { error } = await supabase.rpc("reels_submit", {
    _reel_id: reelId,
    _rights_attested: rightsAttested,
  } as never);
  if (error) throw error;
}

export async function reviseReel(reelId: string): Promise<void> {
  const { error } = await supabase.rpc("reels_revise", { _reel_id: reelId } as never);
  if (error) throw error;
}

export async function archiveReel(reelId: string): Promise<void> {
  const { error } = await supabase.rpc("reels_creator_archive", { _reel_id: reelId } as never);
  if (error) throw error;
}

/** Deletes a never-submitted draft and cleans up its owned media objects. */
export async function deleteDraft(reelId: string): Promise<void> {
  const { data, error } = await supabase.rpc("reels_creator_delete_draft", { _reel_id: reelId } as never);
  if (error) throw error;
  const paths = ((data as string[]) || []).filter(Boolean);
  if (paths.length) await removeMedia(paths);
}

/** Best-effort storage cleanup. Owner-scoped by storage RLS; failures are non-fatal. */
export async function removeMedia(paths: string[]): Promise<void> {
  if (!paths.length) return;
  const { error } = await supabase.storage.from("reels").remove(paths);
  if (error) console.warn("Reel media cleanup failed", error);
}

/* ------------------------------------------------------------------ */
/* Upload with real progress                                           */
/* ------------------------------------------------------------------ */

export const mediaPath = (userId: string, reelId: string, file: File, kind: "video" | "thumb") => {
  const ext = (file.name.split(".").pop() || (kind === "video" ? "mp4" : "jpg")).toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${userId}/${reelId}/${Date.now()}-${kind}.${ext || (kind === "video" ? "mp4" : "jpg")}`;
};

/**
 * Uploads through the storage REST endpoint so we get true byte progress.
 * Storage RLS restricts writes to `<uid>/…`, so a creator can only ever write
 * into their own folder.
 */
export async function uploadReelFile(args: {
  path: string;
  file: File;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Your session expired. Sign in again to upload.");

  const base = resolveBackend().url as string;
  const url = `${base}/storage/v1/object/reels/${args.path.split("/").map(encodeURIComponent).join("/")}`;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("cache-control", "3600");
    if (args.file.type) xhr.setRequestHeader("content-type", args.file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && args.onProgress) args.onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload_failed_${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network_error"));
    xhr.onabort = () => reject(new Error("aborted"));
    args.signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(args.file);
  });
}

/* ------------------------------------------------------------------ */
/* Human-readable errors                                               */
/* ------------------------------------------------------------------ */

/** Map backend failures onto creator-readable copy — never raw SQL/SQLSTATE. */
export function creatorError(e: unknown, fallback = "Something went wrong. Please try again."): string {
  const raw = (e as any)?.message ?? "";
  const msg = String(raw);
  if (/aborted/i.test(msg)) return "Upload cancelled.";
  if (/network_error|Failed to fetch|NetworkError/i.test(msg)) return "Network problem. Your draft was saved — try the upload again.";
  if (/upload_failed_(4\d\d)/i.test(msg)) return "Video upload failed. Try again.";
  if (/upload_failed_/i.test(msg)) return "Video upload failed. Try again in a moment.";
  if (/Please sign in/i.test(msg)) return "Please sign in to manage reels.";
  if (/Not authorized/i.test(msg)) return "You can no longer edit this reel.";
  if (/Only draft or rejected/i.test(msg)) return "This reel is already under review and can’t be edited.";
  if (/Only a draft reel can be submitted/i.test(msg)) return "This reel has already been submitted.";
  if (/Only a rejected reel/i.test(msg)) return "This reel isn’t awaiting changes.";
  if (/Only a published reel can be archived/i.test(msg)) return "Only a published reel can be archived.";
  if (/never been submitted/i.test(msg)) return "Only a draft that was never submitted can be deleted.";
  if (/Unsupported video format/i.test(msg)) return `This media file is not supported. Use ${SUPPORTED_VIDEO_LABEL}.`;
  if (/not owned by/i.test(msg)) return "That media file could not be verified. Please upload it again.";
  if (/Upload a video before submitting/i.test(msg)) return "Please upload a video before submitting.";
  if (/title of at least/i.test(msg)) return "Add a title of at least 6 characters.";
  if (/Select a category/i.test(msg)) return "Choose a category before submitting.";
  if (/YouTube link/i.test(msg)) return "Add a valid YouTube link before submitting.";
  if (/Reel not found/i.test(msg)) return "That reel is no longer available.";
  // Anything unmapped: log the technical detail, show neutral copy.
  if (msg) console.error("Reels creator error:", msg);
  return fallback;
}
