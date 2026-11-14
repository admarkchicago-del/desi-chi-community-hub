/**
 * News analytics React helpers (Phase N6).
 *
 * Keeps measurement out of the reading UI: components attach a ref and the
 * hook owns the observer, the timers and the once-per-session semantics.
 */

import { useCallback, useEffect, useRef } from "react";
import {
  trackNewsImpression,
  trackNewsReadComplete,
  trackNewsReadEngaged,
} from "@/lib/analytics/newsTrack";

/** A card counts as seen after 50% of it is visible for 1 second. */
const IMPRESSION_RATIO = 0.5;
const IMPRESSION_DWELL_MS = 1_000;

/** An engaged read is 25 seconds on the story *and* half the body scrolled. */
const ENGAGED_SECONDS = 25;
const ENGAGED_DEPTH = 0.5;
const COMPLETE_DEPTH = 0.9;

/**
 * Fires a deduped `news_impression` when the returned ref becomes genuinely
 * visible. Returns a callback ref so it works on any element.
 */
export function useNewsImpression(
  articleId: string | null | undefined,
  surface: string,
  extra?: { position?: number; category?: string | null },
) {
  const node = useRef<HTMLElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = useRef(false);
  const position = extra?.position;
  const category = extra?.category ?? null;

  const setRef = useCallback((el: HTMLElement | null) => {
    node.current = el;
  }, []);

  useEffect(() => {
    const el = node.current;
    if (!el || !articleId || done.current) return;
    if (typeof IntersectionObserver === "undefined") {
      trackNewsImpression(articleId, surface, { position, category });
      done.current = true;
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          if (timer.current) return;
          timer.current = setTimeout(() => {
            if (done.current) return;
            done.current = true;
            trackNewsImpression(articleId, surface, { position, category });
            obs.disconnect();
          }, IMPRESSION_DWELL_MS);
        } else if (timer.current) {
          clearTimeout(timer.current);
          timer.current = null;
        }
      },
      { threshold: IMPRESSION_RATIO },
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [articleId, surface, position, category]);

  return setRef;
}

/**
 * Measures real reading on an article page: engaged read (dwell + depth) and
 * completion (reaching the end of the body). Both are once per session and
 * both are emitted only for published stories the server can confirm.
 */
export function useNewsReadTracking(articleId: string | null | undefined) {
  const bodyRef = useRef<HTMLElement | null>(null);
  const startedAt = useRef<number>(Date.now());
  const maxDepth = useRef(0);
  const activeMs = useRef(0);
  const lastTick = useRef<number>(Date.now());

  const setBodyRef = useCallback((el: HTMLElement | null) => {
    bodyRef.current = el;
  }, []);

  useEffect(() => {
    if (!articleId) return;
    startedAt.current = Date.now();
    lastTick.current = Date.now();
    activeMs.current = 0;
    maxDepth.current = 0;

    const depth = () => {
      const el = bodyRef.current;
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      const viewport = window.innerHeight || 1;
      const total = rect.height || 1;
      const readPx = Math.min(total, Math.max(0, viewport - rect.top));
      return Math.max(0, Math.min(1, readPx / total));
    };

    const evaluate = () => {
      const d = depth();
      if (d > maxDepth.current) maxDepth.current = d;
      const now = Date.now();
      if (document.visibilityState === "visible") {
        activeMs.current += now - lastTick.current;
      }
      lastTick.current = now;
      const seconds = activeMs.current / 1000;
      if (seconds >= ENGAGED_SECONDS && maxDepth.current >= ENGAGED_DEPTH) {
        trackNewsReadEngaged(articleId, seconds, maxDepth.current);
      }
      if (maxDepth.current >= COMPLETE_DEPTH && seconds >= 10) {
        trackNewsReadComplete(articleId, seconds);
      }
    };

    const onScroll = () => {
      const d = depth();
      if (d > maxDepth.current) maxDepth.current = d;
    };

    const interval = setInterval(evaluate, 5_000);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", evaluate);
    return () => {
      evaluate();
      clearInterval(interval);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", evaluate);
    };
  }, [articleId]);

  return setBodyRef;
}
