// Tiny helper kept separate so it can be imported without circular deps.
const NOW = Date.now();
const UNIT_MS: Record<string, number> = {
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};
export const ago = (n: number, unit: "m" | "h" | "d" = "d") =>
  new Date(NOW - n * UNIT_MS[unit]).toISOString();
