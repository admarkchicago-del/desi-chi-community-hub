/**
 * DesiHerald Reels analytics taxonomy (R5).
 *
 * These names are the *contract*. The same definition is used on every surface
 * (feed, detail permalink, homepage, global search) — the surface is carried as
 * a dimension, never as a different metric.
 *
 * Definitions (documented in `.lovable/desiherald-reels-r5-closeout.md`):
 *  - `reel_impression`     the reel became the active reel with ≥60% of its
 *                          frame visible for ≥ IMPRESSION_DWELL_MS.
 *  - `reel_play_start`     the <video> element actually entered `playing`.
 *  - `reel_qualified_view` ≥ QUALIFIED_VIEW_SECONDS of real playback while
 *                          active/visible (or ≥50% of the reel when the reel is
 *                          shorter than the threshold).
 *  - `reel_watch_25/50/75` playhead crossed that fraction of the reel once in
 *                          the current viewing cycle.
 *  - `reel_complete`       playhead reached the effective end of the reel.
 *  - `reel_replay`         a new playback cycle started after a completion.
 *  - `reel_watch_time`     accumulated real playing seconds, flushed in bounded
 *                          batches — never one event per `timeupdate`.
 *  - `reel_share`          the viewer deliberately clicked a DesiHerald share
 *                          action ("share click", not a guaranteed share).
 *  - `reel_cta_click`      the viewer clicked a real associated CTA.
 */

export const REEL_EVENTS = {
  impression: "reel_impression",
  playStart: "reel_play_start",
  qualifiedView: "reel_qualified_view",
  watch25: "reel_watch_25",
  watch50: "reel_watch_50",
  watch75: "reel_watch_75",
  complete: "reel_complete",
  replay: "reel_replay",
  watchTime: "reel_watch_time",
  share: "reel_share",
  ctaClick: "reel_cta_click",
  /** Deliberate engagement actions (R6). One event per real user action. */
  save: "reel_save",
  unsave: "reel_unsave",
  like: "reel_like",
  unlike: "reel_unlike",
} as const;


export type ReelEventType = (typeof REEL_EVENTS)[keyof typeof REEL_EVENTS];

/** Controlled first-party source values. Never a raw referrer string. */
export const REEL_SURFACES = [
  "reels_feed",
  "reel_detail",
  "homepage",
  "global_search",
  "creator_workspace_preview",
  "admin_review",
  "external_direct",
] as const;

export type ReelSurface = (typeof REEL_SURFACES)[number];

/** Surfaces that are operational, not audience consumption. */
export const PREVIEW_SURFACES: ReadonlySet<string> = new Set([
  "creator_workspace_preview",
  "admin_review",
]);

/* ------------------------------------------------------- thresholds --- */

/** Minimum real playback before a watch counts as a qualified view. */
export const QUALIFIED_VIEW_SECONDS = 3;
/** Reels shorter than the threshold qualify at this proportion instead. */
export const SHORT_REEL_QUALIFIED_RATIO = 0.5;
/** Visible fraction of the reel frame required for an impression. */
export const IMPRESSION_VISIBILITY = 0.6;
/** Dwell before an impression is recorded — kills scroll-past flicker. */
export const IMPRESSION_DWELL_MS = 1000;
/** A reel must be out of view this long before it can be impressed again. */
export const IMPRESSION_COOLDOWN_MS = 30 * 60 * 1000;
/** Watch-time flush cadence while a reel is playing. */
export const WATCH_FLUSH_INTERVAL_MS = 15_000;
/** Never flush noise. */
export const MIN_FLUSHABLE_SECONDS = 1;
/** Fraction of the reel treated as "reached the end". */
export const COMPLETION_RATIO = 0.95;

export interface ReelEventInput {
  type: ReelEventType;
  reel_id: string;
  surface: ReelSurface;
  /** One continuous playback pass. Milestones dedupe within it. */
  view_id?: string | null;
  cycle?: number;
  watch_seconds?: number;
  duration_seconds?: number | null;
  /** Delivery slot claim (R8). Verified server-side against the ledger. */
  placement?: "organic" | "promoted";
  /** Idempotency key — retries of the same logical event collapse server-side. */
  event_key?: string;
  metadata?: Record<string, unknown>;
}
