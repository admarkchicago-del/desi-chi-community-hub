import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

/**
 * Sticky bottom action bar for admin forms. Place at the end of a form so the
 * Save button is always visible regardless of scroll position. Pair with
 * keyboard shortcut (Cmd/Ctrl+S) at the page level.
 */
export function StickyFormFooter({
  onSave,
  onCancel,
  saving,
  dirty = true,
  saveLabel = "Save changes",
  cancelLabel = "Cancel",
  hint,
  extra,
}: {
  onSave: () => void;
  onCancel?: () => void;
  saving?: boolean;
  dirty?: boolean;
  saveLabel?: string;
  cancelLabel?: string;
  hint?: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <div className="sticky bottom-0 -mx-6 mt-6 px-6 py-3 bg-card/95 backdrop-blur border-t border-border flex items-center gap-3 z-20">
      <div className="text-xs text-muted-foreground flex-1 truncate">
        {dirty ? hint || "You have unsaved changes." : "All changes saved."}
      </div>
      {extra}
      {onCancel && (
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={saving}>{cancelLabel}</Button>
      )}
      <Button size="sm" onClick={onSave} disabled={saving || !dirty} className="gap-1.5">
        {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {saveLabel}
      </Button>
    </div>
  );
}
