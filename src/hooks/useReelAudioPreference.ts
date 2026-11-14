import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

/**
 * Per-user Reels audio preference.
 *
 * - Applies instantly from a local cache so playback never waits on the network.
 * - Signed-in viewers sync the choice to `user_media_preferences`, so the
 *   setting follows them across sessions and devices.
 * - Signed-out viewers keep a device-local preference only.
 */

const LOCAL_KEY = "desiherald.reels.audioOn";

const readLocal = (): boolean => {
  try {
    return localStorage.getItem(LOCAL_KEY) === "true";
  } catch {
    return false;
  }
};

const writeLocal = (on: boolean) => {
  try {
    localStorage.setItem(LOCAL_KEY, on ? "true" : "false");
  } catch {
    /* private mode — the in-memory preference still applies for this session */
  }
};

export function useReelAudioPreference() {
  const { user } = useAuth();
  const [audioOn, setAudioOn] = useState<boolean>(() => readLocal());
  // Avoids clobbering a fresh in-session choice with a slower server read.
  const touched = useRef(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    supabase
      .from("user_media_preferences")
      .select("reels_audio_on")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || touched.current || !data) return;
        setAudioOn(!!data.reels_audio_on);
        writeLocal(!!data.reels_audio_on);
      });
    return () => { cancelled = true; };
  }, [user]);

  const setAudio = useCallback(
    (next: boolean) => {
      touched.current = true;
      setAudioOn(next);
      writeLocal(next);
      if (!user) return;
      void supabase
        .from("user_media_preferences")
        .upsert(
          { user_id: user.id, reels_audio_on: next, updated_at: new Date().toISOString() },
          { onConflict: "user_id" },
        );
    },
    [user],
  );

  const toggleAudio = useCallback(() => setAudio(!audioOn), [audioOn, setAudio]);

  return { muted: !audioOn, audioOn, setAudio, toggleAudio };
}
