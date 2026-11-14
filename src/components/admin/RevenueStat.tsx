import { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export function RevenueStat({
  label, amount, currency = "INR", delta, hint, icon, onClick,
}: {
  label: string;
  amount: number;
  currency?: string;
  delta?: number;        // % change vs previous period
  hint?: ReactNode;      // small subline (e.g. "12 paid · 4 pending")
  icon?: ReactNode;
  onClick?: () => void;
}) {
  const fmt = new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 });
  const dir = delta == null ? "flat" : delta > 0 ? "up" : delta < 0 ? "down" : "flat";
  const DeltaIcon = dir === "up" ? TrendingUp : dir === "down" ? TrendingDown : Minus;
  const deltaColor = dir === "up" ? "text-emerald-600" : dir === "down" ? "text-rose-600" : "text-muted-foreground";

  return (
    <Card
      onClick={onClick}
      className={`p-4 ${onClick ? "cursor-pointer hover:border-primary/40 transition-colors" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{label}</div>
        {icon && <div className="text-muted-foreground">{icon}</div>}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{fmt.format(amount)}</div>
      <div className="mt-1 flex items-center gap-2 text-xs">
        {delta != null && (
          <span className={`inline-flex items-center gap-1 ${deltaColor}`}>
            <DeltaIcon className="h-3 w-3" />
            {Math.abs(delta).toFixed(1)}%
          </span>
        )}
        {hint && <span className="text-muted-foreground">{hint}</span>}
      </div>
    </Card>
  );
}
