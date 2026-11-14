import { cn } from "@/lib/utils";

type Variant = "featured" | "hot" | "urgent" | "new" | "sponsored";

const styles: Record<Variant, string> = {
  featured: "bg-accent/10 text-accent border-accent/20",
  hot: "bg-primary/10 text-primary border-primary/20",
  urgent: "bg-destructive/10 text-destructive border-destructive/20",
  new: "bg-success/10 text-success border-success/20",
  sponsored: "bg-secondary/10 text-secondary border-secondary/20",
};

const Badge = ({ variant = "featured", children, className }: { variant?: Variant; children: React.ReactNode; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide", styles[variant], className)}>
    {children}
  </span>
);

export default Badge;
