import { Minus, Plus, Sparkles, Crown, Users, Ticket as TicketIcon, Heart } from "lucide-react";
import { TicketTier } from "@/data/eventTicketTiersMock";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Props {
  tiers: TicketTier[];
  quantities: Record<string, number>;
  onChange: (tierId: string, qty: number) => void;
}

const kindMeta: Record<TicketTier["kind"], { label: string; icon: any; badge: string }> = {
  free_rsvp: { label: "Free RSVP", icon: Heart, badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" },
  paid: { label: "General", icon: TicketIcon, badge: "bg-primary/15 text-primary" },
  early_bird: { label: "Early Bird", icon: Sparkles, badge: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  vip: { label: "VIP", icon: Crown, badge: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-400" },
  family_group: { label: "Family / Group", icon: Users, badge: "bg-sky-500/15 text-sky-700 dark:text-sky-400" },
};

const formatPrice = (cents: number, currency = "USD") =>
  cents === 0 ? "Free" : new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);

export default function TicketTierList({ tiers, quantities, onChange }: Props) {
  return (
    <div className="space-y-3">
      {tiers.map((tier) => {
        const meta = kindMeta[tier.kind];
        const Icon = meta.icon;
        const remaining = tier.quantity_total != null ? Math.max(0, tier.quantity_total - tier.quantity_sold) : null;
        const soldOut = remaining === 0;
        const qty = quantities[tier.id] ?? 0;
        const canIncrement = !soldOut && qty < tier.per_order_max && (remaining == null || qty < remaining);

        return (
          <div
            key={tier.id}
            className={`rounded-2xl border bg-card p-5 transition ${soldOut ? "opacity-60" : "hover:border-primary/40"}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="secondary" className={`${meta.badge} border-0 gap-1`}>
                    <Icon className="h-3 w-3" />
                    {meta.label}
                  </Badge>
                  {soldOut && <Badge variant="destructive">Sold out</Badge>}
                  {!soldOut && remaining != null && remaining <= 10 && (
                    <Badge variant="outline" className="text-amber-600 border-amber-500/40">Only {remaining} left</Badge>
                  )}
                </div>
                <h3 className="mt-2 text-lg font-semibold leading-tight">{tier.name}</h3>
                {tier.description && <p className="text-sm text-muted-foreground mt-1">{tier.description}</p>}
                <div className="mt-3 text-2xl font-bold">{formatPrice(tier.price_cents, tier.currency)}</div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={qty === 0}
                  onClick={() => onChange(tier.id, Math.max(0, qty - 1))}
                  aria-label="Decrease"
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <span className="min-w-[2rem] text-center font-semibold tabular-nums">{qty}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={!canIncrement}
                  onClick={() => onChange(tier.id, qty + 1)}
                  aria-label="Increase"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
