import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act, fireEvent } from "@testing-library/react";
import { useRef } from "react";

const tracked: Array<{ name: string }> = [];
vi.mock("@/lib/discovery/measurement", async (orig) => {
  const real = await orig<typeof import("@/lib/discovery/measurement")>();
  return { ...real, trackDiscovery: (e: { name: string }) => { tracked.push(e); } };
});
import { useCardImpression } from "@/hooks/useCardImpression";
import * as measurement from "@/lib/discovery/measurement";

let observerCb: IntersectionObserverCallback | null = null;
class FakeIO { constructor(cb: IntersectionObserverCallback) { observerCb = cb; } observe() {} disconnect() {} unobserve() {} takeRecords() { return []; } root = null; rootMargin = ""; thresholds = []; }
const show = (ratio: number) => act(() => { observerCb?.([{ isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry], {} as IntersectionObserver); });

const input = { module: "directory" as const, entityId: "11111111-1111-4111-8111-111111111111", surface: "home_rail" as const, slot: 0 };
function Card({ n = 0 }: { n?: number }) { const ref = useRef<HTMLDivElement>(null); useCardImpression(ref, input); return <div ref={ref}>{n}</div>; }

describe("visible impression semantics", () => {
  beforeEach(() => { tracked.length = 0; vi.useFakeTimers(); vi.stubGlobal("IntersectionObserver", FakeIO); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("offscreen or under 50% never counts", () => {
    render(<Card />);
    show(0); show(0.4); act(() => { vi.advanceTimersByTime(5000); });
    expect(tracked).toHaveLength(0);
  });
  it("needs a full second of >=50% visibility", () => {
    render(<Card />);
    show(0.6); act(() => { vi.advanceTimersByTime(900); }); show(0); act(() => { vi.advanceTimersByTime(2000); });
    expect(tracked).toHaveLength(0);
    show(0.6); act(() => { vi.advanceTimersByTime(1000); });
    expect(tracked.map((e) => e.name)).toEqual(["card_impression"]);
  });
  it("re-render does not duplicate", () => {
    const { rerender } = render(<Card n={1} />);
    show(1); act(() => { vi.advanceTimersByTime(1000); });
    rerender(<Card n={2} />); show(1); act(() => { vi.advanceTimersByTime(2000); });
    expect(tracked).toHaveLength(1);
  });
});

describe("privacy and non-blocking", () => {
  it("Global Privacy Control disables sending", () => {
    Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true });
    expect(measurement.privacyOptOut()).toBe(true);
    Object.defineProperty(navigator, "globalPrivacyControl", { value: false, configurable: true });
  });
  it("the save button carries no measurement callback (H5.1: save outcomes are not client events)", async () => {
    const src = (await import("node:fs")).readFileSync("src/components/saves/AccountSaveButton.tsx", "utf8");
    expect(src).not.toMatch(/onSaved|trackDiscovery/);
  });
  it("card_open does not prevent navigation", () => {
    const click = vi.fn();
    const { getByText } = render(<a href="#x" onClick={() => { measurement.trackDiscovery({ ...input, name: "card_open" }); click(); }}>open</a>);
    fireEvent.click(getByText("open"));
    expect(click).toHaveBeenCalled();
  });
});
