import { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Make the header stick to the top of the scroll container */
  sticky?: boolean;
  className?: string;
};

/**
 * Standard admin page header with title, description, and action slot.
 * Use on every admin edit/list page for consistent layout.
 */
export default function AdminPageHeader({
  title,
  description,
  actions,
  sticky = false,
  className,
}: Props) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 mb-4 border-b border-border",
        sticky && "sticky top-0 z-20 -mx-6 px-6 pt-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-foreground truncate">{title}</h1>
        {description && (
          <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
