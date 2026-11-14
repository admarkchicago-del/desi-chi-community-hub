export interface ReelPosition { id: string; index: number; }
const PREFIX = "dh:reels:position:";
export const feedIdentity = (params: URLSearchParams) => JSON.stringify([
  params.get("category") || "All", params.get("city") || "", params.get("state") || "",
]);
export function readReelPosition(identity: string): ReelPosition | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(PREFIX + identity) || "null");
    return value && typeof value.id === "string" && Number.isInteger(value.index) && value.index >= 0 && value.index < 400 ? value : null;
  } catch { return null; }
}
export function rememberReelPosition(identity: string, position: ReelPosition) {
  try {
    sessionStorage.setItem(PREFIX + identity, JSON.stringify(position));
    const keys = Object.keys(sessionStorage).filter(key => key.startsWith(PREFIX));
    if (keys.length > 12) sessionStorage.removeItem(keys[0]);
  } catch { /* Storage is optional. */ }
}
export function reelsTabHref(params: URLSearchParams, tab: "feed" | "explore") {
  const next = new URLSearchParams(params);
  if (tab === "feed") next.delete("tab"); else next.set("tab", tab);
  const query = next.toString();
  return `/reels${query ? `?${query}` : ""}`;
}
export function reelReturnPath(path: unknown) {
  return typeof path === "string" && /^\/reels(?:\?[^#]*)?$/.test(path) ? path : "/reels";
}
/** IO callbacks contain changed entries only: retain every current ratio. */
export function visibleReel(ratios: Map<number, number>): number {
  let best = -1, ratio = 0.6;
  for (const [index, value] of ratios) if (value >= ratio) { best = index; ratio = value; }
  return best;
}