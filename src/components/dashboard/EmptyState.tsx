import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Inbox } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface Props {
  icon?: LucideIcon;
  title: string;
  description?: string;
  ctaLabel?: string;
  ctaHref?: string;
  onCta?: () => void;
}

export default function EmptyState({ icon: Icon = Inbox, title, description, ctaLabel, ctaHref, onCta }: Props) {
  return (
    <div className="border border-dashed border-border rounded-xl p-10 text-center bg-muted/30">
      <div className="mx-auto h-12 w-12 rounded-full bg-background border border-border flex items-center justify-center mb-3">
        <Icon className="h-5 w-5 text-muted-foreground" />
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {description && <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">{description}</p>}
      {ctaLabel && (ctaHref || onCta) && (
        <div className="mt-4">
          {ctaHref
            ? <Button asChild><Link to={ctaHref}>{ctaLabel}</Link></Button>
            : <Button onClick={onCta}>{ctaLabel}</Button>}
        </div>
      )}
    </div>
  );
}
