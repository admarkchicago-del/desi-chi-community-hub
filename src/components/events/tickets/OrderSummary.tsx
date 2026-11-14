import { ShieldCheck } from "lucide-react";
import { TicketTier } from "@/data/eventTicketTiersMock";
import { AppliedPromo } from "./PromoCodeInput";

interface Props {
  tiers: TicketTier[];
  quantities: Record<string, number>;
  promo: AppliedPromo | null;
}

export const computeTotals = (tiers: TicketTier[], quantities: Record<string, number>, promo: AppliedPromo | null) => {
  const lineItems = tiers
    .map((t) => ({ tier: t, qty: quantities[t.id] ?? 0 }))
    .filter((l) => l.qty > 0);
  const subtotal = lineItems.reduce((s, l) => s + l.tier.price_cents * l.qty, 0);
  let discount = 0;
  if (promo && subtotal > 0) {
    discount = promo.kind === "percent" ? Math.round((subtotal * promo.amount) / 100) : Math.min(subtotal, promo.amount);
  }
  const total = Math.max(0, subtotal - discount);
  const ticketCount = lineItems.reduce((s, l) => s + l.qty, 0);
  return { lineItems, subtotal, discount, total, ticketCount };
};

const dollars = (cents: number) =>
  cents === 0 ? "Free" : `$${(cents / 100).toFixed(2)}`;

export default function OrderSummary({ tiers, quantities, promo }: Props) {
  const { lineItems, subtotal, discount, total, ticketCount } = computeTotals(tiers, quantities, promo);

  return (
    <div className="rounded-2xl border bg-card p-5">
      <h3 className="font-semibold mb-3">Order summary</h3>

      {lineItems.length === 0 ? (
        <p className="text-sm text-muted-foreground">Add tickets to see your total.</p>
      ) : (
        <div className="space-y-2 text-sm">
          {lineItems.map((l) => (
            <div key={l.tier.id} className="flex justify-between">
              <span className="text-muted-foreground">
                {l.qty} × {l.tier.name}
              </span>
              <span className="tabular-nums">{dollars(l.tier.price_cents * l.qty)}</span>
            </div>
          ))}
          <div className="border-t pt-2 flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="tabular-nums">{dollars(subtotal)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Discount</span>
              <span className="tabular-nums">−{dollars(discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-4 w-4" />
              DesiHerald platform fee
            </span>
            <span className="tabular-nums">$0.00</span>
          </div>
          <div className="border-t pt-2 flex justify-between text-base font-bold">
            <span>Total ({ticketCount} {ticketCount === 1 ? "ticket" : "tickets"})</span>
            <span className="tabular-nums">{dollars(total)}</span>
          </div>
        </div>
      )}

      <div className="mt-4 rounded-lg bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
        <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
        <span><strong>0% commission</strong> — organizers keep 100% of ticket revenue. We only pass through payment processor fees.</span>
      </div>
    </div>
  );
}
