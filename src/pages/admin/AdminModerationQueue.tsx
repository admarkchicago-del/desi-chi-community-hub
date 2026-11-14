import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminDataTable, { Column, BulkAction } from "@/components/admin/AdminDataTable";
import StatusBadge from "@/components/admin/StatusBadge";
import RecordDrawer from "@/components/admin/RecordDrawer";
import NotesPanel from "@/components/admin/NotesPanel";
import AssignmentPanel, { priorityClass } from "@/components/admin/AssignmentPanel";
import ActivityTimeline from "@/components/admin/ActivityTimeline";
import Can from "@/components/admin/Can";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  Check, X, Flag, AlertTriangle, Copy as CopyIcon, UserCheck,
  Archive, Star, MessageSquareWarning, Ban, ExternalLink, Pencil, StickyNote,
} from "lucide-react";
import { toast } from "sonner";
import { logAudit } from "@/lib/admin/audit";
import { useAuth } from "@/hooks/useAuth";

type Module =
  | "businesses" | "events" | "jobs" | "deals" | "classifieds_listings"
  | "reels" | "videos" | "news_articles" | "reviews" | "reports";

type Row = {
  id: string;
  title?: string;
  name?: string;
  status?: string;
  created_at?: string;
  description?: string | null;
  submitter_id?: string | null;
  _mod: Module;
  _risk?: string[];
  _dup?: boolean;
  _meta?: string;            // human extra (rating, business name, reason)
  _parent?: { table: string; id: string } | null; // for reports — points to reported record
};

const MODULES: { value: Module | "all"; label: string }[] = [
  { value: "all", label: "All pending" },
  { value: "businesses", label: "Directory" },
  { value: "events", label: "Events" },
  { value: "jobs", label: "Jobs" },
  { value: "deals", label: "Deals" },
  { value: "classifieds_listings", label: "Marketplace" },
  { value: "reels", label: "Reels" },
  { value: "videos", label: "Videos" },
  { value: "news_articles", label: "News" },
  { value: "reviews", label: "Reviews" },
  { value: "reports", label: "Reported" },
];

const titleKey: Partial<Record<Module, string>> = {
  businesses: "name", events: "title", jobs: "title", deals: "title",
  classifieds_listings: "title", reels: "title", videos: "title", news_articles: "title",
};

const bodyKey: Partial<Record<Module, string>> = {
  businesses: "description", events: "description", jobs: "description", deals: "description",
  classifieds_listings: "description", reels: "caption", videos: "description", news_articles: "excerpt",
};

const SPAM = /\b(viagra|casino|crypto giveaway|porn|xxx|escort|free money|investment scheme)\b/i;
const SHORTENERS = /(bit\.ly|tinyurl|t\.co|goo\.gl|is\.gd)/i;

function computeRisk(text: string, createdAt?: string): string[] {
  const flags: string[] = [];
  if (SPAM.test(text)) flags.push("Spam keywords");
  if (SHORTENERS.test(text)) flags.push("URL shortener");
  if (!text || text.trim().length < 20) flags.push("Thin content");
  if (createdAt) {
    const ageM = (Date.now() - new Date(createdAt).getTime()) / 60000;
    if (ageM < 5) flags.push("Very fresh");
  }
  return flags;
}

const REPORT_TABLES: { table: string; parent: string; parentKey: string }[] = [
  { table: "deal_reports", parent: "deals", parentKey: "deal_id" },
  { table: "event_reports", parent: "events", parentKey: "event_id" },
  { table: "job_reports", parent: "jobs", parentKey: "job_id" },
  { table: "reel_reports", parent: "reels", parentKey: "reel_id" },
  { table: "video_reports", parent: "videos", parentKey: "video_id" },
];

