import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuCheckboxItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Filter, X, Calendar as CalendarIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";

export type FilterOption = { label: string; value: string; count?: number };

export type FilterDef =
  | { kind: "multi"; key: string; label: string; options: FilterOption[] }
  | { kind: "date"; key: string; label: string }
  | { kind: "toggle"; key: string; label: string };

export type FilterValue = Record<string, string[] | { from?: string; to?: string } | boolean>;

export function FilterBar({
  filters, value, onChange, extra,
}: {
  filters: FilterDef[];
  value: FilterValue;
  onChange: (v: FilterValue) => void;
  extra?: ReactNode;
}) {
  const activeCount = Object.entries(value).reduce((n, [, v]) => {
    if (Array.isArray(v)) return n + v.length;
    if (typeof v === "boolean") return n + (v ? 1 : 0);
    if (v && typeof v === "object" && (v.from || v.to)) return n + 1;
    return n;
  }, 0);

  const update = (k: string, v: any) => onChange({ ...value, [k]: v });
  const reset = () => onChange({});

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Filter className="h-4 w-4 text-muted-foreground" />
      {filters.map((f) => {
        if (f.kind === "multi") {
          const sel = (value[f.key] as string[] | undefined) ?? [];
          return (
            <DropdownMenu key={f.key}>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" className="h-8 gap-1.5">
                  {f.label}
                  {sel.length > 0 && <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">{sel.length}</Badge>}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52">
                <DropdownMenuLabel className="text-xs">{f.label}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {f.options.map((o) => (
                  <DropdownMenuCheckboxItem
                    key={o.value}
                    checked={sel.includes(o.value)}
                    onCheckedChange={(v) => {
                      const next = v ? [...sel, o.value] : sel.filter((x) => x !== o.value);
                      update(f.key, next);
                    }}
                  >
                    <span className="flex-1">{o.label}</span>
                    {o.count != null && <span className="text-xs text-muted-foreground ml-2">{o.count}</span>}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        }
        if (f.kind === "date") {
          const v = (value[f.key] as { from?: string; to?: string } | undefined) ?? {};
          const has = v.from || v.to;
          return (
            <Popover key={f.key}>
              <PopoverTrigger asChild>
                <Button size="sm" variant="outline" className="h-8 gap-1.5">
                  <CalendarIcon className="h-3.5 w-3.5" />
                  {f.label}
                  {has && <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">•</Badge>}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-64 p-3 space-y-2">
                <div className="text-xs font-medium">{f.label}</div>
                <label className="block text-xs text-muted-foreground">From
                  <Input type="date" value={v.from ?? ""} onChange={(e) => update(f.key, { ...v, from: e.target.value })} className="h-8 mt-1" />
                </label>
                <label className="block text-xs text-muted-foreground">To
                  <Input type="date" value={v.to ?? ""} onChange={(e) => update(f.key, { ...v, to: e.target.value })} className="h-8 mt-1" />
                </label>
                {has && <Button size="sm" variant="ghost" className="w-full h-7" onClick={() => update(f.key, {})}>Clear</Button>}
              </PopoverContent>
            </Popover>
          );
        }
        const on = !!value[f.key];
        return (
          <Button
            key={f.key}
            size="sm"
            variant={on ? "default" : "outline"}
            className="h-8"
            onClick={() => update(f.key, !on)}
          >
            {f.label}
          </Button>
        );
      })}
      {activeCount > 0 && (
        <Button size="sm" variant="ghost" className="h-8 gap-1 text-xs" onClick={reset}>
          <X className="h-3 w-3" /> Clear ({activeCount})
        </Button>
      )}
      {extra}
    </div>
  );
}

/** Apply filter values to a row set. Provide field accessors per filter key. */
export function applyFilters<T>(
  rows: T[],
  value: FilterValue,
  accessors: Record<string, (row: T) => any>,
): T[] {
  return rows.filter((row) => {
    for (const [k, v] of Object.entries(value)) {
      const acc = accessors[k];
      if (!acc) continue;
      const cell = acc(row);
      if (Array.isArray(v)) {
        if (v.length === 0) continue;
        if (!v.includes(String(cell))) return false;
      } else if (typeof v === "boolean") {
        if (v && !cell) return false;
      } else if (v && typeof v === "object") {
        const t = cell ? new Date(cell).getTime() : null;
        if (v.from && (!t || t < new Date(v.from).getTime())) return false;
        if (v.to && (!t || t > new Date(v.to).getTime() + 86400000)) return false;
      }
    }
    return true;
  });
}
