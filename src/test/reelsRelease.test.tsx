import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { useReelPlayback } from "@/lib/reels/playback";
import { createSignedMediaCache } from "@/lib/reels/mediaCache";
import { feedIdentity, readReelPosition, reelReturnPath, reelsTabHref, rememberReelPosition, visibleReel } from "@/lib/reels/navigation";
import { useReelFeed } from "@/hooks/useReelFeed";
import { classifyAnalyticsHost } from "@/lib/analytics/track";
import { useReelTelemetry } from "@/lib/reels/telemetry";
import { reelsApi, type PublicReel } from "@/lib/reels/api";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn(), storage: { from: vi.fn() } } }));
vi.mock("@/lib/analytics/reelsTrack", () => ({ trackReel: vi.fn(), trackReelOnce: vi.fn(), flushReelsNow: vi.fn() }));
import { trackReel, trackReelOnce } from "@/lib/analytics/reelsTrack";
let playing = false;
let rejectPlay = false;
let play: MockInstance<() => Promise<void>>;
function Player({ active = true, muted = true, source = "fixture.mp4" }: { active?: boolean; muted?: boolean; source?: string }) {
  const p = useReelPlayback(active, muted, source);
  return <><video key={source} ref={p.videoRef} onPlaying={p.onPlaying} onPause={p.onPause} /><button onClick={p.togglePlay}>toggle</button><span>{p.paused ? "paused" : "playing"}</span><span>{p.playRejected ? "rejected" : "ok"}</span></>;
}
beforeEach(() => {
  vi.clearAllMocks(); sessionStorage.clear(); playing = false; rejectPlay = false;
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
  Object.defineProperty(HTMLMediaElement.prototype, "paused", { configurable: true, get: () => !playing });
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function(this: HTMLMediaElement) {
    if (rejectPlay) return Promise.reject(new Error("blocked"));
    playing = true; this.dispatchEvent(new Event("playing")); return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function(this: HTMLMediaElement) { playing = false; this.dispatchEvent(new Event("pause")); });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });
