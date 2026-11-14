import { createContext, useCallback, useContext, useState, ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertTriangle } from "lucide-react";

type ConfirmOptions = {
  /** Action name e.g. "Delete listings", "Reject events". */
  title?: string;
  /** Optional extra context shown under the title. */
  description?: ReactNode;
  /** Number of records affected — rendered as "This will affect N record(s)." */
  count?: number;
  /** Show a red irreversible-warning banner inside the dialog. */
  irreversible?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Visually treat the confirm button as destructive (red). */
  destructive?: boolean;
};

type Ctx = (opts: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Ctx | null>(null);

/**
 * Reusable confirmation prompt. Wrap admin tree with <ConfirmProvider>
 * and call useConfirm() anywhere. Always use this for delete / archive /
 * reject / bulk actions instead of window.confirm.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const [resolver, setResolver] = useState<((v: boolean) => void) | null>(null);

  const confirm = useCallback<Ctx>((o) => {
    setOpts(o);
    return new Promise<boolean>((resolve) => setResolver(() => resolve));
  }, []);

  const close = (value: boolean) => {
    resolver?.(value);
    setResolver(null);
    setOpts(null);
  };

  const isDestructive = opts?.destructive ?? opts?.irreversible ?? false;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AlertDialog open={!!opts} onOpenChange={(v) => !v && close(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{opts?.title || "Are you sure?"}</AlertDialogTitle>
            {(opts?.description || opts?.count != null) && (
              <AlertDialogDescription className="space-y-1.5">
                {opts?.count != null && (
                  <span className="block">
                    This will affect <strong className="text-foreground">{opts.count}</strong>{" "}
                    record{opts.count === 1 ? "" : "s"}.
                  </span>
                )}
                {opts?.description && <span className="block">{opts.description}</span>}
              </AlertDialogDescription>
            )}
          </AlertDialogHeader>
          {opts?.irreversible && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>This action cannot be undone.</div>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => close(false)}>{opts?.cancelLabel || "Cancel"}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => close(true)}
              className={isDestructive ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}
            >
              {opts?.confirmLabel || "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return ctx;
}
