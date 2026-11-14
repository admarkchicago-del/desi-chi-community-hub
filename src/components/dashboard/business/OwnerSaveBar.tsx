import { Button } from "@/components/ui/button";
import { Loader2, Check, AlertTriangle } from "lucide-react";
import type { SaveState } from "@/lib/directory/ownerSave";

export default function OwnerSaveBar({
  state,
  dirty,
  onSave,
  onReset,
  errorText,
}: {
  state: SaveState;
  dirty: boolean;
  onSave: () => void;
  onReset?: () => void;
  errorText?: string | null;
}) {
  return (
    <div className="sticky bottom-0 -mx-4 sm:mx-0 mt-4 border-t bg-background/95 backdrop-blur px-4 py-3 flex flex-wrap items-center gap-3 sm:rounded-b-xl">
      <div className="text-xs text-muted-foreground flex items-center gap-1.5 min-h-5">
        {state === "saving" && (<><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving…</>)}
        {state === "saved" && !dirty && (<><Check className="h-3.5 w-3.5 text-emerald-600" /> Saved</>)}
        {state === "error" && (<span className="flex items-center gap-1.5 text-destructive"><AlertTriangle className="h-3.5 w-3.5" />{errorText || "Save failed"}</span>)}
        {state === "idle" && dirty && "Unsaved changes"}
      </div>
      <div className="ml-auto flex gap-2">
        {onReset && (
          <Button type="button" variant="ghost" size="sm" onClick={onReset} disabled={!dirty || state === "saving"}>
            Discard
          </Button>
        )}
        <Button type="button" size="sm" onClick={onSave} disabled={!dirty || state === "saving"}>
          {state === "saving" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save changes"}
        </Button>
      </div>
    </div>
  );
}
