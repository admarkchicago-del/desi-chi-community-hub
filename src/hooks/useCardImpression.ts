import { useEffect, type RefObject } from "react";
import { trackDiscovery, type DiscoveryEventInput } from "@/lib/discovery/measurement";

export const IMPRESSION_RATIO = 0.5;
export const IMPRESSION_DWELL_MS = 1000;

/** Fires one card_impression once >=50% of the card has been visible for >=1s. */
export function useCardImpression(ref: RefObject<Element>, input: Omit<DiscoveryEventInput, "name"> | null, onVisible?: () => void) {
  const key = input ? `${input.surface}|${input.module}|${input.entityId}|${input.slot}|${input.requestId ?? ""}` : "";
  useEffect(() => {
    const node = ref.current;
    if (!node || !input || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let fired = false;
    const observer = new IntersectionObserver((entries) => {
      clearTimeout(timer);
      const entry = entries[0];
      if (!fired && entry?.isIntersecting && entry.intersectionRatio >= IMPRESSION_RATIO) {
        timer = setTimeout(() => { fired = true; onVisible?.(); trackDiscovery({ ...input, name: "card_impression" }); observer.disconnect(); }, IMPRESSION_DWELL_MS);
      }
    }, { threshold: [0, IMPRESSION_RATIO] });
    observer.observe(node);
    return () => { clearTimeout(timer); observer.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key captures input identity
  }, [key]);
}
