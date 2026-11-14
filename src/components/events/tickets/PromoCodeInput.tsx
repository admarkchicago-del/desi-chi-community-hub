import { useState } from "react";
import { Tag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export interface AppliedPromo {
  id: string;
  code: string;
  kind: "percent" | "fixed";
  amount: number;
}

interface Props {
  eventId: string;
  applied: AppliedPromo | null;
  onApply: (p: AppliedPromo | null) => void;
}

export default function PromoCodeInput({ eventId, applied, onApply }: Props) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleApply = async () => {
    if (!code.trim()) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("event_promo_codes")
        .select("*")
        .eq("event_id", eventId)
        .ilike("code", code.trim())
        .eq("is_active", true)
        .maybeSingle();
      if (error || !data) {
        toast.error("Invalid promo code");
        return;
      }
      if (data.expires_at && new Date(data.expires_at) < new Date()) {
        toast.error("Promo code expired");
        return;
      }
      if (data.max_uses && data.uses_count >= data.max_uses) {
        toast.error("Promo code limit reached");
        return;
      }
      onApply({ id: data.id, code: data.code, kind: data.kind as any, amount: data.amount });
      toast.success(`Promo "${data.code}" applied`);
    } finally {
      setLoading(false);
    }
  };

  if (applied) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
        <div className="flex items-center gap-2 text-sm">
          <Tag className="h-4 w-4 text-emerald-600" />
          <span className="font-semibold">{applied.code}</span>
          <span className="text-muted-foreground">
            {applied.kind === "percent" ? `${applied.amount}% off` : `$${(applied.amount / 100).toFixed(0)} off`}
          </span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => onApply(null)}>
          <X className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <Input
        placeholder="Promo code"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleApply()}
      />
      <Button type="button" variant="outline" onClick={handleApply} disabled={loading || !code.trim()}>
        Apply
      </Button>
    </div>
  );
}
