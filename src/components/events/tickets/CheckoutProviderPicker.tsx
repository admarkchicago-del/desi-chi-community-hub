import { CreditCard, Wallet, Square as SquareIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export type CheckoutProvider = "stripe" | "paypal" | "square";

interface Props {
  selected: CheckoutProvider;
  onSelect: (p: CheckoutProvider) => void;
}

const providers: { id: CheckoutProvider; name: string; icon: any; tagline: string }[] = [
  { id: "stripe", name: "Stripe", icon: CreditCard, tagline: "Cards, Apple Pay, Google Pay" },
  { id: "paypal", name: "PayPal", icon: Wallet, tagline: "PayPal balance or card" },
  { id: "square", name: "Square", icon: SquareIcon, tagline: "Cards via Square" },
];

export default function CheckoutProviderPicker({ selected, onSelect }: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {providers.map((p) => {
        const Icon = p.icon;
        const isSelected = selected === p.id;
        return (
          <Button
            key={p.id}
            type="button"
            variant={isSelected ? "default" : "outline"}
            onClick={() => onSelect(p.id)}
            className="h-auto flex-col items-start gap-1 py-4 px-4 text-left"
          >
            <div className="flex items-center gap-2 w-full">
              <Icon className="h-5 w-5" />
              <span className="font-semibold">{p.name}</span>
            </div>
            <span className={`text-xs ${isSelected ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
              {p.tagline}
            </span>
          </Button>
        );
      })}
    </div>
  );
}
