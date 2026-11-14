import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import StatusBadge from "@/components/admin/StatusBadge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  FileText, Globe, Plug, CheckCircle2, AlertTriangle, Upload, RefreshCw, Download,
  ClipboardPaste, PencilLine, Sparkles,
} from "lucide-react";
import CsvImportWizard from "@/components/admin/CsvImportWizard";
import { toast } from "sonner";

type Job = {
  id: string; module: string; source: string; status: string;
  total_rows: number | null; processed_rows: number | null; error_rows: number | null;
  errors: any; error_report: any; mapping: any;
  created_at: string; created_by: string | null;
};

type ManualLink = { module: string; label: string; to: string };
const MANUAL_LINKS: ManualLink[] = [
  { module: "Businesses", label: "Add a business", to: "/admin/directory" },
  { module: "Events", label: "Add an event", to: "/admin/events" },
  { module: "Deals", label: "Add a deal", to: "/admin/deals" },
  { module: "Jobs", label: "Add a job", to: "/admin/jobs" },
  { module: "Marketplace", label: "Add a listing", to: "/admin/marketplace" },
  { module: "News", label: "Add an article", to: "/admin/news" },
  { module: "Videos / Reels", label: "Add a video", to: "/admin/reels" },
  { module: "Sponsors", label: "Add a sponsor", to: "/admin/sponsors" },
];

