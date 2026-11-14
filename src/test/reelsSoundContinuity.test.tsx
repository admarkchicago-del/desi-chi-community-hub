import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReelCard from '@/components/reels/ReelCard';
import { useReelPlayback } from '@/lib/reels/playback';
import { resolveReelMedia, type PublicReel } from '@/lib/reels/api';
import Reels from '@/pages/Reels';

vi.mock('@/lib/reels/api', () => ({ REEL_CATEGORIES: ['Community'], resolveReelMedia: vi.fn(), invalidateReelMedia: vi.fn(), reelHref: () => '/reels/fixture', formatReelDuration: () => '0:08', reelEmbedSrc: () => 'https://fixture.invalid/embed' }));
const feed = vi.hoisted(() => ({ reels: [] as PublicReel[], loading: false, error: null as string | null, reload: vi.fn() }));
vi.mock('@/hooks/useReelFeed', () => ({ useReelFeed: () => ({ ...feed, loadingMore: false, moreError: null, hasMore: false, loadMore: vi.fn(), restoredIndex: 0, restoreMissing: false }) }));
vi.mock('@/hooks/useReelAudioPreference', async () => {
  const { useState } = await import('react');
  return { useReelAudioPreference: () => { const [muted, setMuted] = useState(true); return { muted, toggleAudio: () => setMuted(value => !value) }; } };
});
vi.mock('@/lib/reels/engagement', () => ({ primeReelInteractions: vi.fn() }));
vi.mock('@/components/reels/ReelsBottomNav', () => ({ default: () => null }));
vi.mock('@/components/reels/ReelThumb', () => ({ default: () => null }));
vi.mock('@/lib/media/client', () => ({ publicAsset: async () => null, deliveryUrl: () => '' }));
const logs = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/reels/telemetry', () => ({ useReelTelemetry: ({ reelId }: { reelId: string }) => ({ onPlaying: () => logs.push(reelId), onPause: vi.fn(), onTimeUpdate: vi.fn(), onEnded: vi.fn() }) }));
vi.mock('@/lib/analytics/reelsTrack', () => ({ trackReelShare: vi.fn() }));
vi.mock('@/components/reels/ReelEngagementActions', () => ({ default: () => null }));
vi.mock('@/components/reels/ReportReelButton', () => ({ default: () => null }));
vi.mock('@/components/reels/ReelLinkCta', () => ({ default: () => null }));
let gesture = false;
let authorized: WeakSet<HTMLMediaElement>;
let running: WeakSet<HTMLMediaElement>;
let fail = false;
beforeEach(() => {
  logs.length = 0; gesture = false; fail = false; authorized = new WeakSet(); running = new WeakSet();
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  Object.defineProperty(HTMLMediaElement.prototype, 'paused', { configurable: true, get() { return !running.has(this); } });
  Object.defineProperty(HTMLMediaElement.prototype, 'currentSrc', { configurable: true, get() { return this.src; } });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function(this: HTMLMediaElement) {
    if (!this.muted && gesture) authorized.add(this);
    if (!this.muted && (fail || !authorized.has(this))) { running.delete(this); return Promise.reject(new DOMException('NotAllowedError', 'NotAllowedError')); }
    running.add(this); this.dispatchEvent(new Event('playing')); return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function(this: HTMLMediaElement) { running.delete(this); this.dispatchEvent(new Event('pause')); });
  vi.mocked(resolveReelMedia).mockImplementation(async path => 'https://fixture.invalid/' + path);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); });
