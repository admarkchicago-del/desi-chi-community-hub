import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Card } from "@/components/ui/card";

export default function AdminAudit() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [module, setModule] = useState<string>("all");
  const [action, setAction] = useState<string>("all");
  const [drawer, setDrawer] = useState<any | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data } = await supabase.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(1000);
      setRows((data as any[]) || []); setLoading(false);
    })();
  }, []);

  const modules = useMemo(() => Array.from(new Set(rows.map((r) => r.module).filter(Boolean))), [rows]);
  const actions = useMemo(() => Array.from(new Set(rows.map((r) => r.action).filter(Boolean))), [rows]);
  const filtered = useMemo(
    () => rows.filter((r) => (module === "all" || r.module === module) && (action === "all" || r.action === action)),
    [rows, module, action]
  );

  const columns: Column<any>[] = [
    { key: "created_at", label: "When", render: (r) => new Date(r.created_at).toLocaleString() },
    { key: "module", label: "Module" },
    { key: "action", label: "Action", render: (r) => <span className="font-medium">{r.action}</span> },
    { key: "record_table", label: "Table" },
    { key: "record_id", label: "Record", render: (r) => <code className="text-xs">{r.record_id?.slice(0, 8) || "—"}</code> },
    { key: "actor_id", label: "Actor", render: (r) => <code className="text-xs">{r.actor_id?.slice(0, 8) || "—"}</code> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Audit Log</h1>
        <p className="text-sm text-muted-foreground">All admin actions across modules.</p>
      </div>

      <Card className="p-3 flex flex-wrap gap-3">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Module</div>
          <Select value={module} onValueChange={setModule}>
            <SelectTrigger className="w-48 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All modules</SelectItem>
              {modules.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Action</div>
          <Select value={action} onValueChange={setAction}>
            <SelectTrigger className="w-48 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All actions</SelectItem>
              {actions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="ml-auto self-end text-xs text-muted-foreground">{filtered.length} entries</div>
      </Card>

      <AdminDataTable rows={filtered} columns={columns} loading={loading}
        searchKeys={["module", "action", "record_table"] as any} empty="No audit entries yet."
        actions={(r) => <Button size="sm" variant="ghost" onClick={() => setDrawer(r)}>View</Button>}
      />

      <Sheet open={!!drawer} onOpenChange={(o) => !o && setDrawer(null)}>
        <SheetContent className="w-[480px] sm:max-w-md overflow-y-auto">
          <SheetHeader><SheetTitle>Audit entry</SheetTitle></SheetHeader>
          {drawer && (
            <div className="mt-4 space-y-3 text-sm">
              <div><div className="text-xs text-muted-foreground">When</div>{new Date(drawer.created_at).toLocaleString()}</div>
              <div><div className="text-xs text-muted-foreground">Module / Action</div>{drawer.module} · {drawer.action}</div>
              <div><div className="text-xs text-muted-foreground">Table</div>{drawer.record_table}</div>
              <div><div className="text-xs text-muted-foreground">Record</div><code className="text-xs">{drawer.record_id || "—"}</code></div>
              <div><div className="text-xs text-muted-foreground">Actor</div><code className="text-xs">{drawer.actor_id || "—"}</code></div>
              <div>
                <div className="text-xs text-muted-foreground mb-1">Diff</div>
                <pre className="text-[11px] bg-muted/40 rounded-lg p-3 overflow-x-auto max-h-80">{JSON.stringify(drawer.diff ?? {}, null, 2)}</pre>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
