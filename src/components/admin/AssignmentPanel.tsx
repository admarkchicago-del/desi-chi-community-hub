import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { UserCheck, UserX, Loader2 } from "lucide-react";

export type WorkflowStatus =
  | "to_review" | "in_progress" | "waiting_on_client"
  | "ready_to_publish" | "published" | "needs_follow_up";
export type Priority = "low" | "normal" | "high" | "urgent";

const WORKFLOW: WorkflowStatus[] = [
  "to_review", "in_progress", "waiting_on_client", "ready_to_publish", "published", "needs_follow_up",
];
const PRIORITIES: Priority[] = ["low", "normal", "high", "urgent"];

type Assignment = {
  id: string;
  assignee_id: string | null;
  workflow_status: WorkflowStatus;
  priority: Priority;
  due_at: string | null;
};

type Staff = { user_id: string; display_name: string | null };

let staffCache: Promise<Staff[]> | null = null;
async function fetchStaff(): Promise<Staff[]> {
  if (staffCache) return staffCache;
  staffCache = (async () => {
    const { data: roles } = await supabase
      .from("user_roles")
      .select("user_id, role")
      .in("role", ["admin", "editor", "moderator", "sales_admin"] as any);
    const ids = Array.from(new Set((roles || []).map((r: any) => r.user_id)));
    if (ids.length === 0) return [];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, display_name")
      .in("user_id", ids);
    const byId = new Map<string, Staff>();
    ids.forEach((id) => byId.set(id, { user_id: id, display_name: null }));
    (profiles || []).forEach((p: any) => byId.set(p.user_id, { user_id: p.user_id, display_name: p.display_name }));
    return Array.from(byId.values()).sort((a, b) =>
      (a.display_name || "").localeCompare(b.display_name || ""));
  })();
  return staffCache;
}

export default function AssignmentPanel({
  recordTable, recordId, onChange,
}: { recordTable: string; recordId: string; onChange?: (a: Assignment | null) => void }) {
  const { user } = useAuth();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [a, setA] = useState<Assignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetchStaff().then(setStaff); }, []);

  const load = async () => {
    setLoading(true);
    const { data } = await (supabase.from("admin_assignments" as any) as any)
      .select("id, assignee_id, workflow_status, priority, due_at")
      .eq("record_table", recordTable).eq("record_id", recordId).maybeSingle();
    setA((data as Assignment) || null);
    setLoading(false);
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [recordTable, recordId]);

  const upsert = async (patch: Partial<Assignment>) => {
    if (!user) return;
    setSaving(true);
    const payload: any = {
      record_table: recordTable, record_id: recordId,
      assignee_id: a?.assignee_id ?? null,
      workflow_status: a?.workflow_status ?? "to_review",
      priority: a?.priority ?? "normal",
      due_at: a?.due_at ?? null,
      ...patch,
      last_touched_by: user.id, last_touched_at: new Date().toISOString(),
    };
    const { data, error } = await (supabase.from("admin_assignments" as any) as any)
      .upsert(payload, { onConflict: "record_table,record_id" })
      .select("id, assignee_id, workflow_status, priority, due_at").single();
    setSaving(false);
    if (error) return toast.error(error.message);
    setA(data as Assignment);
    onChange?.(data as Assignment);
  };

  const clearAssignment = async () => {
    if (!a) return;
    setSaving(true);
    const { error } = await (supabase.from("admin_assignments" as any) as any).delete().eq("id", a.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    setA(null); onChange?.(null); toast.success("Assignment cleared");
  };

  const meAssigned = a?.assignee_id && user?.id === a.assignee_id;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Assignment & workflow</div>
        {loading && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Label className="text-xs">Assignee</Label>
          <div className="mt-1 flex items-center gap-2">
            <Select
              value={a?.assignee_id ?? "__none"}
              onValueChange={(v) => upsert({ assignee_id: v === "__none" ? null : v })}
              disabled={saving}
            >
              <SelectTrigger className="h-9 flex-1"><SelectValue placeholder="Unassigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">Unassigned</SelectItem>
                {staff.map((s) => (
                  <SelectItem key={s.user_id} value={s.user_id}>
                    {s.display_name || s.user_id.slice(0, 8)}
                    {user?.id === s.user_id && " (me)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!meAssigned && user && (
              <Button size="sm" variant="outline" onClick={() => upsert({ assignee_id: user.id })} disabled={saving} title="Assign to me">
                <UserCheck className="h-3.5 w-3.5" /> Me
              </Button>
            )}
            {a && (
              <Button size="sm" variant="ghost" onClick={clearAssignment} disabled={saving} title="Clear">
                <UserX className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        <div>
          <Label className="text-xs">Workflow</Label>
          <Select value={a?.workflow_status ?? "to_review"} onValueChange={(v) => upsert({ workflow_status: v as WorkflowStatus })} disabled={saving}>
            <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>{WORKFLOW.map((w) => <SelectItem key={w} value={w}>{w.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Priority</Label>
          <Select value={a?.priority ?? "normal"} onValueChange={(v) => upsert({ priority: v as Priority })} disabled={saving}>
            <SelectTrigger className="h-9 mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="col-span-2">
          <Label className="text-xs">Due date</Label>
          <Input
            type="datetime-local" className="h-9 mt-1"
            value={a?.due_at ? new Date(a.due_at).toISOString().slice(0, 16) : ""}
            onChange={(e) => upsert({ due_at: e.target.value ? new Date(e.target.value).toISOString() : null })}
            disabled={saving}
          />
        </div>
      </div>
    </div>
  );
}

export function priorityClass(p?: Priority | string | null) {
  switch (p) {
    case "urgent": return "text-rose-600 bg-rose-50 dark:bg-rose-950/30 border-rose-200";
    case "high": return "text-amber-700 bg-amber-50 dark:bg-amber-950/30 border-amber-200";
    case "low": return "text-slate-500 bg-slate-50 dark:bg-slate-900/30 border-slate-200";
    default: return "text-blue-700 bg-blue-50 dark:bg-blue-950/30 border-blue-200";
  }
}
