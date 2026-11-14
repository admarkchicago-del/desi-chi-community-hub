import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import AdminDataTable, { Column } from "@/components/admin/AdminDataTable";
import { priorityClass } from "@/components/admin/AssignmentPanel";
import StatusBadge from "@/components/admin/StatusBadge";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { Loader2 } from "lucide-react";

type Tab =
  | "assigned"
  | "pending_reviews"
  | "follow_ups"
  | "scheduled"
  | "overdue"
  | "unassigned"
  | "all";

type Row = {
  id: string;
  record_table: string;
  record_id: string;
  assignee_id: string | null;
  workflow_status: string;
  priority: string;
  due_at: string | null;
  last_touched_at: string;
  _title?: string;
};

const MODULES: Record<string, { label: string; titleKey: string; route: string }> = {
  businesses: { label: "Directory", titleKey: "name", route: "/admin/directory" },
  events: { label: "Events", titleKey: "title", route: "/admin/events" },
  jobs: { label: "Jobs", titleKey: "title", route: "/admin/jobs" },
  deals: { label: "Deals", titleKey: "title", route: "/admin/deals" },
  classifieds_listings: { label: "Marketplace", titleKey: "title", route: "/admin/marketplace" },
  reels: { label: "Reels", titleKey: "title", route: "/admin/reels" },
  news_articles: { label: "News", titleKey: "title", route: "/admin/news" },
  videos: { label: "Videos", titleKey: "title", route: "/admin/reels" },
  reviews: { label: "Reviews", titleKey: "title", route: "/admin/quality" },
  business_claims: { label: "Claims", titleKey: "full_name", route: "/admin/directory" },
};

async function enrichTitles(rows: Row[]): Promise<Row[]> {
  const byTable = new Map<string, string[]>();
  rows.forEach((r) => {
    if (!MODULES[r.record_table]) return;
    if (!byTable.has(r.record_table)) byTable.set(r.record_table, []);
    byTable.get(r.record_table)!.push(r.record_id);
  });
  const titles = new Map<string, string>();
  await Promise.all(
    Array.from(byTable.entries()).map(async ([table, ids]) => {
      const tk = MODULES[table].titleKey;
      const { data } = await supabase.from(table as any).select(`id, ${tk}`).in("id", ids);
      (data as any[] || []).forEach((d) =>
        titles.set(`${table}:${d.id}`, d[tk] || d.id.slice(0, 8))
      );
    })
  );
  return rows.map((r) => ({
    ...r,
    _title: titles.get(`${r.record_table}:${r.record_id}`) || r.record_id.slice(0, 8),
  }));
}

const TABS: { value: Tab; label: string }[] = [
  { value: "assigned", label: "My assigned" },
  { value: "pending_reviews", label: "Pending review" },
  { value: "follow_ups", label: "Follow-ups" },
  { value: "scheduled", label: "Scheduled" },
  { value: "overdue", label: "Overdue" },
  { value: "unassigned", label: "Unassigned" },
  { value: "all", label: "All open" },
];

