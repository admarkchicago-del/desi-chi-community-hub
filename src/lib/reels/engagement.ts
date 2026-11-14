/**
 * DesiHerald Reels — engagement client (R6).
 *
 * Scope decisions (documented in `.lovable/desiherald-reels-r6-closeout.md`):
 *  - Share  → anonymous-friendly, canonical `/reels/:slug`, analytics-tracked.
 *  - Save   → server-backed (`reels_set_save`), authenticated, private.
 *  - Like   → server-backed (`reels_set_like`), authenticated, count hidden.
 *  - Follow / Comments → deferred (see closeout).
 *
 * Rules enforced here:
 *  - The server is the only source of truth. `localStorage` is never used.
 *  - Interaction state for a feed is resolved in ONE batched RPC
 *    (`reels_interaction_state`) — never one query per visible reel.
 *  - Writes are idempotent server-side; the UI reconciles with the response.
 *  - No counts are rendered publicly, so nothing here can fabricate one.
 */
import { supabase } from "@/integrations/supabase/client";

export interface ReelInteraction {
  saved: boolean;
  liked: boolean;
}

const EMPTY: ReelInteraction = { saved: false, liked: false };

/* ------------------------------------------------------------------ store */

const state = new Map<string, ReelInteraction>();
const listeners = new Set<() => void>();
let pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
let signedIn: boolean | null = null;

const emit = () => listeners.forEach((l) => l());

export const subscribeReelInteractions = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

export const getReelInteraction = (reelId: string): ReelInteraction => state.get(reelId) ?? EMPTY;

/** Cheap cached auth probe — the anonymous feed must stay request-free. */
const hasSession = async (): Promise<boolean> => {
  if (signedIn !== null) return signedIn;
  const { data } = await supabase.auth.getSession();
  signedIn = !!data.session;
  return signedIn;
};

supabase.auth.onAuthStateChange((_e, session) => {
  signedIn = !!session;
  state.clear();
  emit();
});

const flush = async () => {
  timer = null;
  const ids = Array.from(pending);
  pending = new Set();
  if (ids.length === 0) return;
  if (!(await hasSession())) return;
  try {
    const { data, error } = await supabase.rpc("reels_interaction_state", {
      _reel_ids: ids,
    } as never);
    if (error) throw error;
    for (const row of (data as unknown as {reel_id: string; saved: boolean; liked: boolean}[]) ?? []) {
      state.set(row.reel_id, { saved: !!row.saved, liked: !!row.liked });
    }
    // Anything the server did not return simply has no interaction.
    for (const id of ids) if (!state.has(id)) state.set(id, EMPTY);
    emit();
  } catch {
    /* engagement state is non-critical — playback must never break */
  }
};

/**
 * Ask for the viewer's own state for these reels. Unknown ids are coalesced
 * into a single debounced RPC, so scrolling a long feed issues one request.
 */
export const primeReelInteractions = (reelIds: string[]): void => {
  const missing = reelIds.filter((id) => id && !state.has(id) && !pending.has(id));
  if (missing.length === 0) return;
  missing.forEach((id) => pending.add(id));
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flush(), 60);
};

/* ----------------------------------------------------------------- writes */

const applyLocal = (reelId: string, patch: Partial<ReelInteraction>) => {
  state.set(reelId, { ...getReelInteraction(reelId), ...patch });
  emit();
};

window.addEventListener("account-saves-changed", (event) => {
  const target = (event as CustomEvent<{module: string; id: string; origin?: string}>).detail;
  if (target?.module !== "reels" || target.origin !== "unified") return;
  state.delete(target.id);
  primeReelInteractions([target.id]);
  emit();
});

/** Idempotent save/unsave. Returns the server's authoritative state. */
export const setReelSaved = async (reelId: string, saved: boolean): Promise<boolean> => {
  applyLocal(reelId, { saved }); // optimistic
  try {
    const { data, error } = await supabase.rpc("reels_set_save", {
      _reel_id: reelId,
      _saved: saved,
    } as never);
    if (error) throw error;
    const truth = !!(data as unknown as {saved?: boolean})?.saved;
    applyLocal(reelId, { saved: truth }); // reconcile
    window.dispatchEvent(new CustomEvent("account-saves-changed", {detail: {module: "reels", id: reelId}}));
    return truth;
  } catch (e) {
    applyLocal(reelId, { saved: !saved }); // roll back
    throw e;
  }
};

/** Idempotent like/unlike. Returns the server's authoritative state. */
export const setReelLiked = async (reelId: string, liked: boolean): Promise<boolean> => {
  applyLocal(reelId, { liked });
  try {
    const { data, error } = await supabase.rpc("reels_set_like", {
      _reel_id: reelId,
      _liked: liked,
    } as never);
    if (error) throw error;
    const truth = !!(data as unknown as {liked?: boolean})?.liked;
    applyLocal(reelId, { liked: truth });
    return truth;
  } catch (e) {
    applyLocal(reelId, { liked: !liked });
    throw e;
  }
};

/* ------------------------------------------------------------- saved list */

export interface SavedReel {
  reel_id: string;
  slug: string | null;
  title: string;
  caption: string | null;
  category: string | null;
  city: string | null;
  state: string | null;
  duration_seconds: number | null;
  thumbnail_path: string | null;
  published_at: string | null;
  saved_at: string;
}

export interface SavedReelsPayload {
  reels: SavedReel[];
  /** Total save records, including reels that are no longer published. */
  total: number;
  /** Saved reels that are no longer available publicly. */
  unavailable: number;
}

/** The viewer's own saved reels. Only still-published reels are returned. */
export const fetchSavedReels = async (): Promise<SavedReelsPayload> => {
  const { data, error } = await supabase.rpc("reels_my_saved", { _limit: 60, _offset: 0 } as never);
  if (error) throw error;
  const raw = (data ?? {}) as unknown as Partial<SavedReelsPayload>;
  return {
    reels: ((raw.reels as SavedReel[]) ?? []),
    total: Number(raw.total ?? 0) || 0,
    unavailable: Number(raw.unavailable ?? 0) || 0,
  };
};
