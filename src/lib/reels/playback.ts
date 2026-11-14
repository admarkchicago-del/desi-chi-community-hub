import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { playWithAudioFallback } from "./audioGesture";

export function useForeground() {
  const [visible, setVisible] = useState(document.visibilityState !== "hidden");
  useEffect(() => {
    const update = () => setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

/** User intent is independent of mute; media events alone determine displayed playback. */
export function useReelPlayback(active: boolean, muted: boolean, source: string | null) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const userPaused = useRef(false);
  const generation = useRef(0);
  const mounted = useRef(true);
  const foreground = useForeground();
  const allowed = active && foreground;
  const latest = useRef({ allowed, muted, source });
  latest.current = { allowed, muted, source };
  const [paused, setPaused] = useState(true);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [playRejected, setPlayRejected] = useState(false);

  useEffect(() => {
    mounted.current = true;
    // The source effect pauses its captured element; pending completions check this flag.
    return () => { mounted.current = false; };
  }, []);

  // Pause synchronously on hide, before React's visibility render/effect.
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === "hidden") { ++generation.current; videoRef.current?.pause(); }
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);

  const start = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !latest.current.allowed || userPaused.current) return;
    const token = ++generation.current;
    const wantsAudio = !latest.current.muted;
    const mustPause = () => !mounted.current || videoRef.current !== video ||
      !latest.current.allowed || !latest.current.source || document.visibilityState === "hidden" || userPaused.current;
    const result = await playWithAudioFallback(video, wantsAudio,
      () => token === generation.current && !mustPause(), mustPause,
      () => latest.current.muted);
    if (token !== generation.current || mustPause()) {
      // A newer valid start owns this element; stale completion cannot stop it.
      if (mustPause()) video.pause();
      return;
    }
    setAudioBlocked(result.playing && wantsAudio && !latest.current.muted && result.muted);
    setPlayRejected(!result.playing);
  }, []);

  // A manual pause belongs to that reel, not all subsequent sources.
  useLayoutEffect(() => { userPaused.current = false; setPaused(true); }, [source]);

  useLayoutEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.defaultMuted = muted;
    video.muted = muted;
    video.volume = 1;
    setAudioBlocked(false);
    // Never call play here: audio preference is not playback intent.
  }, [muted, source]);

  useLayoutEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (allowed && source && !userPaused.current) void start();
    else { ++generation.current; video.pause(); }
    return () => { ++generation.current; video.pause(); };
  }, [allowed, source, start]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) { userPaused.current = false; void start(); }
    else { userPaused.current = true; ++generation.current; video.pause(); }
  };
  const onPlaying = () => {
    if (!latest.current.allowed || !latest.current.source || document.visibilityState === "hidden" || userPaused.current) { videoRef.current?.pause(); return false; }
    setPaused(false); setPlayRejected(false);
    return true;
  };
  const setMutedFromGesture = (nextMuted: boolean) => {
    latest.current.muted = nextMuted;
    const video = videoRef.current;
    if (!video) return;
    video.defaultMuted = nextMuted;
    video.muted = nextMuted;
    video.volume = 1;
    setAudioBlocked(false);
    // play() is invoked in the trusted click stack, on THIS element. Never
    // infer authorization from document gestures or persisted preference.
    if (!nextMuted && latest.current.source && latest.current.allowed && !userPaused.current) void start();
  };
  return { videoRef, paused, audioBlocked, playRejected, foreground, togglePlay, onPlaying, setMutedFromGesture,
    onPause: () => setPaused(true),
    enableAudio: () => setMutedFromGesture(false),
  };
}