export default function AdminMyWork() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("assigned");
  const [rows, setRows] = useState<Row[]>([]);
  const [allMine, setAllMine] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    let q: any = (supabase.from("admin_assignments" as any) as any)
      .select(
        "id, record_table, record_id, assignee_id, workflow_status, priority, due_at, last_touched_at"
      )
      .neq("workflow_status", "published")
      .order("priority", { ascending: false })
      .order("due_at", { ascending: true, nullsFirst: false })
      .limit(500);

    const meTabs: Tab[] = ["assigned", "pending_reviews", "follow_ups", "scheduled", "overdue"];
    if (meTabs.includes(tab)) q = q.eq("assignee_id", user.id);
    if (tab === "unassigned") q = q.is("assignee_id", null);

    if (tab === "pending_reviews") q = q.eq("workflow_status", "to_review");
    if (tab === "follow_ups") q = q.eq("workflow_status", "needs_follow_up");
    if (tab === "scheduled") q = q.eq("workflow_status", "ready_to_publish");
    if (tab === "overdue") q = q.lt("due_at", new Date().toISOString());

    const { data, error } = await q;
    if (error) {
      setRows([]);
      setLoading(false);
      return;
    }
    const enriched = await enrichTitles((data as Row[]) || []);
    setRows(enriched);

    // Sidebar counts: always pull "my open work" snapshot
    const { data: mine } = await (supabase.from("admin_assignments" as any) as any)
      .select("record_table, record_id, assignee_id, workflow_status, priority, due_at, last_touched_at, id")
      .eq("assignee_id", user.id)
      .neq("workflow_status", "published")
      .limit(500);
    setAllMine((mine as Row[]) || []);

    setLoading(false);
  };

  useEffect(() => {
    load();
    /* eslint-disable-next-line */
  }, [tab, user?.id]);

  const counts = useMemo(() => {
    const now = Date.now();
    return {
      assigned: allMine.length,
      pending_reviews: allMine.filter((r) => r.workflow_status === "to_review").length,
      follow_ups: allMine.filter((r) => r.workflow_status === "needs_follow_up").length,
      scheduled: allMine.filter((r) => r.workflow_status === "ready_to_publish").length,
      overdue: allMine.filter((r) => r.due_at && new Date(r.due_at).getTime() < now).length,
      urgent: allMine.filter((r) => r.priority === "urgent").length,
    };
  }, [allMine]);

  const columns: Column<Row>[] = [
    {
      key: "_title",
      label: "Record",
      render: (r) => {
        const mod = MODULES[r.record_table];
        return (
          <div className="min-w-0">
            <Link to={mod?.route || "#"} className="font-medium hover:underline truncate block">
              {r._title}
            </Link>
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
              {mod?.label || r.record_table}
            </div>
          </div>
        );
      },
    },
    {
      key: "workflow_status",
      label: "Workflow",
      render: (r) => <StatusBadge status={r.workflow_status} />,
    },
    {
      key: "priority",
      label: "Priority",
      render: (r) => (
        <Badge variant="outline" className={priorityClass(r.priority as any)}>
          {r.priority}
        </Badge>
      ),
    },
    {
      key: "due_at",
      label: "Due",
      render: (r) => {
        if (!r.due_at) return <span className="text-muted-foreground">—</span>;
        const overdue = new Date(r.due_at).getTime() < Date.now();
        return (
          <span className={overdue ? "text-rose-600 font-medium" : ""}>
            {new Date(r.due_at).toLocaleDateString()}
          </span>
        );
      },
    },
    {
      key: "last_touched_at",
      label: "Last touched",
      render: (r) => new Date(r.last_touched_at).toLocaleDateString(),
    },
  ];

  const emptyMessages: Record<Tab, string> = {
    assigned: "Nothing assigned to you. Inbox zero. 🎉",
    pending_reviews: "No pending reviews on your plate.",
    follow_ups: "No follow-ups outstanding.",
    scheduled: "Nothing scheduled to publish.",
    overdue: "Nothing overdue. Nice.",
    unassigned: "No unassigned work.",
    all: "No open work in the queue.",
  };

  const kpis = [
    { label: "Assigned to me", value: counts.assigned },
    { label: "Pending review", value: counts.pending_reviews },
    { label: "Follow-ups", value: counts.follow_ups },
    { label: "Scheduled", value: counts.scheduled },
    { label: "Overdue", value: counts.overdue, tone: counts.overdue ? "text-rose-600" : "" },
    { label: "Urgent", value: counts.urgent, tone: counts.urgent ? "text-amber-600" : "" },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="My Work"
        description="Your assigned listings, pending reviews, follow-ups, scheduled content, and overdue items."
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpis.map((s) => (
          <Card key={s.label} className="p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</div>
            <div className={`mt-1 text-2xl font-semibold ${(s as any).tone || ""}`}>
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : s.value}
            </div>
          </Card>
        ))}
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList className="flex flex-wrap h-auto">
          {TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <AdminDataTable
        rows={rows}
        columns={columns}
        loading={loading}
        searchKeys={["_title", "record_table"] as any}
        empty={emptyMessages[tab]}
        exportName={`my-work-${tab}`}
      />
    </div>
  );
}