const hide = (value: string) => act(() => { Object.defineProperty(document, "visibilityState", { configurable: true, value }); document.dispatchEvent(new Event("visibilitychange")); });
function deferred() {
  let resolve: () => void = () => { throw new Error("uninitialized deferred"); };
  let reject: (reason: Error) => void = () => { throw new Error("uninitialized deferred"); };
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
describe("Reels playback intent and actual events", () => {
  it.each([true, false])("stale A cannot pause newer B (B already completed: %s)", async (completed) => {
    const a = deferred(); const b = deferred();
    play.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise);
    render(<Player />); hide("hidden"); hide("visible");
    expect(play).toHaveBeenCalledTimes(2);
    if (completed) await act(async () => { playing = true; b.resolve(); });
    const pause = vi.mocked(HTMLMediaElement.prototype.pause); const calls = pause.mock.calls.length;
    await act(async () => { playing = true; a.resolve(); });
    expect(pause).toHaveBeenCalledTimes(calls); expect(playing).toBe(true);
    if (!completed) await act(async () => { b.resolve(); });
    expect(playing).toBe(true);
  });
  it("late completion after unmount cannot play detached media", async () => {
    const a = deferred(); play.mockReturnValueOnce(a.promise);
    const view = render(<Player />); view.unmount();
    await act(async () => { playing = true; a.resolve(); }); expect(playing).toBe(false);
  });
  it("stale completion pauses the replaced element, not its replacement", async () => {
    const a = deferred(); const b = deferred(); play.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise);
    const view = render(<Player />); const old = view.container.querySelector("video");
    view.rerender(<Player source="replacement.mp4" />); const current = view.container.querySelector("video");
    expect(current).not.toBe(old);
    await act(async () => b.resolve());
    const pause = vi.mocked(HTMLMediaElement.prototype.pause); pause.mockClear();
    await act(async () => a.resolve());
    expect(pause.mock.instances).toContain(old); expect(pause.mock.instances).not.toContain(current);
  });
  it.each(["resolve", "reject"] as const)("explicit mute wins over delayed audible %s", async (settle) => {
    const a = deferred(); play.mockReturnValueOnce(a.promise);
    const view = render(<Player muted={false} />); const video = view.container.querySelector("video");
    expect(video?.muted).toBe(false); view.rerender(<Player muted />);
    await act(async () => { if (settle === "resolve") a.resolve(); else a.reject(new Error("audible blocked")); });
    expect(video?.muted).toBe(true);
    expect(play).toHaveBeenCalledTimes(settle === "resolve" ? 1 : 2);
  });
  it("stale audible rejection cannot mute or restart newer audible playback", async () => {
    const a = deferred(); const b = deferred(); play.mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise);
    const view = render(<Player muted={false} />); hide("hidden"); hide("visible");
    await act(async () => { playing = true; b.resolve(); });
    await act(async () => { a.reject(new Error("obsolete rejection")); });
    expect(playing).toBe(true); expect(view.container.querySelector("video")?.muted).toBe(false);
    expect(play).toHaveBeenCalledTimes(2);
  });
  it("pause then unmute never resumes or displays a false playing state", async () => {
    const view = render(<Player />); await waitFor(() => expect(screen.getByText("playing")).toBeInTheDocument());
    fireEvent.click(screen.getByText("toggle")); const calls = play.mock.calls.length;
    view.rerender(<Player muted={false} />);
    expect(play).toHaveBeenCalledTimes(calls); expect(screen.getByText("paused")).toBeInTheDocument();
  });
  it("rejected autoplay remains paused; explicit retry can play", async () => {
    rejectPlay = true; render(<Player />);
    await waitFor(() => expect(screen.getByText("rejected")).toBeInTheDocument());
    expect(screen.getByText("paused")).toBeInTheDocument(); rejectPlay = false;
    fireEvent.click(screen.getByText("toggle")); await waitFor(() => expect(screen.getByText("playing")).toBeInTheDocument());
  });
  it("hide pauses, show resumes only without explicit pause intent", async () => {
    render(<Player />); await waitFor(() => expect(playing).toBe(true));
    hide("hidden"); expect(playing).toBe(false); hide("visible"); await waitFor(() => expect(playing).toBe(true));
    fireEvent.click(screen.getByText("toggle")); const calls = play.mock.calls.length;
    hide("hidden"); hide("visible"); expect(play).toHaveBeenCalledTimes(calls);
  });
  it("late play completion on inactive/unmounted media is paused", async () => {
    let resolve: (() => void) | undefined;
    play.mockImplementation(() => new Promise<void>(r => { resolve = r; }));
    const view = render(<Player />); view.rerender(<Player active={false} />);
    await act(async () => { playing = true; resolve?.(); }); expect(playing).toBe(false);
    view.unmount(); expect(playing).toBe(false);
  });
});
describe("signed media cache", () => {
  it("deduplicates inflight resolution and near-active reuse", async () => {
    let done: ((url: string) => void) | undefined;
    const sign = vi.fn(() => new Promise<string>(r => { done = r; }));
    const cache = createSignedMediaCache(sign);
    const first = cache.resolve("a"); const second = cache.resolve("a"); done?.("signed");
    expect(await first).toBe("signed"); expect(await second).toBe("signed"); expect(await cache.resolve("a")).toBe("signed"); expect(sign).toHaveBeenCalledTimes(1);
  });
  it("invalidated inflight resolution cannot repopulate the cache", async () => {
    let done: ((url: string) => void) | undefined;
    const cache = createSignedMediaCache(() => new Promise<string>(r => { done = r; }));
    const pending = cache.resolve("a"); cache.invalidate("a"); done?.("old"); expect(await pending).toBeNull();
  });
});
const row = (id: number) => ({ id: String(id), published_at: `2026-01-${String(20-id).padStart(2,"0")}` }) as PublicReel;
const page = (start: number, length = 8) => { const reels = Array.from({ length }, (_, i) => row(start+i)); return { reels, cursor: length ? { id: reels[length-1].id, published_at: reels[length-1].published_at } : null, hasMore: length === 8 }; };
describe("fresh-authority restoration and cursor guards", () => {
  it("re-reads two pages to restore ninth reel after detail/explore; identifiers only", async () => {
    const identity = feedIdentity(new URLSearchParams("category=Food&city=A&state=TX"));
    rememberReelPosition(identity, { id: "9", index: 8 });
    const feed = vi.spyOn(reelsApi, "feed").mockResolvedValueOnce(page(1)).mockResolvedValueOnce(page(9));
    const hook = renderHook(() => useReelFeed("Food", "A", "TX", identity, true));
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    expect(hook.result.current.restoredIndex).toBe(8); expect(feed).toHaveBeenCalledTimes(2);
    expect(feed.mock.calls[1][0]?.cursor?.id).toBe("8");
    expect(sessionStorage.getItem("dh:reels:position:"+identity)).toBe('{"id":"9","index":8}');
    expect(readReelPosition(feedIdentity(new URLSearchParams("category=Food&city=B&state=TX")))).toBeNull();
  });
  it("unavailable restored reel falls back honestly without resurfacing cached rows", async () => {
    rememberReelPosition("x", { id: "missing", index: 8 });
    vi.spyOn(reelsApi, "feed").mockResolvedValue(page(1, 2));
    const hook = renderHook(() => useReelFeed("All", undefined, undefined, "x", true));
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    expect(hook.result.current.restoreMissing).toBe(true); expect(hook.result.current.restoredIndex).toBe(0);
  });
  it("concurrent next-page calls issue exactly one request", async () => {
    const feed = vi.spyOn(reelsApi, "feed").mockResolvedValue(page(1));
    const hook = renderHook(() => useReelFeed("All")); await waitFor(() => expect(hook.result.current.loading).toBe(false));
    let done: ((p: ReturnType<typeof page>) => void) | undefined;
    feed.mockImplementationOnce(() => new Promise(r => { done = r; }));
    act(() => { void hook.result.current.loadMore(); void hook.result.current.loadMore(); });
    expect(feed).toHaveBeenCalledTimes(2); await act(async () => done?.(page(9, 1)));
    expect(hook.result.current.reels).toHaveLength(9);
  });
  it("location/category query change invalidates stale pagination", async () => {
    const feed = vi.spyOn(reelsApi, "feed").mockResolvedValue(page(1));
    const hook = renderHook(({ city }) => useReelFeed("All", city), { initialProps: { city: "A" } });
    await waitFor(() => expect(hook.result.current.loading).toBe(false));
    let done: ((p: ReturnType<typeof page>) => void) | undefined;
    feed.mockImplementationOnce(() => new Promise(r => { done = r; })).mockResolvedValueOnce(page(20, 1));
    act(() => { void hook.result.current.loadMore(); }); hook.rerender({ city: "B" });
    await waitFor(() => expect(hook.result.current.reels[0]?.id).toBe("20"));
    await act(async () => done?.(page(9))); expect(hook.result.current.reels.map(r => r.id)).toEqual(["20"]);
  });
  it("maintains unchanged intersections and requires at least 60%", () => {
    const ratios = new Map([[0, 0.7], [1, 0.2]]); expect(visibleReel(ratios)).toBe(0);
    ratios.set(1, 0.5); expect(visibleReel(ratios)).toBe(0);
    ratios.set(0, 0.59); expect(visibleReel(ratios)).toBe(-1); ratios.set(1, 0.6); expect(visibleReel(ratios)).toBe(1);
  });
  it("return context retains filters, refuses non-feed paths", () => {
    const params = new URLSearchParams("category=Food&city=A&state=TX");
    expect(reelsTabHref(params, "explore")).toBe("/reels?category=Food&city=A&state=TX&tab=explore");
    expect(reelReturnPath("https://evil.invalid")).toBe("/reels"); expect(reelReturnPath("/reels?tab=explore&q=food")).toContain("q=food");
  });
});
describe("measurement", () => {
  it.each([["desiheraldusa.lovable.app", "production"], ["desiherald.lovable.app", "production"], ["id-preview--x.lovable.app", "preview"], ["arbitrary.example", "preview"], ["localhost", "development"]])("classifies %s as %s", (host, expected) => expect(classifyAnalyticsHost(host)).toBe(expected));
  it("buffering/background/paused time cannot reach a qualified view; hidden dwell is cancelled", () => {
    vi.useFakeTimers(); let now = 0; vi.spyOn(performance, "now").mockImplementation(() => now);
    const hook = renderHook(() => useReelTelemetry({ reelId: "test", surface: "reels_feed", active: true }));
    act(() => { hook.result.current.onPlaying(); now = 1000; hook.result.current.onTimeUpdate(1, 45); hook.result.current.onPause(); now = 20000; hook.result.current.onTimeUpdate(20, 45); });
    expect(vi.mocked(trackReel).mock.calls.some(([e]) => e.watch_seconds && e.watch_seconds > 1)).toBe(false);
    hide("hidden"); act(() => vi.advanceTimersByTime(2000));
    expect(vi.mocked(trackReelOnce).mock.calls.some(([,e]) => e.type === "reel_impression" || e.type === "reel_qualified_view")).toBe(false);
  });
});