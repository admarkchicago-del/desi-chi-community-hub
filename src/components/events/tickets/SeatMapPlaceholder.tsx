import { Armchair, Lock } from "lucide-react";

export default function SeatMapPlaceholder() {
  return (
    <div className="rounded-2xl border border-dashed bg-muted/30 p-6 text-center">
      <div className="mx-auto h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
        <Armchair className="h-6 w-6 text-muted-foreground" />
      </div>
      <h3 className="font-semibold">Reserved seating</h3>
      <p className="text-sm text-muted-foreground mt-1">
        Interactive seat maps with sections, rows, and per-seat pricing.
      </p>
      <div className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Lock className="h-3 w-3" />
        Advanced feature — activate later
      </div>
    </div>
  );
}
