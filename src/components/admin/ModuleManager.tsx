import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import StatusBadge from "@/components/admin/StatusBadge";
import RecordDrawer from "@/components/admin/RecordDrawer";
import NotesPanel from "@/components/admin/NotesPanel";
import AssignmentPanel from "@/components/admin/AssignmentPanel";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";
import { Star, Trash2, ExternalLink, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import type { BulkAction } from "@/components/admin/AdminDataTable";

export type QualityIssue = { label: string; severity?: "warn" | "error" };

export type ModuleConfig = {
  table: string;
  module: string;
  title: string;
  description?: string;
  selectFields: string;
  orderBy?: { column: string; ascending?: boolean };
  searchKeys?: string[];
  statuses?: string[];
  titleKey?: string;
  publicPath?: (row: any) => string | null;
  featureColumn?: string;
  /** Override the direct status write (e.g. modules whose status is staff-RPC controlled) */
  setStatusOverride?: (row: any, status: string) => Promise<void>;
  /** Override the direct feature-flag write (e.g. commercially-owned featured placement) */
  toggleFeatureOverride?: (row: any, next: boolean) => Promise<void>;
  extraColumns?: Column<any>[];
  /** Detail fields shown in the right-side drawer */
  detailFields?: { label: string; render: (row: any) => any }[];
  /** Returns a list of quality issues for the row (missing required fields, etc.) */
  qualityChecks?: (row: any) => QualityIssue[];
  /** Extra bulk actions for the table. Receive selected rows and a reload callback. */
  bulkActions?: (reload: () => Promise<void>) => BulkAction<any>[];
  /** Extra header actions rendered next to the status filter */
  headerActions?: ReactNode;
};

export default function ModuleManager({ config }: { config: ModuleConfig }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [drawerRow, setDrawerRow] = useState<any | null>(null);

  const load = async () => {
    setLoading(true);
    let q: any = supabase.from(config.table as any).select(config.selectFields);
    if (filter !== "all") q = q.eq("status", filter);
    if (config.orderBy) q = q.order(config.orderBy.column, { ascending: config.orderBy.ascending ?? false });
    const { data, error } = await q.limit(500);
    if (error) toast.error(error.message);
    setRows((data as any[]) || []);
    setLoading(false);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filter]);

  const setStatus = async (row: any, status: string) => {
    if (config.setStatusOverride) {
      try {
        await config.setStatusOverride(row, status);
      } catch (e: any) {
        return toast.error(e?.message || "Update failed");
      }
    } else {
      const { error } = await supabase.from(config.table as any).update({ status } as any).eq("id", row.id);
      if (error) return toast.error(error.message);
      await logAudit({ action: `status:${status}`, module: config.module, record_table: config.table, record_id: row.id, diff: { status } });
    }
    toast.success("Updated");
    setRows((rs) => rs.map((r) => r.id === row.id ? { ...r, status } : r));
    setDrawerRow((r: any) => r && r.id === row.id ? { ...r, status } : r);
  };

  const toggleFeature = async (row: any) => {
    if (!config.featureColumn) return;
    const next = !row[config.featureColumn];
    if (config.toggleFeatureOverride) {
      try {
        await config.toggleFeatureOverride(row, next);
      } catch (e: any) {
        return toast.error(e?.message || "Update failed");
      }
    } else {
      const { error } = await supabase.from(config.table as any).update({ [config.featureColumn]: next } as any).eq("id", row.id);
      if (error) return toast.error(error.message);
      await logAudit({ action: next ? "featured" : "unfeatured", module: config.module, record_table: config.table, record_id: row.id });
    }
    toast.success(next ? "Featured" : "Unfeatured");
    setRows((rs) => rs.map((r) => r.id === row.id ? { ...r, [config.featureColumn!]: next } : r));
    setDrawerRow((r: any) => r && r.id === row.id ? { ...r, [config.featureColumn!]: next } : r);
  };


  const remove = async (row: any) => {
    if (!confirm("Delete this record? This cannot be undone.")) return;
    const { error } = await supabase.from(config.table as any).delete().eq("id", row.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: "deleted", module: config.module, record_table: config.table, record_id: row.id });
    toast.success("Deleted");
    setRows((r) => r.filter((x) => x.id !== row.id));
    setDrawerRow(null);
  };

  const titleKey = config.titleKey || "title";

  const qualityCell = (r: any) => {
    if (!config.qualityChecks) return null;
    const issues = config.qualityChecks(r);
    if (!issues.length) return <span className="text-xs text-emerald-600">✓</span>;
    return (
      <div className="flex items-center gap-1" title={issues.map((i) => i.label).join(" · ")}>
        <AlertTriangle className={`h-3.5 w-3.5 ${issues.some((i) => i.severity === "error") ? "text-rose-500" : "text-amber-500"}`} />
        <span className="text-xs text-muted-foreground">{issues.length}</span>
      </div>
    );
  };

  const baseColumns: Column<any>[] = [
    { key: titleKey, label: "Title", render: (r) => <span className="font-medium">{r[titleKey] || r.name || r.id.slice(0, 8)}</span> },
    ...(config.extraColumns || []),
    ...(config.qualityChecks ? [{ key: "_quality", label: "Quality", sortable: false, render: qualityCell }] : []),
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "created_at", label: "Created", render: (r) => r.created_at ? new Date(r.created_at).toLocaleDateString() : "—" },
  ];

  const drawerFields = drawerRow
    ? (config.detailFields || [
        { label: "ID", render: (r: any) => <code className="text-xs">{r.id.slice(0, 8)}</code> },
        { label: "Created", render: (r: any) => r.created_at ? new Date(r.created_at).toLocaleString() : "—" },
      ]).map((f) => ({ label: f.label, value: f.render(drawerRow) }))
    : [];

  const issues = drawerRow && config.qualityChecks ? config.qualityChecks(drawerRow) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{config.title}</h1>
          {config.description && <p className="text-sm text-muted-foreground">{config.description}</p>}
        </div>
        <div className="flex items-center gap-2">
          {config.headerActions}
          {config.statuses && (
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {config.statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      <AdminDataTable
        rows={rows}
        columns={baseColumns}
        loading={loading}
        searchKeys={(config.searchKeys || [titleKey]) as any}
        exportName={config.module}
        bulkActions={config.bulkActions ? config.bulkActions(load) : undefined}
        onRowClick={(r) => setDrawerRow(r)}
        actions={(r) => (
          <div className="flex justify-end gap-1">
            {config.publicPath && config.publicPath(r) && (
              <Button asChild size="sm" variant="ghost" title="View public page">
                <Link to={config.publicPath(r)!} target="_blank"><ExternalLink className="h-4 w-4" /></Link>
              </Button>
            )}
            {config.featureColumn && (
              <Button size="sm" variant="ghost" onClick={() => toggleFeature(r)} title="Toggle featured">
                <Star className={`h-4 w-4 ${r[config.featureColumn] ? "fill-amber-400 text-amber-500" : ""}`} />
              </Button>
            )}
            {config.statuses && (
              <Select value={r.status || ""} onValueChange={(v) => setStatus(r, v)}>
                <SelectTrigger className="h-8 w-32"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  {config.statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => remove(r)} title="Delete"><Trash2 className="h-4 w-4" /></Button>
          </div>
        )}
      />

      <RecordDrawer
        open={!!drawerRow}
        onOpenChange={(v) => !v && setDrawerRow(null)}
        title={drawerRow ? (drawerRow[titleKey] || drawerRow.name || drawerRow.id.slice(0, 8)) : ""}
        subtitle={config.title}
        status={drawerRow?.status}
        fields={drawerFields}
        actions={
          drawerRow && (
            <>
              {config.publicPath && config.publicPath(drawerRow) && (
                <Button asChild size="sm" variant="outline">
                  <Link to={config.publicPath(drawerRow)!} target="_blank"><ExternalLink className="h-3.5 w-3.5" /> View public</Link>
                </Button>
              )}
              {config.featureColumn && (
                <Button size="sm" variant="outline" onClick={() => toggleFeature(drawerRow)}>
                  <Star className={`h-3.5 w-3.5 ${drawerRow[config.featureColumn] ? "fill-amber-400 text-amber-500" : ""}`} />
                  {drawerRow[config.featureColumn] ? "Unfeature" : "Feature"}
                </Button>
              )}
              {config.statuses && (
                <Select value={drawerRow.status || ""} onValueChange={(v) => setStatus(drawerRow, v)}>
                  <SelectTrigger className="h-8 w-40"><SelectValue placeholder="Set status" /></SelectTrigger>
                  <SelectContent>{config.statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              )}
              <Button size="sm" variant="outline" className="text-rose-600 ml-auto" onClick={() => remove(drawerRow)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </>
          )
        }
        footer={
          drawerRow && (
            <div className="space-y-4">
              {issues.length > 0 && (
                <div className="rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" /> Quality issues ({issues.length})
                  </div>
                  <ul className="text-xs text-amber-800 dark:text-amber-200 list-disc pl-5 space-y-0.5">
                    {issues.map((i, idx) => <li key={idx}>{i.label}</li>)}
                  </ul>
                </div>
              )}
              <AssignmentPanel recordTable={config.table} recordId={drawerRow.id} />
              <NotesPanel recordTable={config.table} recordId={drawerRow.id} />
            </div>
          )
        }
      />
    </div>
  );
}