const reel = (id: string, youtube = false) => ({ id, title: 'Reel ' + id, hashtags: [], category: 'Community', video_path: id + '.mp4', source_type: youtube ? 'youtube' : 'upload', youtube_id: youtube ? 'fixture' : null }) as PublicReel;
const card = (id: string, muted: boolean, active = true, youtube = false) => <MemoryRouter><ReelCard reel={reel(id, youtube)} active={active} priority="active" persistent muted={muted} onToggleMute={() => {}} /></MemoryRouter>;
const clickSound = (name: string) => { gesture = true; fireEvent.click(screen.getByRole('button', { name })); gesture = false; };
const ready = async (view: ReturnType<typeof render>, id: string) => { await waitFor(() => expect(view.container.querySelector('video')?.getAttribute('src')).toBe('https://fixture.invalid/' + id + '.mp4')); await act(async () => {}); };
describe('element-scoped audible authorization, not global gesture permission', () => {
  it('one synchronous unmute authorizes the SAME node over several sources and no-active gaps', async () => {
    const view = render(card('a', true)); await ready(view, 'a'); const video = view.container.querySelector('video');
    clickSound('Unmute video'); expect(authorized.has(video as HTMLVideoElement)).toBe(true);
    view.rerender(card('a', false));
    for (const id of ['b', 'c', 'd']) {
      view.rerender(card(id, false, false)); expect(view.container.querySelector('video')).toBe(video); expect(video?.paused).toBe(true);
      view.rerender(card(id, false)); await ready(view, id);
      expect(view.container.querySelector('video')).toBe(video); expect(video?.muted).toBe(false); expect(video?.paused).toBe(false);
      expect(screen.queryByText('Tap for sound')).toBeNull();
    }
    expect(logs).toContain('d');
    const other = document.createElement('video'); other.muted = false;
    await expect(other.play()).rejects.toThrow('NotAllowedError');
  });
  it('persisted audible preference alone falls back honestly, explicit gesture retries synchronously', async () => {
    const view = render(card('a', false)); await ready(view, 'a');
    expect(view.container.querySelector('video')?.muted).toBe(true); expect(screen.getByRole('button', { name: 'Unmute video' })).toHaveAttribute('aria-pressed', 'false');
    clickSound('Tap for sound'); await act(async () => {});
    expect(view.container.querySelector('video')?.muted).toBe(false); expect(screen.queryByText('Tap for sound')).toBeNull();
  });
  it('explicit mute carries to subsequent sources after audible authorization', async () => {
    const view = render(card('a', true)); await ready(view, 'a'); clickSound('Unmute video'); view.rerender(card('a', false));
    clickSound('Mute video'); view.rerender(card('b', true)); await ready(view, 'b'); expect(view.container.querySelector('video')?.muted).toBe(true);
  });
  it('pause then sound gesture does not call play or resume', async () => {
    const view = render(card('a', true)); await ready(view, 'a'); fireEvent.click(screen.getByRole('button', { name: 'Pause video' }));
    const calls = vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length; clickSound('Unmute video'); view.rerender(card('a', false));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(calls); expect(view.container.querySelector('video')?.paused).toBe(true);
  });
  it('native node survives YouTube, stays paused there, resumes native sources without another prompt', async () => {
    const view = render(card('a', true)); await ready(view, 'a'); clickSound('Unmute video'); view.rerender(card('a', false)); const video = view.container.querySelector('video');
    view.rerender(card('yt', false, true, true)); expect(view.container.querySelector('video')).toBe(video); expect(video?.paused).toBe(true); expect(video?.hasAttribute('src')).toBe(false);
    view.rerender(card('b', false)); await ready(view, 'b'); expect(view.container.querySelector('video')).toBe(video); expect(video?.muted).toBe(false);
  });
  it('rapid signed-source completion cannot install obsolete sources', async () => {
    let resolveA: (value: string) => void = () => {};
    vi.mocked(resolveReelMedia).mockImplementationOnce(() => new Promise(r => { resolveA = r; }));
    const view = render(card('a', true)); const video = view.container.querySelector('video'); view.rerender(card('b', true)); await ready(view, 'b');
    await act(async () => resolveA('https://fixture.invalid/a.mp4')); expect(video?.getAttribute('src')).toBe('https://fixture.invalid/b.mp4');
  });
  it('failed audible gesture remains actually muted and still offers sound retry', async () => {
    const view = render(card('a', false)); await ready(view, 'a'); fail = true; clickSound('Tap for sound'); await act(async () => {});
    expect(view.container.querySelector('video')?.muted).toBe(true); expect(screen.getByText('Tap for sound')).toBeInTheDocument();
  });
});
function Stable({ source, active = true, muted = false }: { source: string | null; active?: boolean; muted?: boolean }) {
  const p = useReelPlayback(active, muted, source);
  return <video ref={p.videoRef} src={source ?? undefined} onPlaying={p.onPlaying} onPause={p.onPause} />;
}
it('late old audible rejection cannot mute/pause the newer source on the SAME node', async () => {
  let rejectA: (error: Error) => void = () => {};
  vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(() => new Promise((_r, reject) => { rejectA = reject; }));
  const view = render(<Stable source="a" />); const video = view.container.querySelector('video'); authorized.add(video as HTMLVideoElement);
  view.rerender(<Stable source="b" />); await act(async () => {});
  await act(async () => rejectA(new Error('obsolete'))); expect(video?.paused).toBe(false); expect(video?.muted).toBe(false);
});
it('source signing gap cannot let late old play sound invisibly', async () => {
  let complete: () => void = () => {};
  vi.mocked(HTMLMediaElement.prototype.play).mockImplementationOnce(() => new Promise(r => { complete = r; }));
  const view = render(<Stable source="a" />); const video = view.container.querySelector('video');
  view.rerender(<Stable source={null} />);
  await act(async () => { if (video) running.add(video); complete(); });
  expect(video?.paused).toBe(true); expect(video?.hasAttribute('src')).toBe(false);
});
it('background/foreground and offscreen gaps preserve authorization but never play hidden', async () => {
  const view = render(card('a', true)); await ready(view, 'a'); clickSound('Unmute video'); view.rerender(card('a', false));
  const video = view.container.querySelector('video');
  const visibility = (value: string) => act(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, value }); document.dispatchEvent(new Event('visibilitychange')); });
  visibility('hidden'); expect(video?.paused).toBe(true); visibility('visible'); await act(async () => {}); expect(video?.paused).toBe(false); expect(video?.muted).toBe(false);
  view.rerender(card('a', false, false)); expect(video?.paused).toBe(true);
  view.rerender(card('a', false)); await act(async () => {}); expect(video?.paused).toBe(false); expect(video?.muted).toBe(false);
  view.unmount(); expect(video?.paused).toBe(true);
});

