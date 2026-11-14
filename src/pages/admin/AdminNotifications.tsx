import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, Clock, AlertTriangle, Pin, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

const MODULE_ROUTES: Record<string, string> = {
  businesses: "/admin/directory", events: "/admin/events", deals: "/admin/deals",
  jobs: "/admin/jobs", classifieds_listings: "/admin/marketplace", reels: "/admin/reels",
  videos: "/admin/reels", news_articles: "/admin/news",
};

export default function AdminNotifications() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [overdue, setOverdue] = useState<any[]>([]);
  const [dueSoon, setDueSoon] = useState<any[]>([]);
  const [recent, setRecent] = useState<any[]>([]);
  const [pinned, setPinned] = useState<any[]>([]);

  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      setLoading(true);
      const now = new Date().toISOString();
      const soon = new Date(Date.now() + 3 * 86400_000).toISOString();
      const since = new Date(Date.now() - 7 * 86400_000).toISOString();
      const [ov, ds, rc, pn] = await Promise.all([
        supabase.from("admin_assignments").select("*").eq("assignee_id", user.id).lt("due_at", now).neq("workflow_status", "published").order("due_at"),
        supabase.from("admin_assignments").select("*").eq("assignee_id", user.id).gte("due_at", now).lte("due_at", soon).neq("workflow_status", "published").order("due_at"),
        supabase.from("admin_audit_log").select("*").eq("actor_id", user.id).gte("created_at", since).order("created_at", { ascending: false }).limit(15),
        supabase.from("admin_notes").select("*").eq("pinned", true).order("updated_at", { ascending: false }).limit(20),
      ]);
      setOverdue((ov.data as any[]) || []);
      setDueSoon((ds.data as any[]) || []);
      setRecent((rc.data as any[]) || []);
      setPinned((pn.data as any[]) || []);
      setLoading(false);
    })();
  }, [user?.id]);

  const linkFor = (table: string, id: string) => `${MODULE_ROUTES[table] || "/admin"}?record=${id}`;

  const Section = ({ title, icon: Icon, tint, items, render, empty }: any) => (
    <Card className="p-4">
      <div className="flex items-center gap-2 mb-3">
        <Icon className={`h-4 w-4 ${tint}`} />
        <div className="text-sm font-semibold">{title}</div>
        <Badge variant="secondary" className="ml-auto">{items.length}</Badge>
      </div>
      {items.length === 0 ? (
        <div className="text-xs text-muted-foreground py-2">{empty}</div>
      ) : (
        <ul className="divide-y divide-border -mx-1">
          {items.map((it: any, i: number) => (
            <li key={i} className="px-1 py-2 text-sm flex items-center gap-2 group">
              {render(it)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Bell className="h-5 w-5 text-primary" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">Your assignments, deadlines, and pinned notes across the workspace.</p>
        </div>
      </div>

      {loading ? (
        <Card className="p-10 text-sm text-muted-foreground text-center">Loading…</Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Section title="Overdue" icon={AlertTriangle} tint="text-rose-600" items={overdue} empty="Nothing overdue — nice."
            render={(a: any) => (
              <Link to={linkFor(a.record_table, a.record_id)} className="flex items-center gap-2 w-full hover:text-primary">
                <span className="text-xs uppercase tracking-wider text-muted-foreground w-24 truncate">{a.record_table}</span>
                <span className="font-mono text-xs text-rose-600">{new Date(a.due_at).toLocaleDateString()}</span>
                <Badge variant="outline" className="text-[10px] uppercase">{a.priority}</Badge>
                <ChevronRight className="h-3 w-3 ml-auto opacity-0 group-hover:opacity-100" />
              </Link>
            )}
          />
          <Section title="Due in next 3 days" icon={Clock} tint="text-amber-600" items={dueSoon} empty="No upcoming deadlines."
            render={(a: any) => (
              <Link to={linkFor(a.record_table, a.record_id)} className="flex items-center gap-2 w-full hover:text-primary">
                <span className="text-xs uppercase tracking-wider text-muted-foreground w-24 truncate">{a.record_table}</span>
                <span className="font-mono text-xs">{new Date(a.due_at).toLocaleDateString()}</span>
                <Badge variant="outline" className="text-[10px] uppercase">{a.workflow_status}</Badge>
                <ChevronRight className="h-3 w-3 ml-auto opacity-0 group-hover:opacity-100" />
              </Link>
            )}
          />
          <Section title="Pinned notes" icon={Pin} tint="text-sky-600" items={pinned} empty="No pinned notes yet."
            render={(n: any) => (
              <Link to={linkFor(n.record_table, n.record_id)} className="flex flex-col w-full hover:text-primary">
                <span className="text-xs text-muted-foreground">{n.record_table} · {new Date(n.updated_at).toLocaleDateString()}</span>
                <span className="line-clamp-2">{n.body}</span>
              </Link>
            )}
          />
          <Section title="Your recent activity" icon={Bell} tint="text-muted-foreground" items={recent} empty="No recent actions."
            render={(r: any) => (
              <div className="flex items-center gap-2 w-full">
                <span className="text-xs uppercase tracking-wider text-muted-foreground w-20 truncate">{r.module}</span>
                <span className="font-medium">{r.action}</span>
                <span className="text-xs text-muted-foreground ml-auto">{new Date(r.created_at).toLocaleString()}</span>
              </div>
            )}
          />
        </div>
      )}

      <div className="text-xs text-muted-foreground">
        <Button asChild variant="ghost" size="sm"><Link to="/admin/my-work">Open My Work →</Link></Button>
      </div>
    </div>
  );
}
