import { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/**
 * Lightweight form field wrappers for admin forms.
 * Pair with zod schemas — pass the parsed `errors` object from `safeParse`.
 */

export function Field({
  label, hint, error, required, children, className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs font-medium">
        {label}{required && <span className="text-destructive ml-0.5">*</span>}
      </Label>
      {children}
      {error ? (
        <div className="text-[11px] text-destructive">{error}</div>
      ) : hint ? (
        <div className="text-[11px] text-muted-foreground">{hint}</div>
      ) : null}
    </div>
  );
}

export function TextField(props: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; error?: string; required?: boolean; hint?: ReactNode;
  type?: string; maxLength?: number; disabled?: boolean;
}) {
  const { label, value, onChange, error, required, hint, ...rest } = props;
  return (
    <Field label={label} error={error} required={required} hint={hint}>
      <Input value={value ?? ""} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} {...rest} />
    </Field>
  );
}

export function TextareaField(props: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; error?: string; required?: boolean; rows?: number;
  maxLength?: number; hint?: ReactNode;
}) {
  const { label, value, onChange, error, required, hint, ...rest } = props;
  return (
    <Field label={label} error={error} required={required} hint={hint}>
      <Textarea value={value ?? ""} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} {...rest} />
    </Field>
  );
}

/** Convert a zod safeParse error to a flat { fieldName: message } map. */
export function flattenZodErrors(err: any): Record<string, string> {
  const out: Record<string, string> = {};
  const issues = err?.issues || err?.errors || [];
  for (const i of issues) {
    const path = (i.path || []).join(".");
    if (path && !out[path]) out[path] = i.message;
  }
  return out;
}
