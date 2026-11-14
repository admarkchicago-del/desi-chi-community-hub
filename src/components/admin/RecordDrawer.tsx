import { ReactNode } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import StatusBadge from "./StatusBadge";

export type DrawerField = { label: string; value: ReactNode };

export default function RecordDrawer({
  open, onOpenChange, title, subtitle, status, fields, actions, footer,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  subtitle?: string;
  status?: string;
  fields?: DrawerField[];
  actions?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <SheetTitle className="truncate">{title}</SheetTitle>
              {subtitle && <SheetDescription className="truncate">{subtitle}</SheetDescription>}
            </div>
            {status && <StatusBadge status={status} />}
          </div>
          {actions && <div className="flex flex-wrap gap-2 pt-3">{actions}</div>}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {fields && fields.length > 0 && (
            <dl className="grid grid-cols-3 gap-x-4 gap-y-3 text-sm">
              {fields.map((f, i) => (
                <div key={i} className="contents">
                  <dt className="col-span-1 text-xs uppercase tracking-wider text-muted-foreground pt-0.5">{f.label}</dt>
                  <dd className="col-span-2 break-words">{f.value ?? <span className="text-muted-foreground">—</span>}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {footer && (
          <>
            <Separator />
            <div className="px-6 py-4">{footer}</div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
