import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";
import { Plus, Shield, ShieldCheck, Trash2, UserCog, Search } from "lucide-react";
import {
  ALL_ACTIONS, ALL_RESOURCES, PERMISSIONS, ROLE_DESCRIPTIONS, ROLE_LABELS,
  STAFF_ROLES, type Action, type Resource,
} from "@/lib/admin/permissions";

const ROLES = [
  "super_admin", "admin", "editor", "moderator", "sales_admin", "content_manager",
  "contributor", "business_owner", "event_organizer", "employer", "advertiser",
] as const;
type Role = (typeof ROLES)[number];

type UserRow = {
  id: string; // user_id
  display_name: string;
  avatar_url?: string | null;
  roles: Role[];
  created_at: string;
};

const roleColor: Record<Role, string> = {
  super_admin: "bg-rose-600/10 text-rose-700 dark:text-rose-300 border-rose-600/30",
  admin: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20",
  editor: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
  moderator: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
  sales_admin: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
  content_manager: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20",
  contributor: "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/20",
  business_owner: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
  event_organizer: "bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/20",
  employer: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/20",
  advertiser: "bg-pink-500/10 text-pink-700 dark:text-pink-300 border-pink-500/20",
};

export default function AdminUsers() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "staff" | Role>("all");
  const [open, setOpen] = useState(false);
  const [newUserId, setNewUserId] = useState("");
  const [newRole, setNewRole] = useState<Role>("editor");
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [{ data: roles }, { data: profs }] = await Promise.all([
      supabase.from("user_roles").select("user_id, role, created_at").limit(2000),
      supabase.from("profiles").select("user_id, display_name, avatar_url, created_at").limit(2000),
    ]);
    const profMap = new Map(((profs as any[]) || []).map((p) => [p.user_id, p]));
    const byUser = new Map<string, UserRow>();
    ((roles as any[]) || []).forEach((r) => {
      const p = profMap.get(r.user_id);
      const cur = byUser.get(r.user_id) || {
        id: r.user_id,
        display_name: p?.display_name || r.user_id.slice(0, 8),
        avatar_url: p?.avatar_url,
        roles: [],
        created_at: p?.created_at || r.created_at,
      };
      if (!cur.roles.includes(r.role)) cur.roles.push(r.role);
      byUser.set(r.user_id, cur);
    });
    // Include profiles with no roles
    ((profs as any[]) || []).forEach((p) => {
      if (!byUser.has(p.user_id)) {
        byUser.set(p.user_id, {
          id: p.user_id, display_name: p.display_name || p.user_id.slice(0, 8),
          avatar_url: p.avatar_url, roles: [], created_at: p.created_at,
        });
      }
    });
    setUsers(Array.from(byUser.values()).sort((a, b) => (b.roles.length - a.roles.length) || a.display_name.localeCompare(b.display_name)));
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const toggleRole = async (u: UserRow, role: Role, on: boolean) => {
    setBusyUid(u.id);
    try {
      if (on) {
        const { error } = await supabase.from("user_roles").insert({ user_id: u.id, role } as any);
        if (error) throw error;
        await logAudit({ action: "role_granted", module: "users", record_table: "user_roles", record_id: u.id, diff: { role } });
        toast.success(`Granted ${role} to ${u.display_name}`);
      } else {
        const { error } = await supabase.from("user_roles").delete().eq("user_id", u.id).eq("role", role);
        if (error) throw error;
        await logAudit({ action: "role_revoked", module: "users", record_table: "user_roles", record_id: u.id, diff: { role } });
        toast.success(`Revoked ${role} from ${u.display_name}`);
      }
      setUsers((prev) => prev.map((x) => x.id === u.id ? { ...x, roles: on ? [...x.roles, role] : x.roles.filter((r) => r !== role) } : x));
    } catch (e: any) {
      toast.error(e.message || "Failed");
    } finally { setBusyUid(null); }
  };

  const revokeAll = async (u: UserRow) => {
    if (!u.roles.length) return;
    if (!confirm(`Revoke all roles from ${u.display_name}?`)) return;
    const { error } = await supabase.from("user_roles").delete().eq("user_id", u.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: "all_roles_revoked", module: "users", record_table: "user_roles", record_id: u.id, diff: { roles: u.roles } });
    setUsers((prev) => prev.map((x) => x.id === u.id ? { ...x, roles: [] } : x));
    toast.success("All roles revoked");
  };

  const grantNew = async () => {
    const uid = newUserId.trim();
    if (!uid) return toast.error("User ID required");
    const { error } = await supabase.from("user_roles").insert({ user_id: uid, role: newRole } as any);
    if (error) return toast.error(error.message);
    await logAudit({ action: "role_granted", module: "users", record_table: "user_roles", record_id: uid, diff: { role: newRole } });
    toast.success("Role granted"); setOpen(false); setNewUserId(""); load();
  };

  const filtered = useMemo(() => {
    if (filter === "all") return users;
    if (filter === "staff") return users.filter((u) => u.roles.some((r) => STAFF_ROLES.includes(r as any)));
    return users.filter((u) => u.roles.includes(filter as Role));
  }, [users, filter]);

  const summary = useMemo(() => {
    const c: Record<string, number> = { total: users.length, all: users.length, staff: 0 };
    ROLES.forEach((r) => (c[r] = 0));
    users.forEach((u) => {
      if (u.roles.some((r) => STAFF_ROLES.includes(r as any))) c.staff += 1;
      u.roles.forEach((r) => (c[r] = (c[r] || 0) + 1));
    });
    return c;
  }, [users]);

  const columns: Column<UserRow>[] = [
    {
      key: "display_name", label: "User",
      render: (u) => (
        <div className="flex items-center gap-2">
          {u.avatar_url
            ? <img src={u.avatar_url} alt="" className="h-8 w-8 rounded-full object-cover" />
            : <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold uppercase">{u.display_name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</div>}
          <div className="min-w-0">
            <div className="font-medium truncate">{u.display_name}</div>
            <div className="text-[10px] text-muted-foreground font-mono truncate">{u.id}</div>
          </div>
        </div>
      ),
    },
    {
      key: "roles", label: "Roles",
      render: (u) => u.roles.length === 0
        ? <span className="text-xs text-muted-foreground italic">No roles</span>
        : (
          <div className="flex flex-wrap gap-1">
            {u.roles.map((r) => (
              <span key={r} className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border ${roleColor[r]}`}>{r}</span>
            ))}
          </div>
        ),
    },
    { key: "created_at", label: "Joined", render: (u) => u.created_at ? new Date(u.created_at).toLocaleDateString() : "—" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Users & Roles</h1>
          <p className="text-sm text-muted-foreground">Toggle staff roles inline — every change is audited.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button variant="hero" size="sm"><Plus className="h-4 w-4" /> Grant by UUID</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Grant role to user</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label className="text-xs">User ID (UUID from auth.users)</Label><Input value={newUserId} onChange={(e) => setNewUserId(e.target.value)} className="mt-1 font-mono text-xs" /></div>
              <div>
                <Label className="text-xs">Role</Label>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {ROLES.map((r) => (
                    <button key={r} type="button" onClick={() => setNewRole(r)}
                      className={`text-[10px] uppercase tracking-wider px-2 py-1 rounded border ${newRole === r ? "border-primary bg-primary/10" : "border-border bg-muted/40"}`}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="hero" onClick={grantNew}>Grant</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {[{ k: "all", label: "All" }, { k: "staff", label: "Staff" }, ...ROLES.map((r) => ({ k: r, label: r }))].map((f) => (
          <Card key={f.k} onClick={() => setFilter(f.k as any)}
            className={`p-3 cursor-pointer transition ${filter === f.k ? "ring-2 ring-primary" : "hover:bg-muted/40"}`}>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">{f.label}</div>
            <div className="text-lg font-semibold tabular-nums">{summary[f.k as any] || 0}</div>
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <div className="flex items-center gap-2 mb-3">
          <Shield className="h-4 w-4 text-muted-foreground" />
          <div className="text-sm font-semibold">Permission matrix</div>
          <span className="text-xs text-muted-foreground">— live from <code>src/lib/admin/permissions.ts</code></span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/40 uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="text-left px-3 py-2 font-semibold sticky left-0 bg-muted/40">Resource / Action</th>
                {ROLES.map((r) => (
                  <th key={r} className="px-2 py-2 font-semibold whitespace-nowrap" title={ROLE_DESCRIPTIONS[r as any] || ""}>
                    {ROLE_LABELS[r as any] || r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ALL_RESOURCES.flatMap((res) =>
                ALL_ACTIONS.map((act) => {
                  const cells = ROLES.map((r) => !!PERMISSIONS[r as any]?.[res]?.includes(act));
                  if (!cells.some(Boolean)) return null;
                  return (
                    <tr key={`${res}:${act}`} className="border-t border-border">
                      <td className="px-3 py-1.5 font-medium sticky left-0 bg-background">
                        <span className="text-muted-foreground">{res}</span>
                        <span className="mx-1 text-muted-foreground/50">·</span>
                        <span>{act.replace(/_/g, " ")}</span>
                      </td>
                      {cells.map((v, i) => (
                        <td key={i} className="px-2 py-1.5 text-center">
                          {v
                            ? <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 inline" />
                            : <span className="text-muted-foreground/40">—</span>}
                        </td>
                      ))}
                    </tr>
                  );
                })
              ).filter(Boolean)}
            </tbody>
          </table>
        </div>
      </Card>

      <AdminDataTable
        rows={filtered} columns={columns} loading={loading}
        searchKeys={["display_name", "id"] as any}
        empty="No users match this filter."
        actions={(u) => (
          <div className="flex justify-end gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="ghost" disabled={busyUid === u.id}>
                  <UserCog className="h-4 w-4" /> Roles
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Toggle roles</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {ROLES.map((r) => (
                  <DropdownMenuCheckboxItem
                    key={r} checked={u.roles.includes(r)}
                    onCheckedChange={(checked) => toggleRole(u, r, !!checked)}
                  >
                    <span className={`text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border mr-2 ${roleColor[r]}`}>{r}</span>
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {u.roles.length > 0 && (
              <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => revokeAll(u)} title="Revoke all roles">
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
      />

      <Card className="p-3 text-xs text-muted-foreground flex items-center gap-2">
        <Search className="h-3.5 w-3.5" />
        Tip: search above by name or paste a user UUID. Toggle multiple roles at once from the row menu.
      </Card>
    </div>
  );
}