async function fetchPending(mod: Module): Promise<Row[]> {
  if (mod === "news_articles") {
    const { data } = await supabase.from("news_articles")
      .select("id, title, excerpt, created_at, submitter_id")
      .is("published_at", null).order("created_at", { ascending: false }).limit(100);
    return ((data as any[]) || []).map((r) => ({
      id: r.id, title: r.title, description: r.excerpt, created_at: r.created_at,
      submitter_id: r.submitter_id, status: "draft", _mod: mod,
      _risk: computeRisk(`${r.title || ""} ${r.excerpt || ""}`, r.created_at),
    }));
  }
  if (mod === "reviews") {
    const { data } = await supabase.from("reviews")
      .select("id, title, body, rating, status, created_at, user_id, business_id")
      .eq("status", "pending").order("created_at", { ascending: false }).limit(100);
    return ((data as any[]) || []).map((r) => ({
      id: r.id, title: r.title || `${r.rating}★ review`, description: r.body,
      status: r.status, created_at: r.created_at, submitter_id: r.user_id,
      _mod: mod, _meta: `${r.rating}★`,
      _risk: computeRisk(`${r.title || ""} ${r.body || ""}`, r.created_at),
      _parent: { table: "businesses", id: r.business_id },
    }));
  }
  // Business ownership claims are handled by the dedicated verification
  // queue at /admin/claims — approving one grants control of a listing, so it
  // must go through the audited claim RPCs rather than a generic status flip.
  if (mod === "reports") {
    const all: Row[] = [];
    for (const rt of REPORT_TABLES) {
      const { data } = await (supabase.from(rt.table as any) as any)
        .select(`id, reason, details, created_at, user_id, ${rt.parentKey}`)
        .order("created_at", { ascending: false }).limit(50);
      (data as any[] || []).forEach((r) => all.push({
        id: r.id, title: r.reason, description: r.details, status: "reported",
        created_at: r.created_at, submitter_id: r.user_id, _mod: mod,
        _meta: rt.parent, _parent: { table: rt.parent, id: r[rt.parentKey] },
      }));
    }
    return all.sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  }
  // standard tables with status='pending'
  const tk = titleKey[mod]!;
  const bk = bodyKey[mod]!;
  const { data } = await supabase.from(mod as any)
    .select(`id, ${tk}, status, created_at, ${bk}, submitter_id`)
    .eq("status", "pending").order("created_at", { ascending: false }).limit(100);
  return ((data as any[]) || []).map((r) => ({
    id: r.id, title: r[tk], description: r[bk], status: r.status,
    created_at: r.created_at, submitter_id: r.submitter_id, _mod: mod,
    _risk: computeRisk(`${r[tk] || ""} ${r[bk] || ""}`, r.created_at),
  }));
}

function markDuplicates(rows: Row[]): Row[] {
  const seen = new Map<string, number>();
  rows.forEach((r) => {
    const key = `${r._mod}:${(r.title || "").toString().trim().toLowerCase()}`;
    if (!key.endsWith(":")) seen.set(key, (seen.get(key) || 0) + 1);
  });
  return rows.map((r) => {
    const key = `${r._mod}:${(r.title || "").toString().trim().toLowerCase()}`;
    return { ...r, _dup: (seen.get(key) || 0) > 1 };
  });
}

type AssignmentLite = { assignee_id: string | null; priority: string; workflow_status: string };

const STATUS_TABLES: Module[] = [
  "businesses", "events", "jobs", "deals", "classifieds_listings",
  "reels", "videos", "news_articles", "reviews",
];

