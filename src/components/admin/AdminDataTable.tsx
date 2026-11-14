import { ReactNode, useState, useMemo, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuCheckboxItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Loader2, Search, Columns3, Download, ArrowUp, ArrowDown, ChevronsUpDown } from "lucide-react";
import { FilterBar, FilterDef, FilterValue, applyFilters } from "./FilterBar";

export type Column<T> = {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  className?: string;
  /** Allow user to sort by this column (uses raw row[key] value). Default true for top-level keys. */
  sortable?: boolean;
  /** Allow user to hide this column. Default true. */
  hideable?: boolean;
};

export type BulkAction<T> = {
  label: string;
  icon?: ReactNode;
  variant?: "default" | "destructive" | "outline" | "ghost" | "secondary";
  run: (rows: T[]) => Promise<void> | void;
};

function toCsvValue(v: any): string {
  if (v == null) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function AdminDataTable<T extends { id: string }>({
  rows, columns, loading, searchKeys, actions, empty = "No records yet.", pageSize = 25,
  bulkActions, getRowKey, onRowClick, exportName = "export", emptyState,
  filters, filterAccessors, persistKey,
}: {
  rows: T[];
  columns: Column<T>[];
  loading?: boolean;
  searchKeys?: (keyof T)[];
  actions?: (row: T) => ReactNode;
  empty?: string | ReactNode;
  emptyState?: {
    title: string;
    description?: ReactNode;
    actions?: { label: string; onClick: () => void; variant?: "default" | "outline" | "secondary" }[];
  };
  pageSize?: number;
  bulkActions?: BulkAction<T>[];
  getRowKey?: (row: T) => string;
  onRowClick?: (row: T) => void;
  exportName?: string;
  /** Filter chips rendered above the table. */
  filters?: FilterDef[];
  /** Accessor for each filter key — extracts the value from a row to compare. */
  filterAccessors?: Record<string, (row: T) => any>;
  /** localStorage key — persists search/sort/filter/column visibility per table. */
  persistKey?: string;
}) {
  const storageKey = persistKey ? `admin.table.${persistKey}` : null;
  const initial = (() => {
    if (!storageKey) return null;
    try { return JSON.parse(localStorage.getItem(storageKey) || "null"); } catch { return null; }
  })();
  const [q, setQ] = useState<string>(initial?.q ?? "");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hidden, setHidden] = useState<Set<string>>(new Set(initial?.hidden ?? []));
  const [sortKey, setSortKey] = useState<string | null>(initial?.sortKey ?? null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">(initial?.sortDir ?? "asc");
  const [filterValue, setFilterValue] = useState<FilterValue>(initial?.filterValue ?? {});

  useEffect(() => {
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        q, hidden: Array.from(hidden), sortKey, sortDir, filterValue,
      }));
    } catch { /* ignore quota */ }
  }, [storageKey, q, hidden, sortKey, sortDir, filterValue]);
  const keyOf = (r: T) => (getRowKey ? getRowKey(r) : r.id);

  const filtered = useMemo(() => {
    let out = rows;
    if (q.trim() && searchKeys?.length) {
      const needle = q.toLowerCase();
      out = out.filter((r) => searchKeys.some((k) => String((r as any)[k] ?? "").toLowerCase().includes(needle)));
    }
    if (filters && filterAccessors && Object.keys(filterValue).length) {
      out = applyFilters(out, filterValue, filterAccessors);
    }
    if (sortKey) {
      const dir = sortDir === "asc" ? 1 : -1;
      out = [...out].sort((a: any, b: any) => {
        const av = a[sortKey]; const bv = b[sortKey];
        if (av == null && bv == null) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        if (av < bv) return -1 * dir;
        if (av > bv) return 1 * dir;
        return 0;
      });
    }
    return out;
  }, [rows, q, searchKeys, sortKey, sortDir, filters, filterAccessors, filterValue]);

  const pageRows = filtered.slice(page * pageSize, page * pageSize + pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  useEffect(() => {
    setSelected((prev) => {
      const ids = new Set(rows.map(keyOf));
      const next = new Set<string>();
      prev.forEach((id) => ids.has(id) && next.add(id));
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  const visibleColumns = columns.filter((c) => !hidden.has(c.key));
  const pageKeys = pageRows.map(keyOf);
  const allChecked = pageKeys.length > 0 && pageKeys.every((k) => selected.has(k));
  const someChecked = pageKeys.some((k) => selected.has(k));

  const toggleAll = (v: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      pageKeys.forEach((k) => v ? next.add(k) : next.delete(k));
      return next;
    });
  };
  const toggleOne = (k: string, v: boolean) => {
    setSelected((prev) => { const n = new Set(prev); v ? n.add(k) : n.delete(k); return n; });
  };
  const selectedRows = useMemo(() => rows.filter((r) => selected.has(keyOf(r))), [rows, selected]);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => d === "asc" ? "desc" : "asc");
    } else { setSortKey(key); setSortDir("asc"); }
  };

  const exportCsv = () => {
    const rowsToExport = selected.size > 0 ? selectedRows : filtered;
    const cols = visibleColumns;
    const header = cols.map((c) => c.label).join(",");
    const body = rowsToExport.map((r) => cols.map((c) => toCsvValue((r as any)[c.key])).join(",")).join("\n");
    const blob = new Blob([header + "\n" + body], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${exportName}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      {filters && filters.length > 0 && (
        <FilterBar filters={filters} value={filterValue} onChange={(v) => { setFilterValue(v); setPage(0); }} />
      )}
      <div className="flex items-center gap-2 flex-wrap">
        {searchKeys && searchKeys.length > 0 && (
          <div className="relative max-w-sm flex-1 min-w-[200px]">
            <Search className="h-4 w-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Search…" className="pl-8 h-9" />
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          {bulkActions && selected.size > 0 && (
            <div className="flex items-center gap-2 bg-muted/40 rounded-md px-2 py-1">
              <span className="text-xs text-muted-foreground">{selected.size} selected</span>
              {bulkActions.map((a) => (
                <Button key={a.label} size="sm" variant={a.variant || "outline"}
                  onClick={async () => { await a.run(selectedRows); setSelected(new Set()); }}>
                  {a.icon}{a.label}
                </Button>
              ))}
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
            </div>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline" className="gap-1.5"><Columns3 className="h-4 w-4" /> Columns</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="text-xs">Visible columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {columns.map((c) => (
                <DropdownMenuCheckboxItem
                  key={c.key}
                  checked={!hidden.has(c.key)}
                  disabled={c.hideable === false}
                  onCheckedChange={(v) => setHidden((prev) => {
                    const n = new Set(prev); v ? n.delete(c.key) : n.add(c.key); return n;
                  })}
                >
                  {c.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" variant="outline" onClick={exportCsv} className="gap-1.5">
            <Download className="h-4 w-4" /> Export
          </Button>
        </div>
      </div>
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        {loading ? (
          <div className="overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {bulkActions && <th className="px-3 py-2.5 w-10"></th>}
                  {visibleColumns.map((c) => (
                    <th key={c.key} className={`text-left px-4 py-2.5 font-semibold ${c.className || ""}`}>{c.label}</th>
                  ))}
                  {actions && <th className="px-4 py-2.5 w-32"></th>}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-t border-border">
                    {bulkActions && <td className="px-3 py-3"><div className="h-4 w-4 rounded bg-muted animate-pulse" /></td>}
                    {visibleColumns.map((c) => (
                      <td key={c.key} className="px-4 py-3">
                        <div className="h-3.5 rounded bg-muted animate-pulse" style={{ width: `${40 + ((i * 13 + c.key.length * 7) % 50)}%` }} />
                      </td>
                    ))}
                    {actions && <td className="px-4 py-3"><div className="h-4 w-16 rounded bg-muted animate-pulse ml-auto" /></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : filtered.length === 0 ? (
          emptyState ? (
            <div className="p-10 text-center">
              <div className="text-sm font-medium">{emptyState.title}</div>
              {emptyState.description && (
                <div className="text-xs text-muted-foreground mt-1 max-w-md mx-auto leading-relaxed">{emptyState.description}</div>
              )}
              {emptyState.actions && emptyState.actions.length > 0 && (
                <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
                  {emptyState.actions.map((a, i) => (
                    <Button key={i} size="sm" variant={a.variant || (i === 0 ? "default" : "outline")} onClick={a.onClick}>
                      {a.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="p-10 text-center text-sm text-muted-foreground">{empty}</div>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  {bulkActions && (
                    <th className="px-3 py-2.5 w-10">
                      <Checkbox checked={allChecked ? true : someChecked ? "indeterminate" : false} onCheckedChange={(v) => toggleAll(!!v)} />
                    </th>
                  )}
                  {visibleColumns.map((c) => {
                    const sortable = c.sortable !== false;
                    const active = sortKey === c.key;
                    return (
                      <th key={c.key} className={`text-left px-4 py-2.5 font-semibold ${c.className || ""}`}>
                        {sortable ? (
                          <button onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 hover:text-foreground">
                            {c.label}
                            {active ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ChevronsUpDown className="h-3 w-3 opacity-40" />}
                          </button>
                        ) : c.label}
                      </th>
                    );
                  })}
                  {actions && <th className="px-4 py-2.5 w-32"></th>}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => {
                  const k = keyOf(r);
                  const clickable = !!onRowClick;
                  return (
                    <tr
                      key={k}
                      className={`border-t border-border hover:bg-muted/30 ${clickable ? "cursor-pointer" : ""}`}
                      onClick={(e) => {
                        if (!clickable) return;
                        const tgt = e.target as HTMLElement;
                        if (tgt.closest("button,a,input,[role=checkbox],[role=menuitem]")) return;
                        onRowClick!(r);
                      }}
                    >
                      {bulkActions && (
                        <td className="px-3 py-3 align-top">
                          <Checkbox checked={selected.has(k)} onCheckedChange={(v) => toggleOne(k, !!v)} />
                        </td>
                      )}
                      {visibleColumns.map((c) => (
                        <td key={c.key} className={`px-4 py-3 align-top ${c.className || ""}`}>
                          {c.render ? c.render(r) : (((r as any)[c.key] ?? "—") as ReactNode)}
                        </td>
                      ))}
                      {actions && <td className="px-4 py-3 text-right whitespace-nowrap">{actions(r)}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{filtered.length} record{filtered.length === 1 ? "" : "s"}</span>
          <div className="flex items-center gap-2">
            <span>Page {page + 1} of {totalPages}</span>
            <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Prev</Button>
            <Button size="sm" variant="outline" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
