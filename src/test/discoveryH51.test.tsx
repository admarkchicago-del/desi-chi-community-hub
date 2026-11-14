import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, act, fireEvent, screen } from "@testing-library/react";
import { MemoryRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { readFileSync } from "node:fs";
import { __test, buildEvent, trackDiscovery, syncPageView, currentPageViewId } from "@/lib/discovery/measurement";
import { DiscoveryPageView } from "@/hooks/useDiscoveryPageView";
import ReelThumb from "@/components/reels/ReelThumb";

const ID = "11111111-1111-4111-8111-111111111111";
const REEL = "33333333-3333-4333-8333-333333333333";
const UUID = /^[0-9a-f-]{36}$/;
const imp = { name: "card_impression" as const, module: "directory" as const, entityId: ID, surface: "home_rail" as const, slot: 0 };

let observerCb: IntersectionObserverCallback | null = null;
class FakeIO { constructor(cb: IntersectionObserverCallback) { observerCb = cb; } observe() {} disconnect() {} unobserve() {} takeRecords() { return []; } root = null; rootMargin = ""; thresholds = []; }

describe("H5.1 save outcomes are not client events", () => {
  beforeEach(() => { __test.reset(); __test.setForceEnabled(true); });
  afterEach(() => __test.setForceEnabled(false));
  it("buildEvent and trackDiscovery refuse save_set/save_unset", () => {
    for (const name of ["save_set", "save_unset"]) {
      expect(buildEvent({ ...imp, name: name as never }, "22222222-2222-4222-8222-222222222222")).toBeNull();
      trackDiscovery({ ...imp, name: name as never });
    }
    expect(__test.queue()).toHaveLength(0);
  });
  it("DiscoveryCard and AccountSaveButton carry no save telemetry", () => {
    expect(readFileSync("src/components/search/DiscoveryCard.tsx", "utf8")).not.toMatch(/onSaved|save_set|save_unset/);
    expect(readFileSync("src/components/saves/AccountSaveButton.tsx", "utf8")).not.toMatch(/onSaved/);
  });
});

describe("H5.1 page-view impression semantics", () => {
  beforeEach(() => { __test.reset(); __test.setForceEnabled(true); });
  afterEach(() => __test.setForceEnabled(false));

  it("same page view: one impression; request_id falls back to the page-view UUID", () => {
    const pv = syncPageView("/");
    trackDiscovery(imp); trackDiscovery(imp);
    syncPageView("/"); trackDiscovery(imp); // rerender with same location: no rotation
    expect(__test.queue()).toHaveLength(1);
    expect(__test.queue()[0].request_id).toBe(pv);
  });

  it("navigate away and back creates a new page view that counts again", () => {
    const first = syncPageView("/");
    trackDiscovery(imp);
    syncPageView("/search?q=x");
    const back = syncPageView("/");
    trackDiscovery(imp);
    expect(back).not.toBe(first);
    expect(__test.queue().map((e) => e.request_id)).toEqual([first, back]);
  });

  it("an authoritative requestId is kept; dedupe still scoped to the page view", () => {
    syncPageView("/");
    const rid = "44444444-4444-4444-8444-444444444444";
    trackDiscovery({ ...imp, requestId: rid }); trackDiscovery({ ...imp, requestId: rid });
    expect(__test.queue().map((e) => e.request_id)).toEqual([rid]);
  });

  it("router location changes rotate once and never send the route string", () => {
    const ids: string[] = [];
    function Probe() { useLocation(); ids.push(currentPageViewId()); return null; }
    render(<MemoryRouter initialEntries={["/"]}><DiscoveryPageView /><Probe /><Routes><Route path="/" element={<Link to="/search?q=hidden">go</Link>} /><Route path="/search" element={<Link to="/">home</Link>} /></Routes></MemoryRouter>);
    const home1 = ids[ids.length - 1];
    fireEvent.click(screen.getByText("go"));
    const search = ids[ids.length - 1];
    fireEvent.click(screen.getByText("home"));
    const home2 = ids[ids.length - 1];
    expect(new Set([home1, search, home2]).size).toBe(3);
    trackDiscovery(imp);
    expect(JSON.stringify(__test.queue())).not.toMatch(/search|hidden/);
    expect(__test.queue()[0].request_id).toMatch(UUID);
  });
});

describe("H5.1 Home Reels rail", () => {
  beforeEach(() => { __test.reset(); __test.setForceEnabled(true); vi.useFakeTimers(); vi.stubGlobal("IntersectionObserver", FakeIO); });
  afterEach(() => { __test.setForceEnabled(false); vi.useRealTimers(); vi.unstubAllGlobals(); });
  const reel = { id: REEL, slug: "r", title: "Reel", thumbnail_path: null, youtube_id: null, duration_seconds: 12, is_sponsored: false } as never;
  const measure = { module: "reels" as const, entityId: REEL, surface: "home_rail" as const, slot: 2 };

  it("counts visible impression after >=50% for 1s and canonical open on click", () => {
    render(<MemoryRouter><ReelThumb reel={reel} measure={measure} /></MemoryRouter>);
    act(() => { observerCb?.([{ isIntersecting: true, intersectionRatio: 0.4 } as IntersectionObserverEntry], {} as IntersectionObserver); vi.advanceTimersByTime(3000); });
    expect(__test.queue()).toHaveLength(0);
    act(() => { observerCb?.([{ isIntersecting: true, intersectionRatio: 0.6 } as IntersectionObserverEntry], {} as IntersectionObserver); vi.advanceTimersByTime(1000); });
    fireEvent.click(screen.getByRole("link"));
    expect(__test.queue().map((e) => [e.event_name, e.module, e.slot])).toEqual([["card_impression", "reels", 2], ["card_open", "reels", 2]]);
  });

  it("is unmeasured without the explicit measure prop (explore/entity strips)", () => {
    render(<MemoryRouter><ReelThumb reel={reel} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("link"));
    expect(__test.queue()).toHaveLength(0);
  });

  it("Home rail opts in with the reel's canonical id", () => {
    expect(readFileSync("src/components/home/HomeInventorySection.tsx", "utf8")).toMatch(/<ReelThumb reel=\{item\.reel\} measure=\{\{ module: "reels", entityId: item\.reel\.id, surface: "home_rail", slot \}\} \/>/);
  });
});

describe("H5.1 admin is read-only", () => {
  const src = readFileSync("src/pages/admin/AdminDiscoveryMeasurement.tsx", "utf8");
  it("has no toggle mutation and shows the trusted-release message", () => {
    expect(src).not.toMatch(/analytics_set_ingest_v1|useMutation|Resume collection|Pause collection/);
    expect(src).toContain("Measurement paused — activation requires a separate trusted ingestion/provenance release.");
  });
  it("migration revokes browser execute on the toggle", () => {
    expect(readFileSync("drizzle/migrations/0013_discovery_measurement_h5_1_hardening.sql", "utf8")).toMatch(/REVOKE ALL ON FUNCTION public\.analytics_set_ingest_v1\(boolean\) FROM PUBLIC, anon, authenticated;/);
  });
});