export default function AdminModerationQueue() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Module | "all">("all");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [assignments, setAssignments] = useState<Record<string, AssignmentLite>>({});
  const [staff, setStaff] = useState<Record<string, string>>({});
  const [submitters, setSubmitters] = useState<Record<string, string>>({});
  const [drawerRow, setDrawerRow] = useState<Row | null>(null);
  const [riskOnly, setRiskOnly] = useState(false);
  const [reasonOpen, setReasonOpen] = useState<{ row: Row; action: string } | null>(null);
  const [reasonText, setReasonText] = useState("");

  const load = async () => {
    setLoading(true);
    const mods: Module[] = tab === "all"
      ? ["businesses", "events", "jobs", "deals", "classifieds_listings", "reels", "videos", "news_articles", "reviews", "reports"]
      : [tab];
    const results = await Promise.all(mods.map(fetchPending));
    const all = markDuplicates(results.flat().sort((a, b) => (b.created_at || "").localeCompare(a.created_at || "")));
    setRows(all);

    // assignments
    const byTable = new Map<string, string[]>();
    all.forEach((r) => {
      if (!byTable.has(r._mod)) byTable.set(r._mod, []);
      byTable.get(r._mod)!.push(r.id);
    });
    const assignMap: Record<string, AssignmentLite> = {};
    await Promise.all(Array.from(byTable.entries()).map(async ([table, ids]) => {
      const { data } = await (supabase.from("admin_assignments" as any) as any)
        .select("record_id, assignee_id, priority, workflow_status")
        .eq("record_table", table).in("record_id", ids);
      (data as any[] || []).forEach((a) => {
        assignMap[`${table}:${a.record_id}`] = { assignee_id: a.assignee_id, priority: a.priority, workflow_status: a.workflow_status };
      });
    }));
    setAssignments(assignMap);

    // resolve names
    const userIds = Array.from(new Set([
      ...Object.values(assignMap).map((a) => a.assignee_id).filter(Boolean) as string[],
      ...all.map((r) => r.submitter_id).filter(Boolean) as string[],
    ]));
    if (userIds.length) {
      const { data: profiles } = await supabase.from("profiles").select("user_id, display_name").in("user_id", userIds);
      const map: Record<string, string> = {};
      (profiles || []).forEach((p: any) => { map[p.user_id] = p.display_name || p.user_id.slice(0, 6); });
      setStaff(map); setSubmitters(map);
    }
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [tab]);

  const updateStatus = async (row: Row, status: string, reason?: string) => {
    if (row._mod === "reports") {
      // reports: just log + remove from local state
      await logAudit({ action: status, module: row._mod, record_table: row._mod, record_id: row.id, diff: { status, reason } });
      toast.success(`Report ${status}`);
      setRows((r) => r.filter((x) => !(x.id === row.id && x._mod === row._mod)));
      return;
    }
    if (!STATUS_TABLES.includes(row._mod)) return;
    let patch: any;
    if (row._mod === "news_articles" && status === "approved") patch = { published_at: new Date().toISOString() };
    else patch = { status };
    const { error } = await supabase.from(row._mod as any).update(patch).eq("id", row.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: status, module: row._mod, record_table: row._mod, record_id: row.id, diff: { ...patch, reason } });
    if (reason && row.submitter_id) {
      await (supabase.from("admin_notes" as any) as any).insert({
        record_table: row._mod, record_id: row.id,
        body: `[${status}] ${reason}`, author_id: user?.id ?? null, pinned: true,
      });
    }
    toast.success(`${row._mod} ${status}`);
    setRows((r) => r.filter((x) => !(x.id === row.id && x._mod === row._mod)));
    setDrawerRow((d) => (d && d.id === row.id && d._mod === row._mod ? null : d));
  };

  const featureRow = async (row: Row) => {
    if (!STATUS_TABLES.includes(row._mod)) return;
    const { error } = await supabase.from(row._mod as any).update({ status: "featured" } as any).eq("id", row.id);
    if (error) return toast.error(error.message);
    await logAudit({ action: "featured", module: row._mod, record_table: row._mod, record_id: row.id, diff: { status: "featured" } });
    toast.success("Featured");
    setRows((r) => r.filter((x) => !(x.id === row.id && x._mod === row._mod)));
    setDrawerRow(null);
  };

  const suspendUser = async (row: Row) => {
    if (!row.submitter_id) return toast.error("No submitter on this record");
    await logAudit({ action: "suspend_user", module: row._mod, record_table: "profiles", record_id: row.submitter_id, diff: { reason: `via ${row._mod}:${row.id}` } });
    toast.success("Suspension flagged for review (logged)");
  };

  const assignSelected = async (selected: Row[], assignee: string | null) => {
    if (!user) return;
    const payload = selected.map((r) => ({
      record_table: r._mod, record_id: r.id, assignee_id: assignee,
      workflow_status: "in_progress" as const,
      last_touched_by: user.id, last_touched_at: new Date().toISOString(),
    }));
    const { error } = await (supabase.from("admin_assignments" as any) as any)
      .upsert(payload, { onConflict: "record_table,record_id" });
    if (error) return toast.error(error.message);
    toast.success(`Assigned ${selected.length} item${selected.length === 1 ? "" : "s"}`);
    load();
  };

  const visible = useMemo(
    () => riskOnly ? rows.filter((r) => (r._risk?.length || 0) > 0 || r._dup) : rows,
    [rows, riskOnly]
  );

  const editRow = (r: Row) => {
    const map: Record<string, string> = {
      businesses: "/admin/directory", events: "/admin/events", jobs: "/admin/jobs",
      deals: "/admin/deals", classifieds_listings: "/admin/marketplace",
      reels: "/admin/reels", videos: "/admin/reels", news_articles: "/admin/news",
      reviews: "/admin/quality",
    };
    const path = map[r._mod];
    if (path) window.open(`${path}?id=${r.id}`, "_blank");
  };

  const columns: Column<Row>[] = [
    {
      key: "_mod", label: "Type",
      render: (r) => (
        <span className="text-xs uppercase tracking-wider text-muted-foreground">
          {r._mod.replace("_listings", "")}
        </span>
      ),
    },
    {
      key: "title", label: "Item",
      render: (r) => (
        <div className="min-w-0">
          <div className="font-medium truncate">{r.title || r.name || r.id.slice(0, 8)}</div>
          {r._meta && <div className="text-xs text-muted-foreground">{r._meta}</div>}
          <div className="flex gap-1 mt-0.5 flex-wrap">
            {r._dup && <Badge variant="outline" className="text-[10px] py-0 h-4 border-orange-300 text-orange-700"><CopyIcon className="h-2.5 w-2.5 mr-0.5" />Duplicate</Badge>}
            {(r._risk || []).slice(0, 2).map((f) => (
              <Badge key={f} variant="outline" className="text-[10px] py-0 h-4 border-amber-300 text-amber-700">
                <AlertTriangle className="h-2.5 w-2.5 mr-0.5" />{f}
              </Badge>
            ))}
          </div>
        </div>
      ),
    },
    {
      key: "_submitter", label: "Submitter", sortable: false,
      render: (r) => r.submitter_id
        ? <span className="text-xs">{submitters[r.submitter_id] || r.submitter_id.slice(0, 6)}</span>
        : <span className="text-xs text-muted-foreground">—</span>,
    },
    {
      key: "_assignee", label: "Moderator", sortable: false,
      render: (r) => {
        const a = assignments[`${r._mod}:${r.id}`];
        if (!a?.assignee_id) return <span className="text-xs text-muted-foreground">Unassigned</span>;
        return <span className="text-xs">{staff[a.assignee_id] || a.assignee_id.slice(0, 6)}</span>;
      },
    },
    {
      key: "_priority", label: "Priority", sortable: false,
      render: (r) => {
        const a = assignments[`${r._mod}:${r.id}`];
        if (!a) return <span className="text-xs text-muted-foreground">—</span>;
        return <Badge variant="outline" className={priorityClass(a.priority as any)}>{a.priority}</Badge>;
      },
    },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "created_at", label: "Submitted", render: (r) => r.created_at ? new Date(r.created_at).toLocaleString() : "—" },
  ];

  const drawerIssues = drawerRow
    ? [...(drawerRow._risk || []), ...(drawerRow._dup ? ["Possible duplicate of another pending item"] : [])]
    : [];
  const isReports = drawerRow?._mod === "reports";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Moderation Queue"
        description="Centralized triage for submissions, claims, reviews, and reports."
        actions={
          <Button size="sm" variant={riskOnly ? "default" : "outline"} onClick={() => setRiskOnly((v) => !v)}>
            <AlertTriangle className="h-3.5 w-3.5" /> Risky only
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList className="flex flex-wrap h-auto">
          {MODULES.map((m) => <TabsTrigger key={m.value} value={m.value}>{m.label}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      <AdminDataTable
        rows={visible}
        columns={columns}
        loading={loading}
        searchKeys={["title", "name"] as any}
        empty="Nothing pending. 🎉"
        exportName="moderation-queue"
        getRowKey={(r) => `${r._mod}:${r.id}`}
        onRowClick={(r) => setDrawerRow(r)}
        bulkActions={[
          {
            label: "Approve", icon: <Check className="h-4 w-4" />, variant: "default",
            run: async (sel) => { for (const r of sel) await updateStatus(r, "approved"); },
          },
          {
            label: "Reject", icon: <X className="h-4 w-4" />, variant: "destructive",
            run: async (sel) => { for (const r of sel) await updateStatus(r, "rejected"); },
          },
          {
            label: "Mark spam", icon: <Flag className="h-4 w-4" />, variant: "outline",
            run: async (sel) => { for (const r of sel) await updateStatus(r, "spam"); },
          },
          {
            label: "Archive", icon: <Archive className="h-4 w-4" />, variant: "outline",
            run: async (sel) => { for (const r of sel) await updateStatus(r, "archived"); },
          },
          {
            label: "Assign to me", icon: <UserCheck className="h-4 w-4" />, variant: "outline",
            run: async (sel) => { await assignSelected(sel, user?.id || null); },
          },
          {
            label: "Unassign", icon: <UserCheck className="h-4 w-4" />, variant: "outline",
            run: async (sel) => { await assignSelected(sel, null); },
          },
        ] as BulkAction<Row>[]}
        actions={(r) => (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" className="text-emerald-600" onClick={(e) => { e.stopPropagation(); updateStatus(r, "approved"); }} title="Approve"><Check className="h-4 w-4" /></Button>
            <Button size="sm" variant="ghost" className="text-rose-600" onClick={(e) => { e.stopPropagation(); updateStatus(r, "rejected"); }} title="Reject"><X className="h-4 w-4" /></Button>
            <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); setReasonOpen({ row: r, action: "needs_changes" }); setReasonText(""); }} title="Request changes"><MessageSquareWarning className="h-4 w-4" /></Button>
            <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); updateStatus(r, "spam"); }} title="Mark spam"><Flag className="h-4 w-4" /></Button>
          </div>
        )}
      />

      <RecordDrawer
        open={!!drawerRow}
        onOpenChange={(v) => !v && setDrawerRow(null)}
        title={drawerRow ? (drawerRow.title || drawerRow.name || drawerRow.id.slice(0, 8)) : ""}
        subtitle={drawerRow ? `${drawerRow._mod.replace("_listings", "")}${drawerRow._meta ? ` · ${drawerRow._meta}` : ""} · submitted ${drawerRow.created_at ? new Date(drawerRow.created_at).toLocaleString() : ""}` : ""}
        status={drawerRow?.status}
        actions={drawerRow && (
          <div className="flex flex-wrap gap-2">
            {!isReports && (
              <>
                <Button size="sm" variant="default" onClick={() => updateStatus(drawerRow, "approved")}>
                  <Check className="h-3.5 w-3.5" /> Approve
                </Button>
                <Button size="sm" variant="destructive" onClick={() => updateStatus(drawerRow, "rejected")}>
                  <X className="h-3.5 w-3.5" /> Reject
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setReasonOpen({ row: drawerRow, action: "needs_changes" }); setReasonText(""); }}>
                  <MessageSquareWarning className="h-3.5 w-3.5" /> Request changes
                </Button>
                <Button size="sm" variant="outline" onClick={() => editRow(drawerRow)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button size="sm" variant="outline" onClick={() => updateStatus(drawerRow, "spam")}>
                  <Flag className="h-3.5 w-3.5" /> Spam
                </Button>
                <Button size="sm" variant="outline" onClick={() => updateStatus(drawerRow, "archived")}>
                  <Archive className="h-3.5 w-3.5" /> Archive
                </Button>
                <Can resource="moderation" action="approve">
                  <Button size="sm" variant="outline" onClick={() => featureRow(drawerRow)}>
                    <Star className="h-3.5 w-3.5" /> Feature
                  </Button>
                </Can>
              </>
            )}
            {isReports && (
              <>
                <Button size="sm" variant="default" onClick={() => updateStatus(drawerRow, "resolved")}>
                  <Check className="h-3.5 w-3.5" /> Resolve
                </Button>
                <Button size="sm" variant="outline" onClick={() => updateStatus(drawerRow, "dismissed")}>
                  <X className="h-3.5 w-3.5" /> Dismiss
                </Button>
              </>
            )}
            <Can resource="users" action="manage_users">
              <Button size="sm" variant="outline" onClick={() => suspendUser(drawerRow)}>
                <Ban className="h-3.5 w-3.5" /> Suspend user
              </Button>
            </Can>
          </div>
        )}
        fields={drawerRow ? [
          { label: "Module", value: drawerRow._mod.replace("_listings", "") },
          { label: "Submitter", value: drawerRow.submitter_id ? (submitters[drawerRow.submitter_id] || drawerRow.submitter_id.slice(0, 8)) : "—" },
          { label: "ID", value: <code className="text-xs">{drawerRow.id.slice(0, 8)}</code> },
          ...(drawerRow._parent ? [{
            label: "Linked record",
            value: (
              <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => window.open(`/admin/${drawerRow._parent!.table === "businesses" ? "directory" : drawerRow._parent!.table}?id=${drawerRow._parent!.id}`, "_blank")}>
                <ExternalLink className="h-3 w-3 mr-1" /> Open {drawerRow._parent.table}
              </Button>
            ),
          }] : []),
          { label: "Description", value: drawerRow.description || <span className="text-muted-foreground">—</span> },
        ] : []}
        footer={drawerRow && (
          <div className="space-y-4">
            {drawerIssues.length > 0 && (
              <div className="rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" /> Risk signals ({drawerIssues.length})
                </div>
                <ul className="text-xs text-amber-800 dark:text-amber-200 list-disc pl-5 space-y-0.5">
                  {drawerIssues.map((i, idx) => <li key={idx}>{i}</li>)}
                </ul>
              </div>
            )}
            <AssignmentPanel recordTable={drawerRow._mod} recordId={drawerRow.id} onChange={() => load()} />
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold mb-2">
                <StickyNote className="h-4 w-4" /> Internal notes
              </div>
              <NotesPanel recordTable={drawerRow._mod} recordId={drawerRow.id} />
            </div>
            <ActivityTimeline recordTable={drawerRow._mod} recordId={drawerRow.id} />
          </div>
        )}
      />

      {reasonOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setReasonOpen(null)}>
          <div className="bg-background rounded-lg border shadow-lg p-4 w-full max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-sm font-semibold mb-2">Request changes</h3>
            <p className="text-xs text-muted-foreground mb-3">Submitter sees this note. Logged to audit trail.</p>
            <Textarea
              value={reasonText} onChange={(e) => setReasonText(e.target.value)}
              placeholder="What needs to change?" rows={4} autoFocus
            />
            <div className="flex justify-end gap-2 mt-3">
              <Button size="sm" variant="ghost" onClick={() => setReasonOpen(null)}>Cancel</Button>
              <Button size="sm" disabled={!reasonText.trim()} onClick={async () => {
                await updateStatus(reasonOpen.row, "needs_changes", reasonText.trim());
                setReasonOpen(null); setReasonText("");
              }}>Send</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
