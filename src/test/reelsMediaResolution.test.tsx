import { act, cleanup, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import ReelCard from "@/components/reels/ReelCard";
import { resolveReelMedia, type PublicReel } from "@/lib/reels/api";

vi.mock("@/lib/reels/api", () => ({ resolveReelMedia: vi.fn(), invalidateReelMedia: vi.fn(), reelHref: () => "/reels/fixture", formatReelDuration: () => "0:08", reelEmbedSrc: () => "https://fixture.invalid/embed" }));
vi.mock("@/lib/media/client", () => ({ publicAsset: async () => null, deliveryUrl: () => "" }));
vi.mock("@/lib/reels/telemetry", () => ({ useReelTelemetry: () => ({ onPlaying: vi.fn(), onPause: vi.fn(), onTimeUpdate: vi.fn(), onEnded: vi.fn() }) }));
vi.mock("@/lib/analytics/reelsTrack", () => ({ trackReelShare: vi.fn() }));
vi.mock("@/components/reels/ReelEngagementActions", () => ({ default: () => null }));
vi.mock("@/components/reels/ReportReelButton", () => ({ default: () => null }));
vi.mock("@/components/reels/ReelLinkCta", () => ({ default: () => null }));
const reel = { id: "fixture", title: "Fixture", hashtags: [], category: "Community", video_path: "a", source_type: "upload", duration_seconds: 8 } as PublicReel;
const card = (priority: "near" | "far" | "active", source = reel) => <MemoryRouter><ReelCard reel={source} active={priority === "active"} priority={priority} muted onToggleMute={() => {}} /></MemoryRouter>;
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); });
it("late signing cannot remount a far card or survive unmount", async () => {
  let done: ((url: string) => void) | undefined;
  vi.mocked(resolveReelMedia).mockImplementation(() => new Promise(r => { done = r; }));
  const view = render(card("near")); view.rerender(card("far"));
  await act(async () => done?.("https://fixture.invalid/stale.mp4")); expect(view.container.querySelector("video")).toBeNull();
  view.rerender(card("near")); view.unmount(); await act(async () => done?.("https://fixture.invalid/stale.mp4"));
  expect(document.querySelector("video")).toBeNull();
});
it("near to active retains same resolved source without another signing call", async () => {
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.mocked(resolveReelMedia).mockResolvedValue("https://fixture.invalid/video.mp4");
  const view = render(card("near")); await waitFor(() => expect(view.container.querySelector("video")).not.toBeNull());
  const node = view.container.querySelector("video"); view.rerender(card("active"));
  expect(view.container.querySelector("video")).toBe(node); expect(resolveReelMedia).toHaveBeenCalledTimes(1);
});
it("far embeds stay unloaded", () => {
  const view = render(card("far", { ...reel, source_type: "youtube", youtube_id: "fixture" }));
  expect(view.container.querySelector("iframe")).toBeNull();
});