/**
 * DesiHerald Reels — watch telemetry engine (R5).
 *
 * One hook drives every playback surface so feed, permalink, homepage and
 * search-sourced playback all produce the *same* metric definitions with only
 * the `surface` dimension differing.
 *
 * Design rules honoured here:
 *  - A rendered component is never a view. An impression needs the reel to be
 *    the active reel, ≥60% visible, for ≥1s.
 *  - Playback start is the real `playing` event, not autoplay intent.
 *  - A qualified view is ≥3s of accumulated *playing* time (or ≥50% of a reel
 *    shorter than 3s) and fires once per viewing cycle.
 *  - Milestones dedupe per viewing cycle; a loop opens a new cycle and emits
 *    `reel_replay` instead of a second `reel_play_start`.
 *  - Watch time accumulates locally and is flushed on a bounded interval /
 *    on pause / on cycle end / on unmount — never one request per `timeupdate`.
 *  - Creator and staff preview surfaces are excluded from public performance
 *    (the server enforces this too).
 */

import { useCallback, useEffect, useRef } from "react";
import {
  COMPLETION_RATIO,
  IMPRESSION_COOLDOWN_MS,
  IMPRESSION_DWELL_MS,
  MIN_FLUSHABLE_SECONDS,
  QUALIFIED_VIEW_SECONDS,
  REEL_EVENTS,
  SHORT_REEL_QUALIFIED_RATIO,
  WATCH_FLUSH_INTERVAL_MS,
  type ReelSurface,
} from "@/lib/analytics/reelsEvents";
import { useForeground } from "./playback";
import { trackReel, trackReelOnce, flushReelsNow } from "@/lib/analytics/reelsTrack";

