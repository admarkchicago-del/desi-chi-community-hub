/**
 * Canonical Deals taxonomy + discount presentation rules.
 *
 * Deal types mirror the `deal_type` enum in the database. Discount display is
 * defined once here so a card, a detail page and a share preview can never
 * disagree about what "40% off" means.
 */

export const DEAL_TYPES = [
  { value: "percent", label: "% off" },
  { value: "dollar", label: "$ off" },
  { value: "bogo", label: "Buy one get one" },
  { value: "free", label: "Free item / trial" },
  { value: "package", label: "Package / bundle" },
  { value: "event_ticket", label: "Event ticket offer" },
] as const;

export type DealTypeValue = (typeof DEAL_TYPES)[number]["value"];

export const dealTypeLabel = (value?: string | null) =>
  DEAL_TYPES.find((t) => t.value === value)?.label ?? "Offer";

export const formatCents = (cents?: number | null) => {
  if (cents == null) return "";
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
};

export type DiscountInput = {
  deal_type?: string | null;
  discount_label?: string | null;
  discount_pct?: number | null;
  price_cents?: number | null;
  original_price_cents?: number | null;
  savings_cents?: number | null;
  savings_pct?: number | null;
};

/**
 * Deterministic discount display.
 *
 * Priority: a real price pair (server-computed savings) → an explicit percent →
 * the merchant's own label → the generic type label. Never invents a number
 * that isn't backed by stored data.
 */
export function dealDiscountDisplay(d: DiscountInput): { headline: string; sub?: string } {
  const pct = d.savings_pct ?? d.discount_pct ?? null;
  const hasPricePair =
    d.price_cents != null &&
    d.original_price_cents != null &&
    d.original_price_cents > d.price_cents;

  if (hasPricePair) {
    return {
      headline: pct ? `${pct}% off` : `Save ${formatCents(d.savings_cents ?? d.original_price_cents! - d.price_cents!)}`,
      sub: `${formatCents(d.price_cents)} · was ${formatCents(d.original_price_cents)}`,
    };
  }
  if (d.deal_type === "percent" && pct) return { headline: `${pct}% off` };
  const label = (d.discount_label || "").trim();
  if (label) return { headline: label };
  if (pct) return { headline: `${pct}% off` };
  return { headline: dealTypeLabel(d.deal_type) };
}

/** Human countdown for a deal end date. */
export const dealTimeLeft = (iso?: string | null) => {
  if (!iso) return "No end date";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "Ended";
  const days = Math.floor(ms / 86_400_000);
  if (days >= 2) return `Ends in ${days} days`;
  const hours = Math.floor(ms / 3_600_000);
  if (hours >= 1) return `Ends in ${hours} hr${hours === 1 ? "" : "s"}`;
  const mins = Math.max(1, Math.floor(ms / 60_000));
  return `Ends in ${mins} min`;
};

export const isEndingSoon = (iso?: string | null) => {
  if (!iso) return false;
  const ms = new Date(iso).getTime() - Date.now();
  return ms > 0 && ms <= 3 * 86_400_000;
};

export const DEAL_SORTS = [
  { value: "relevance", label: "Best match" },
  { value: "newest", label: "Newest" },
  { value: "ending_soon", label: "Ending soon" },
  { value: "distance", label: "Nearest" },
] as const;

export type DealSort = (typeof DEAL_SORTS)[number]["value"];
