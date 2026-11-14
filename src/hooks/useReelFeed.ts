import { useCallback, useEffect, useRef, useState } from "react";
import { reelsApi, type FeedCursor, type PublicReel, type ReelCategoryValue } from "@/lib/reels/api";
import { readReelPosition } from "@/lib/reels/navigation";

export function useReelFeed(category: ReelCategoryValue | "All", city?: string, region?: string, identity = "", restore = false, pageSize = 8, enabled = true) {
  const [state, setState] = useState({ reels: [] as PublicReel[], loading: true, loadingMore: false,
    error: null as string | null, moreError: false, hasMore: false, restoredIndex: 0, restoreMissing: false });
  const cursor = useRef<FeedCursor | null>(null);
  const generation = useRef(0);
  const busy = useRef(false);
  const more = useRef(false);
  const options = useCallback(() => ({ category: category === "All" ? null : category, city, state: region, limit: pageSize }), [category, city, region, pageSize]);
  const load = useCallback(async () => {
    const token = ++generation.current;
    busy.current = true; more.current = false; cursor.current = null;
    setState(s => ({ ...s, reels: [], loading: true, loadingMore: false, error: null, moreError: false, hasMore: false, restoreMissing: false }));
    try {
      const target = restore ? readReelPosition(identity) : null;
      let page = await reelsApi.feed(options());
      let rows = page.reels;
      // Restore identifiers through fresh public authority, never a persisted inventory snapshot.
      const maxPages = target ? Math.min(50, Math.ceil((target.index + 1) / pageSize) + 2) : 1;
      for (let count = 1; target && !rows.some(r => r.id === target.id) && page.hasMore && page.cursor && count < maxPages; count++) {
        if (token !== generation.current) return;
        const previous = page.cursor;
        page = await reelsApi.feed({ ...options(), cursor: previous });
        const seen = new Set(rows.map(r => r.id));
        rows = [...rows, ...page.reels.filter(r => !seen.has(r.id))];
        if (page.cursor?.id === previous.id) { page.hasMore = false; break; }
      }
      if (token !== generation.current) return;
      cursor.current = page.cursor; more.current = page.hasMore;
      const index = target ? rows.findIndex(r => r.id === target.id) : 0;
      setState({ reels: rows, loading: false, loadingMore: false, error: null, moreError: false,
        hasMore: page.hasMore, restoredIndex: Math.max(0, index), restoreMissing: !!target && index < 0 });
    } catch {
      if (token === generation.current) setState(s => ({ ...s, loading: false, error: "Could not load reels." }));
    } finally { if (token === generation.current) busy.current = false; }
  }, [identity, options, restore, pageSize]);
  useEffect(() => {
    if (enabled) void load();
    return () => { ++generation.current; busy.current = false; };
  }, [load, enabled]);
  const loadMore = useCallback(async () => {
    if (busy.current || !more.current || !cursor.current) return;
    busy.current = true;
    const token = generation.current;
    const previous = cursor.current;
    setState(s => ({ ...s, loadingMore: true, moreError: false }));
    try {
      const page = await reelsApi.feed({ ...options(), cursor: previous });
      if (token !== generation.current) return;
      cursor.current = page.cursor;
      more.current = page.hasMore && page.cursor?.id !== previous.id;
      setState(s => { const seen = new Set(s.reels.map(r => r.id)); return { ...s,
        reels: [...s.reels, ...page.reels.filter(r => !seen.has(r.id))], loadingMore: false, hasMore: more.current }; });
    } catch { if (token === generation.current) setState(s => ({ ...s, loadingMore: false, moreError: true })); }
    finally { if (token === generation.current) busy.current = false; }
  }, [options]);
  return { ...state, reload: load, loadMore };
}