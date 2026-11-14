import { ShieldCheck, BadgeCheck, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type Badge = "none" | "verified_seller" | "verified_business" | "trusted_member";

const map = {
  verified_seller: { icon: ShieldCheck, label: "Verified Seller", cls: "bg-success/10 text-success border-success/20" },
  verified_business: { icon: BadgeCheck, label: "Verified Business", cls: "bg-primary/10 text-primary border-primary/20" },
  trusted_member: { icon: Sparkles, label: "Trusted Member", cls: "bg-accent/10 text-accent border-accent/20" },
} as const;

export default function SellerBadge({ badge, className }: { badge: Badge; className?: string }) {
  if (badge === "none") return null;
  const cfg = map[badge];
  const Icon = cfg.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold", cfg.cls, className)}>
      <Icon className="h-3 w-3" /> {cfg.label}
    </span>
  );
}
