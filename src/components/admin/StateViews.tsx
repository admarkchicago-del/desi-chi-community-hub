import { ReactNode } from "react";
import { Loader2, Inbox, AlertCircle, CheckCircle2, RefreshCw, WifiOff, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/* --------------------------------- Loading -------------------------------- */

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="p-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  );
}

/* ---------------------------------- Empty --------------------------------- */

export type EmptyAction = { label: string; onClick: () => void; variant?: "default" | "outline" | "secondary" };

/**
 * Useful empty state: short title, an explanation of what to do next,
 * and one or more action buttons. Always prefer this over plain
 * "No records found" — give the admin somewhere to go.
 */
export function EmptyState({
  title,
  description,
  icon,
  actions,
  /** Single-action shortcut. */
  action,
}: {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: EmptyAction[];
  action?: EmptyAction;
}) {
  const allActions = action ? [action, ...(actions || [])] : actions || [];
  return (
    <Card className="p-10 text-center">
      <div className="mx-auto mb-3 h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
        {icon || <Inbox className="h-5 w-5" />}
      </div>
      <div className="text-sm font-medium">{title}</div>
      {description && (
        <div className="text-xs text-muted-foreground mt-1 max-w-md mx-auto leading-relaxed">{description}</div>
      )}
      {allActions.length > 0 && (
        <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
          {allActions.map((a, i) => (
            <Button key={i} size="sm" variant={a.variant || (i === 0 ? "default" : "outline")} onClick={a.onClick}>
              {a.label}
            </Button>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ---------------------------------- Error --------------------------------- */

/**
 * Useful error state. Shows what went wrong, suggests next steps, and
 * surfaces a retry button when the action is safe to repeat.
 */
export function ErrorState({
  title = "Something went wrong",
  message,
  nextSteps,
  onRetry,
  retryLabel = "Try again",
  /** Optional extra action e.g. "Contact support". */
  secondaryAction,
  variant = "default",
}: {
  title?: string;
  message?: string;
  nextSteps?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  secondaryAction?: { label: string; onClick: () => void };
  variant?: "default" | "network" | "permission";
}) {
  const Icon = variant === "network" ? WifiOff : variant === "permission" ? Lock : AlertCircle;
  return (
    <Card className="p-8 text-center border-destructive/30 bg-destructive/5">
      <div className="mx-auto mb-3 h-10 w-10 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
        <Icon className="h-5 w-5" />
      </div>
      <div className="text-sm font-medium">{title}</div>
      {message && (
        <div className="text-xs text-muted-foreground mt-1 max-w-md mx-auto break-words leading-relaxed">{message}</div>
      )}
      {nextSteps && (
        <div className="text-xs text-muted-foreground mt-2 max-w-md mx-auto leading-relaxed">{nextSteps}</div>
      )}
      <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> {retryLabel}
          </Button>
        )}
        {secondaryAction && (
          <Button size="sm" variant="ghost" onClick={secondaryAction.onClick}>{secondaryAction.label}</Button>
        )}
      </div>
    </Card>
  );
}

/** Quick helper to extract a useful message + suggested next step from a Supabase/PostgREST error. */
export function parseError(err: unknown): { message: string; nextSteps?: string; canRetry: boolean } {
  if (!err) return { message: "Unknown error", canRetry: true };
  const e = err as any;
  const msg = e.message || String(err);
  const code = e.code || e.status;

  if (msg.toLowerCase().includes("failed to fetch") || msg.toLowerCase().includes("network")) {
    return { message: "Couldn't reach the server.", nextSteps: "Check your connection and try again.", canRetry: true };
  }
  if (code === "42501" || msg.includes("row-level security") || msg.includes("permission denied")) {
    return { message: "You don't have permission for this action.", nextSteps: "Ask an admin to grant you access, or sign in with a different account.", canRetry: false };
  }
  if (code === "23505" || msg.includes("duplicate key")) {
    return { message: "This record already exists.", nextSteps: "Edit the existing record instead of creating a new one.", canRetry: false };
  }
  if (code === "23503") {
    return { message: "Referenced record is missing.", nextSteps: "Make sure related records exist before saving.", canRetry: false };
  }
  if (code === "23502" || msg.includes("not-null")) {
    return { message: "A required field is missing.", nextSteps: "Fill in all required fields and try again.", canRetry: true };
  }
  return { message: msg, canRetry: true };
}

/* --------------------------------- Success -------------------------------- */

export function SuccessState({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <Card className="p-6 border-emerald-500/30 bg-emerald-500/5 flex items-start gap-3">
      <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
      <div>
        <div className="text-sm font-medium">{title}</div>
        {description && <div className="text-xs text-muted-foreground mt-0.5">{description}</div>}
      </div>
    </Card>
  );
}
