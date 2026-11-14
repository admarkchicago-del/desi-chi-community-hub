export const formatCents = (cents?: number) => {
  if (cents == null) return "";
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
};

export const savingsCents = (orig?: number, price?: number) =>
  orig != null && price != null && orig > price ? orig - price : 0;

export const savingsPct = (orig?: number, price?: number) => {
  if (!orig || price == null || orig <= 0) return 0;
  return Math.round(((orig - price) / orig) * 100);
};

export const timeLeft = (iso: string) => {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "Ended";
  const d = Math.floor(ms / 86400000);
  if (d >= 2) return `Ends in ${d} days`;
  const h = Math.floor(ms / 3600000);
  if (h >= 1) return `Ends in ${h}h`;
  const m = Math.floor(ms / 60000);
  return `Ends in ${m}m`;
};

export const isEndingSoon = (iso: string) => {
  const ms = new Date(iso).getTime() - Date.now();
  return ms > 0 && ms <= 3 * 86400000;
};

export const dealTypeLabel = (t: string) => {
  const map: Record<string, string> = {
    percent: "% Off", dollar: "$ Off", bogo: "BOGO", free: "Free Item",
    coupon: "Coupon", gift_card: "Gift Card", package: "Package",
    event_ticket: "Event Ticket", flash: "Flash Sale", daily: "Daily Deal",
    weekly: "Weekly Deal", monthly: "Monthly Deal", seasonal: "Seasonal", limited: "Limited",
  };
  return map[t] || t;
};