describe('feed retains authorization without exposing stale player content', () => {
  it.each(['empty', 'error', 'loading'] as const)('nonempty -> %s -> nonempty hides the layer and returns the same audible node', async state => {
    let intersection: IntersectionObserverCallback = () => {};
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { intersection = callback; }
      observe() {} disconnect() {}
    });
    feed.reels = [reel('a'), reel('b'), reel('c')]; feed.loading = false; feed.error = null;
    const tree = () => <MemoryRouter><Reels /></MemoryRouter>;
    const view = render(tree());
    const intersect = (ratio: number) => act(() => intersection([
      { target: view.container.querySelector('[data-idx="2"]'), isIntersecting: ratio > 0, intersectionRatio: ratio },
    ] as IntersectionObserverEntry[], {} as IntersectionObserver));
    intersect(1); await ready(view, 'c');
    const video = view.container.querySelector('video');
    if (!video) throw new Error('Missing native feed player');
    const layer = video.closest('.absolute.inset-x-0');
    if (!layer) throw new Error('Missing retained feed layer');
    clickSound('Unmute video'); await act(async () => {});
    expect(video.muted).toBe(false); expect(video.paused).toBe(false);
    // A threshold gap pauses but retains the current canonical frame.
    intersect(0); expect(video.paused).toBe(true); expect(layer).toBeVisible(); intersect(1);
    feed.reels = state === 'empty' ? [] : feed.reels;
    feed.loading = state === 'loading'; feed.error = state === 'error' ? 'fixture outage' : null;
    view.rerender(tree());
    expect(view.container.querySelector('video')).toBe(video);
    expect(video.paused).toBe(true); expect(layer).not.toBeVisible(); expect(layer).toHaveAttribute('hidden');
    expect(screen.queryByRole('link', { name: 'Reel c' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mute video' })).toBeNull();
    expect(view.container.querySelector('[data-idx]')).toBeNull();
    if (state === 'empty') expect(screen.getByRole('heading', { name: 'Reels are coming soon' })).toBeVisible();
    if (state === 'error') { expect(screen.getByText("We couldn't load Reels right now.")).toBeVisible(); fireEvent.click(screen.getByRole('button', { name: 'Try again' })); expect(feed.reload).toHaveBeenCalled(); }
    if (state === 'loading') expect(screen.getByText('Loading reels')).not.toHaveAttribute('aria-hidden');
    feed.reels = [reel('d'), reel('e'), reel('f')]; feed.loading = false; feed.error = null;
    view.rerender(tree()); intersect(1); await ready(view, 'f');
    expect(view.container.querySelector('video')).toBe(video); expect(layer).toBeVisible();
    expect(screen.getByRole('link', { name: 'Reel f' })).toBeVisible();
    expect(video.paused).toBe(false); expect(video.muted).toBe(false); expect(screen.queryByText('Tap for sound')).toBeNull();
    vi.unstubAllGlobals();
  });
});