export default function AdminUploads() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("import_jobs").select("*").order("created_at", { ascending: false }).limit(100);
    const rows = ((data as any[]) || []) as Job[];
    setJobs(rows);
    const ids = Array.from(new Set(rows.map((r) => r.created_by).filter(Boolean))) as string[];
    if (ids.length) {
      const { data: profs } = await (supabase.from("profiles") as any).select("user_id, display_name").in("user_id", ids);
      const map: Record<string, string> = {};
      ((profs as any[]) || []).forEach((p) => { map[p.user_id] = p.display_name || ""; });
      setProfiles(map);
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const stats = useMemo(() => {
    const totalImports = jobs.length;
    const totalRows = jobs.reduce((s, j) => s + (j.processed_rows || 0), 0);
    const totalErrors = jobs.reduce((s, j) => s + (j.error_rows || 0), 0);
    const failedJobs = jobs.filter((j) => ["failed", "completed_with_errors"].includes(j.status)).length;
    return { totalImports, totalRows, totalErrors, failedJobs };
  }, [jobs]);

  const byModule = useMemo(() => {
    const m = new Map<string, { rows: number; errors: number; runs: number }>();
    jobs.forEach((j) => {
      const cur = m.get(j.module) || { rows: 0, errors: 0, runs: 0 };
      cur.rows += j.processed_rows || 0;
      cur.errors += j.error_rows || 0;
      cur.runs += 1;
      m.set(j.module, cur);
    });
    return Array.from(m.entries()).sort((a, b) => b[1].rows - a[1].rows);
  }, [jobs]);

  const downloadErrors = (j: Job) => {
    const errs = Array.isArray(j.error_report) ? j.error_report
      : Array.isArray(j.errors) ? j.errors
      : (j.errors?.rows || j.error_report?.rows || []);
    if (!errs.length) { toast.info("No error rows attached to this job"); return; }
    const headers = Array.from(new Set(errs.flatMap((e: any) => Object.keys(e)))) as string[];
    const csv = [headers.join(","), ...errs.map((e: any) =>
      headers.map((h: string) => JSON.stringify(e[h] ?? "")).join(",")
    )].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `import-errors-${j.id}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const columns: Column<Job>[] = [
    {
      key: "name", label: "Import",
      render: (r) => (
        <div className="min-w-0">
          <div className="font-medium truncate">{r.mapping?.name || r.mapping?.file_name || `${r.module} import`}</div>
          <div className="text-[11px] text-muted-foreground uppercase tracking-wider">{r.source || "csv"}</div>
        </div>
      ),
    },
    { key: "module", label: "Module", render: (r) => <span className="font-medium">{r.module}</span> },
    {
      key: "created_by", label: "Uploaded by",
      render: (r) => <span className="text-xs text-muted-foreground">{r.created_by ? (profiles[r.created_by] || "—") : "system"}</span>,
    },
    { key: "total_rows", label: "Records", render: (r) => <span className="font-mono tabular-nums">{r.total_rows ?? "—"}</span> },
    { key: "processed_rows", label: "Successful", render: (r) => <span className="font-mono tabular-nums text-emerald-600">{r.processed_rows ?? 0}</span> },
    {
      key: "duplicates", label: "Duplicates",
      render: (r) => <span className="font-mono tabular-nums text-amber-600">{r.mapping?.duplicates ?? 0}</span>,
    },
    {
      key: "error_rows", label: "Failed",
      render: (r) => {
        const errs = r.error_rows || 0;
        const rate = r.total_rows ? ((errs / r.total_rows) * 100).toFixed(0) : "0";
        return errs > 0
          ? <span className="font-mono tabular-nums text-rose-600">{errs} <span className="text-[10px] text-muted-foreground">({rate}%)</span></span>
          : <span className="text-muted-foreground">0</span>;
      },
    },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "created_at", label: "Run at", render: (r) => new Date(r.created_at).toLocaleString() },
  ];

  const kpis = [
    { label: "Imports run", value: stats.totalImports, icon: Upload, tint: "text-muted-foreground" },
    { label: "Rows inserted", value: stats.totalRows.toLocaleString(), icon: CheckCircle2, tint: "text-emerald-600" },
    { label: "Error rows", value: stats.totalErrors.toLocaleString(), icon: AlertTriangle, tint: stats.totalErrors > 0 ? "text-rose-600" : "text-muted-foreground" },
    { label: "Jobs with errors", value: stats.failedJobs, icon: AlertTriangle, tint: stats.failedJobs > 0 ? "text-amber-600" : "text-muted-foreground" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Data Upload Center</h1>
          <p className="text-sm text-muted-foreground">Bulk import listings, events, news, contacts, and more — with row-level validation, duplicate detection, and downloadable error reports.</p>
        </div>
        <Button size="sm" variant="ghost" onClick={load}><RefreshCw className="h-4 w-4" /> Refresh</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((k) => (
          <Card key={k.label} className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{k.label}</div>
              <k.icon className={`h-4 w-4 ${k.tint}`} />
            </div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums">{k.value}</div>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="csv">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="manual"><PencilLine className="h-4 w-4" /> Manual entry</TabsTrigger>
          <TabsTrigger value="csv"><FileText className="h-4 w-4" /> CSV upload</TabsTrigger>
          <TabsTrigger value="paste"><ClipboardPaste className="h-4 w-4" /> Bulk paste</TabsTrigger>
          <TabsTrigger value="wp"><Globe className="h-4 w-4" /> WordPress</TabsTrigger>
          <TabsTrigger value="api"><Plug className="h-4 w-4" /> API</TabsTrigger>
          <TabsTrigger value="auto"><Sparkles className="h-4 w-4" /> Automation</TabsTrigger>
        </TabsList>

        <TabsContent value="manual" className="mt-4">
          <Card className="p-6 space-y-4">
            <div>
              <div className="font-medium text-foreground">Manual entry</div>
              <p className="text-sm text-muted-foreground mt-1">For one-off records, jump straight into the relevant module and use its create form.</p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {MANUAL_LINKS.map((l) => (
                <Button asChild key={l.module} size="sm" variant="outline" className="justify-start h-auto py-2">
                  <Link to={l.to}>
                    <div className="text-left">
                      <div className="text-xs uppercase tracking-wider text-muted-foreground">{l.module}</div>
                      <div className="text-sm">{l.label}</div>
                    </div>
                  </Link>
                </Button>
              ))}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="csv" className="mt-4">
          <CsvImportWizard onDone={load} inputMode="file" />
        </TabsContent>

        <TabsContent value="paste" className="mt-4">
          <CsvImportWizard onDone={load} inputMode="paste" />
        </TabsContent>

        <TabsContent value="wp" className="mt-4">
          <Card className="p-6 text-sm text-muted-foreground">
            <div className="font-medium text-foreground mb-1">WordPress XML import</div>
            Point at a WP export URL with admin credentials and we'll map posts, terms, and media into news + categories. Coming soon — for now, export WP content to CSV and use the CSV tab.
          </Card>
        </TabsContent>
        <TabsContent value="api" className="mt-4">
          <Card className="p-6 text-sm text-muted-foreground">
            <div className="font-medium text-foreground mb-1">External API import</div>
            Schedule webhooks, Google Sheets sync, and periodic feeds (e.g. Eventbrite, Meetup). Coming soon.
          </Card>
        </TabsContent>
        <TabsContent value="auto" className="mt-4">
          <Card className="p-6 text-sm text-muted-foreground">
            <div className="font-medium text-foreground mb-1">Automation</div>
            Recurring pulls, scheduled reconciliations, and event-triggered imports (new business claim → enrich, news RSS → draft article). Coming soon.
          </Card>
        </TabsContent>
      </Tabs>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-4 lg:col-span-1">
          <div className="text-xs uppercase tracking-wider text-muted-foreground mb-3">Per-module totals</div>
          {byModule.length === 0 ? (
            <div className="text-xs text-muted-foreground py-4 text-center">No imports yet.</div>
          ) : (
            <ul className="space-y-2 text-sm">
              {byModule.map(([mod, v]) => {
                const rate = v.rows + v.errors > 0 ? Math.round((v.errors / (v.rows + v.errors)) * 100) : 0;
                return (
                  <li key={mod} className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{mod}</span>
                    <span className="text-xs text-muted-foreground">
                      <span className="text-emerald-600 font-mono">{v.rows.toLocaleString()}</span>
                      {v.errors > 0 && <> · <span className="text-rose-600 font-mono">{v.errors}</span> err ({rate}%)</>}
                      <span className="ml-2 text-muted-foreground">{v.runs} run{v.runs !== 1 ? "s" : ""}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="lg:col-span-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">Import logs</h2>
          <AdminDataTable
            rows={jobs} columns={columns} loading={loading}
            searchKeys={["module", "source", "status"] as any}
            empty="No imports yet — upload your first CSV above."
            actions={(r) => (
              <Button size="sm" variant="ghost" disabled={!(r.error_rows && r.error_rows > 0)} onClick={() => downloadErrors(r)} title="Download error report">
                <Download className="h-4 w-4" />
              </Button>
            )}
          />
        </div>
      </div>
    </div>
  );
}