const newId = () =>
  (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

/** Last time each reel left the viewport, used for impression cooldown. */
const lastExposureEnd = new Map<string, number>();
/** Monotonic exposure counter per reel so a genuine re-encounter is countable. */
const exposureSeq = new Map<string, number>();

interface Options {
  reelId: string;
  surface: ReelSurface;
  /** Duration from verified media metadata, when known. */
  durationSeconds?: number | null;
  /** True while this reel is the active reel and sufficiently visible. */
  active: boolean;
  /** Skip all tracking entirely (e.g. reel not yet loaded). */
  disabled?: boolean;
  /**
   * Delivery slot this playback came from (R8). The client only *claims* it —
   * `reels_track_events` re-checks the promotions ledger and downgrades any
   * unverified 'promoted' claim to 'organic'.
   */
  placement?: "organic" | "promoted";
}

export interface ReelTelemetry {
  /** Attach to the <video> `onPlaying`. */
  onPlaying: () => void;
  /** Attach to the <video> `onPause`. */
  onPause: () => void;
  /** Attach to the <video> `onTimeUpdate`. Does no network work. */
  onTimeUpdate: (currentTime: number, duration: number) => void;
  /** Attach to the <video> `onEnded` (fires even with `loop` on some browsers). */
  onEnded: () => void;
}

export function useReelTelemetry({
  reelId,
  surface,
  durationSeconds,
  active,
  disabled,
  placement,
}: Options): ReelTelemetry {
  const foreground = useForeground();
  const visible = active && foreground;
  const plc: "organic" | "promoted" = placement === "promoted" ? "promoted" : "organic";
  const state = useRef({
    viewId: null as string | null,
    cycle: 0,
    playing: false,
    lastTick: 0,
    /** Accumulated seconds in the current cycle. */
    cycleSeconds: 0,
    /** Seconds not yet sent to the server. */
    pendingSeconds: 0,
    qualified: false,
    milestones: new Set<number>(),
    completed: false,
    lastTime: 0,
    exposure: 0,
    impressionTimer: null as ReturnType<typeof setTimeout> | null,
    flushTimer: null as ReturnType<typeof setInterval> | null,
  });

  const off = !!disabled || !reelId;

  /* ------------------------------------------------------ watch time --- */
  const flushWatch = useCallback(
    (final = false) => {
      const s = state.current;
      if (s.pendingSeconds < MIN_FLUSHABLE_SECONDS && !(final && s.pendingSeconds > 0)) return;
      const seconds = s.pendingSeconds;
      s.pendingSeconds = 0;
      if (!s.viewId) return;
      trackReel({
        type: REEL_EVENTS.watchTime,
        reel_id: reelId,
        surface,
        placement: plc,
        view_id: s.viewId,
        cycle: Math.max(1, s.cycle),
        watch_seconds: seconds,
        duration_seconds: durationSeconds ?? null,
      });
      if (final) flushReelsNow();
    },
    [reelId, surface, durationSeconds, plc],
  );

  /* ------------------------------------------------------ impression --- */
  useEffect(() => {
    if (off) return;
    const s = state.current;
    if (visible) {
      s.impressionTimer = setTimeout(() => {
        if (document.visibilityState === "hidden") return;
        const last = lastExposureEnd.get(reelId) ?? 0;
        const seq = exposureSeq.get(reelId) ?? 0;
        // A continuous exposure produces exactly one impression. A genuine
        // re-encounter after the cooldown opens a new exposure window.
        const nextSeq = last && Date.now() - last > IMPRESSION_COOLDOWN_MS ? seq + 1 : seq;
        exposureSeq.set(reelId, nextSeq);
        if (exposureSeq.size > 512) { const oldest = exposureSeq.keys().next().value; if (oldest) exposureSeq.delete(oldest); }
        s.exposure = nextSeq;
        trackReelOnce(`imp|${reelId}|${surface}|${nextSeq}`, {
          type: REEL_EVENTS.impression,
          reel_id: reelId,
          surface,
          placement: plc,
          duration_seconds: durationSeconds ?? null,
        });
      }, IMPRESSION_DWELL_MS);
      return () => {
        if (s.impressionTimer) clearTimeout(s.impressionTimer);
        s.impressionTimer = null;
      };
    }
    lastExposureEnd.set(reelId, Date.now());
    if (lastExposureEnd.size > 512) { const oldest = lastExposureEnd.keys().next().value; if (oldest) lastExposureEnd.delete(oldest); }
    return undefined;
  }, [visible, off, reelId, surface, durationSeconds, plc]);

  /* ------------------------------------- pause accounting on deactivate */
  useEffect(() => {
    if (off || visible) return;
    const s = state.current;
    s.playing = false;
    flushWatch(true);
    // Leaving the reel closes the viewing cycle; a return starts a fresh one.
    s.viewId = null;
    s.cycle = 0;
    s.cycleSeconds = 0;
    s.qualified = false;
    s.completed = false;
    s.milestones.clear();
    s.lastTime = 0;
  }, [visible, off, flushWatch]);

  /* ------------------------------------------------ periodic flushing --- */
  useEffect(() => {
    if (off) return;
    const s = state.current;
    s.flushTimer = setInterval(() => flushWatch(false), WATCH_FLUSH_INTERVAL_MS);
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        s.playing = false;
        flushWatch(true);
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      if (s.flushTimer) clearInterval(s.flushTimer);
      document.removeEventListener("visibilitychange", onHide);
      s.playing = false;
      flushWatch(true);
    };
  }, [off, flushWatch]);

  /* ------------------------------------------------------- callbacks --- */
  const startCycle = useCallback(() => {
    const s = state.current;
    s.viewId = newId();
    s.cycle = 1;
    s.cycleSeconds = 0;
    s.qualified = false;
    s.completed = false;
    s.milestones.clear();
    trackReelOnce(`play|${s.viewId}`, {
      type: REEL_EVENTS.playStart,
      reel_id: reelId,
      surface,
      placement: plc,
      view_id: s.viewId,
      cycle: 1,
      duration_seconds: durationSeconds ?? null,
    });
  }, [reelId, surface, durationSeconds, plc]);

  const onPlaying = useCallback(() => {
    if (off || !visible || document.visibilityState === "hidden") return;
    const s = state.current;
    s.playing = true;
    s.lastTick = performance.now();
    if (!s.viewId) startCycle();
  }, [off, visible, startCycle]);

  const onPause = useCallback(() => {
    if (off) return;
    const s = state.current;
    if (s.playing) {
      s.playing = false;
      flushWatch(false);
    }
  }, [off, flushWatch]);

  const qualifiedThreshold = useCallback(
    (duration: number) =>
      duration > 0 && duration < QUALIFIED_VIEW_SECONDS
        ? duration * SHORT_REEL_QUALIFIED_RATIO
        : QUALIFIED_VIEW_SECONDS,
    [],
  );

  const onTimeUpdate = useCallback(
    (currentTime: number, duration: number) => {
      if (off || !visible || document.visibilityState === "hidden") return;
      const s = state.current;
      if (!s.playing || !s.viewId) return;

      // Accumulate real elapsed wall time while playing, clamped so a tab
      // freeze or a seek cannot inflate watch time.
      const now = performance.now();
      const delta = Math.min(2, Math.max(0, (now - s.lastTick) / 1000));
      s.lastTick = now;
      s.cycleSeconds += delta;
      s.pendingSeconds += delta;

      // Loop detection: the playhead jumped backwards to the start.
      if (currentTime + 0.5 < s.lastTime && s.completed) {
        s.cycle += 1;
        s.milestones.clear();
        s.completed = false;
        trackReel({
          type: REEL_EVENTS.replay,
          reel_id: reelId,
          surface,
          placement: plc,
          view_id: s.viewId,
          cycle: s.cycle,
          duration_seconds: durationSeconds ?? null,
        });
      }
      s.lastTime = currentTime;

      if (!s.qualified && s.cycleSeconds >= qualifiedThreshold(duration)) {
        s.qualified = true;
        trackReelOnce(`qv|${s.viewId}`, {
          type: REEL_EVENTS.qualifiedView,
          reel_id: reelId,
          surface,
          placement: plc,
          view_id: s.viewId,
          cycle: s.cycle,
          duration_seconds: durationSeconds ?? null,
        });
      }

      if (!(duration > 0)) return;
      const pct = currentTime / duration;
      const milestone = (mark: 25 | 50 | 75, type: (typeof REEL_EVENTS)[keyof typeof REEL_EVENTS]) => {
        if (pct >= mark / 100 && !s.milestones.has(mark)) {
          s.milestones.add(mark);
          trackReelOnce(`m${mark}|${s.viewId}|${s.cycle}`, {
            type,
            reel_id: reelId,
            surface,
            placement: plc,
            view_id: s.viewId,
            cycle: s.cycle,
            duration_seconds: durationSeconds ?? null,
          });
        }
      };
      milestone(25, REEL_EVENTS.watch25);
      milestone(50, REEL_EVENTS.watch50);
      milestone(75, REEL_EVENTS.watch75);

      if (pct >= COMPLETION_RATIO && !s.completed) {
        s.completed = true;
        trackReelOnce(`done|${s.viewId}|${s.cycle}`, {
          type: REEL_EVENTS.complete,
          reel_id: reelId,
          surface,
          placement: plc,
          view_id: s.viewId,
          cycle: s.cycle,
          duration_seconds: durationSeconds ?? null,
        });
      }
    },
    [off, visible, reelId, surface, durationSeconds, qualifiedThreshold, plc],
  );

  const onEnded = useCallback(() => {
    if (off) return;
    const s = state.current;
    if (s.viewId && !s.completed) {
      s.completed = true;
      trackReelOnce(`done|${s.viewId}|${s.cycle}`, {
        type: REEL_EVENTS.complete,
        reel_id: reelId,
        surface,
        placement: plc,
        view_id: s.viewId,
        cycle: s.cycle,
        duration_seconds: durationSeconds ?? null,
      });
    }
    flushWatch(false);
  }, [off, reelId, surface, durationSeconds, flushWatch, plc]);

  return { onPlaying, onPause, onTimeUpdate, onEnded };
}
