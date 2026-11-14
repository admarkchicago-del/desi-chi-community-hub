import { useEffect, useRef, useState, KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { Check, X, Pencil, Loader2 } from "lucide-react";
import { toast } from "sonner";

/**
 * Inline-editable cell for use inside AdminDataTable column renderers.
 * Click to edit, Enter to save, Esc to cancel. Stays keyboard-friendly:
 * focus is trapped to the input while editing and returns to the trigger
 * on cancel.
 *
 * Usage:
 *   render: (row) => (
 *     <InlineEdit
 *       value={row.title}
 *       onSave={async (v) => updateRow(row.id, { title: v })}
 *     />
 *   )
 */
export function InlineEdit({
  value,
  onSave,
  placeholder,
  type = "text",
  display,
  disabled,
}: {
  value: string | number | null | undefined;
  onSave: (next: string) => Promise<void> | void;
  placeholder?: string;
  type?: "text" | "number" | "email" | "url";
  display?: (v: string | number | null | undefined) => string;
  disabled?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value ?? ""));
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (!editing) setDraft(String(value ?? "")); }, [value, editing]);
  useEffect(() => { if (editing) inputRef.current?.focus(); inputRef.current?.select(); }, [editing]);

  const commit = async () => {
    if (saving) return;
    if (draft === String(value ?? "")) { setEditing(false); triggerRef.current?.focus(); return; }
    setSaving(true);
    try {
      await onSave(draft);
      setEditing(false);
      triggerRef.current?.focus();
    } catch (e: any) {
      toast.error(e?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => { setDraft(String(value ?? "")); setEditing(false); triggerRef.current?.focus(); };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") { e.preventDefault(); commit(); }
    if (e.key === "Escape") { e.preventDefault(); cancel(); }
  };

  if (editing) {
    return (
      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        <Input
          ref={inputRef}
          type={type}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          onBlur={commit}
          placeholder={placeholder}
          className="h-7 text-sm py-1 px-2"
          disabled={saving}
        />
        <button onClick={commit} className="text-emerald-600 p-0.5 hover:bg-emerald-500/10 rounded" title="Save (Enter)">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
        </button>
        <button onClick={cancel} className="text-muted-foreground p-0.5 hover:bg-muted rounded" title="Cancel (Esc)">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  const shown = display ? display(value) : (value == null || value === "" ? <span className="text-muted-foreground italic">{placeholder || "—"}</span> : String(value));
  return (
    <button
      ref={triggerRef}
      type="button"
      disabled={disabled}
      onClick={(e) => { e.stopPropagation(); setEditing(true); }}
      className="group inline-flex items-center gap-1.5 text-left hover:bg-muted/60 rounded px-1 -mx-1 py-0.5 max-w-full"
      title="Click to edit"
    >
      <span className="truncate">{shown}</span>
      <Pencil className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 shrink-0" />
    </button>
  );
}
