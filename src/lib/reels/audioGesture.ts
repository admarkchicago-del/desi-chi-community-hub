/**
 * Desktop autoplay fallback support.
 *
 * Chrome/Safari/Firefox block *audible* autoplay until the document has
 * received a real user gesture (and, on Chrome, until the origin has enough
 * media-engagement score). We therefore never assume unmuted playback can
 * start: playback begins muted, and audio is enabled the moment a genuine
 * gesture is observed.
 *
 * This module is a tiny document-level gesture broker so every reel card
 * shares one set of listeners instead of registering its own.
 */

let gestured = false;
const listeners = new Set<() => void>();

const GESTURE_EVENTS = ["pointerdown", "touchstart", "keydown", "click"] as const;

const flush = () => {
  if (gestured) return;
  gestured = true;
  detach();
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      /* a failing listener must never break playback for the others */
    }
  });
  listeners.clear();
};

const detach = () => {
  if (typeof document === "undefined") return;
  GESTURE_EVENTS.forEach((e) => document.removeEventListener(e, flush, true));
};

const attach = () => {
  if (typeof document === "undefined" || gestured) return;
  GESTURE_EVENTS.forEach((e) => document.addEventListener(e, flush, true));
};

attach();

/** True once the document has received a real user gesture this page-load. */
export const hasUserGesture = () => gestured;

/**
 * Run `fn` on the first user gesture (immediately if one already happened).
 * Returns an unsubscribe function.
 */
export function onUserGesture(fn: () => void): () => void {
  if (gestured) {
    fn();
    return () => {};
  }
  listeners.add(fn);
  attach();
  return () => listeners.delete(fn);
}

/** Record a gesture we already know about (e.g. our own click handlers). */
export const markUserGesture = () => flush();

/**
 * Try to play with audio, falling back to muted playback when the browser
 * rejects it. Resolves with the state the element actually ended up in.
 */
export async function playWithAudioFallback(
  video: HTMLVideoElement,
  wantsAudio: boolean,
  mayPlay: () => boolean = () => true,
  mustPause: () => boolean = () => !mayPlay(),
  prefersMuted: () => boolean = () => !wantsAudio,
): Promise<{ playing: boolean; muted: boolean }> {
  const invalid = () => {
    if (mustPause()) video.pause();
    return { playing: false, muted: video.muted };
  };
  const played = () => {
    // A preference changed during play(): never restore an obsolete audible intent.
    if (prefersMuted()) video.muted = true;
    return { playing: true, muted: video.muted };
  };
  if (!mayPlay()) return { playing: false, muted: video.muted };
  if (wantsAudio && !prefersMuted()) {
    video.muted = false;
    video.volume = 1;
    try {
      await video.play();
      if (!mayPlay()) return invalid();
      return played();
    } catch (error) {
      /* audible autoplay blocked — degrade to muted rather than stalling.
       * If the element is in fact already playing (a spurious AbortError from
       * an interrupted load, common on desktop Chrome), keep the audio on. */
      if (error instanceof DOMException && error.name === "AbortError" && mayPlay() && !video.paused && !video.ended) return played();
    }
  }

  if (!mayPlay()) return invalid();
  video.muted = true;
  try {
    await video.play();
    if (!mayPlay()) return invalid();
    return played();
  } catch {
    return { playing: false, muted: true };
  }
}
