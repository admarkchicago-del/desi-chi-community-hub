import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  Newspaper, CalendarDays, Store, Tag, Briefcase, ShoppingBag, Film,
  ShieldCheck, Users2, Package, UploadCloud, DollarSign, Activity as ActivityIcon,
} from "lucide-react";

const MODULE_META: Record<string, { icon: any; label: string; tone: string }> = {
  news_articles: { icon: Newspaper, label: "News", tone: "text-blue-600" },
  news: { icon: Newspaper, label: "News", tone: "text-blue-600" },
  events: { icon: CalendarDays, label: "Events", tone: "text-purple-600" },
  businesses: { icon: Store, label: "Directory", tone: "text-emerald-600" },
  directory: { icon: Store, label: "Directory", tone: "text-emerald-600" },
  deals: { icon: Tag, label: "Deals", tone: "text-rose-600" },
  jobs: { icon: Briefcase, label: "Jobs", tone: "text-amber-600" },
  classifieds_listings: { icon: ShoppingBag, label: "Marketplace", tone: "text-orange-600" },
  marketplace: { icon: ShoppingBag, label: "Marketplace", tone: "text-orange-600" },
  reels: { icon: Film, label: "Reels", tone: "text-pink-600" },
  videos: { icon: Film, label: "Videos", tone: "text-pink-600" },
  moderation: { icon: ShieldCheck, label: "Moderation", tone: "text-cyan-600" },
  users: { icon: Users2, label: "Users", tone: "text-slate-600" },
  packages: { icon: Package, label: "Packages", tone: "text-violet-600" },
  uploads: { icon: UploadCloud, label: "Uploads", tone: "text-teal-600" },
  crm: { icon: DollarSign, label: "CRM", tone: "text-emerald-600" },
};

function actionTone(a: string) {
  if (/approve|publish|created|active|featured/i.test(a)) return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30";
  if (/reject|delete|spam|archive|suspend/i.test(a)) return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/30";
  if (/update|edit|status/i.test(a)) return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30";
  return "bg-muted text-muted-foreground border-border";
}

function groupByDay<T extends { created_at: string }>(rows: T[]): { day: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  rows.forEach((r) => {
    const d = new Date(r.created_at);
    const key = d.toDateString();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  });
  return Array.from(groups.entries()).map(([day, items]) => ({ day, items }));
}

function dayLabel(day: string) {
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();
  if (day === today) return "Today";
  if (day === yesterday) return "Yesterday";
  return new Date(day).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

export default function AdminActivity() {
  const [rows, setRows] = useState<any[]>([]);
  const [actors, setActors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [moduleFilter, setModuleFilter] = useState<string>("all");
  const [actorFilter, setActorFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data } = await supabase.from("admin_audit_log")
        .select("id, created_at, module, action, record_table, record_id, actor_id, diff")
        .order("created_at", { ascending: false }).limit(500);
      const list = (data as any[]) || [];
      setRows(list);
      const ids = Array.from(new Set(list.map((r) => r.actor_id).filter(Boolean)));
      if (ids.length) {
        const { data: profs } = await supabase.from("profiles").select("user_id, display_name").in("user_id", ids);
        const m: Record<string, string> = {};
        (profs || []).forEach((p: any) => { m[p.user_id] = p.display_name || p.user_id.slice(0, 6); });
        setActors(m);
      }
      setLoading(false);
    })();
  }, []);

  const modules = useMemo(() => Array.from(new Set(rows.map((r) => r.module).filter(Boolean))), [rows]);
  const filtered = useMemo(() => rows.filter((r) => {
    if (moduleFilter !== "all" && r.module !== moduleFilter) return false;
    if (actorFilter !== "all" && r.actor_id !== actorFilter) return false;
    if (search && !`${r.action} ${r.module} ${r.record_table || ""}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [rows, moduleFilter, actorFilter, search]);

  const grouped = useMemo(() => groupByDay(filtered), [filtered]);
  const stats = useMemo(() => {
    const today = new Date().toDateString();
    return {
      today: rows.filter((r) => new Date(r.created_at).toDateString() === today).length,
      total: rows.length,
      actors: Object.keys(actors).length,
      modules: modules.length,
    };
  }, [rows, actors, modules]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Activity Feed</h1>
        <p className="text-sm text-muted-foreground">Everything that happened across the admin, grouped by day.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Today", value: stats.today },
          { label: "Last 500 events", value: stats.total },
          { label: "Active staff", value: stats.actors },
          { label: "Modules active", value: stats.modules },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{s.label}</div>
            <div className="mt-1 text-2xl font-semibold">{s.value}</div>
          </Card>
        ))}
      </div>

      <Card className="p-3 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-48">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Search</div>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter by action, module, table…" className="h-9" />
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Module</div>
          <Select value={moduleFilter} onValueChange={setModuleFilter}>
            <SelectTrigger className="w-44 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All modules</SelectItem>
              {modules.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Actor</div>
          <Select value={actorFilter} onValueChange={setActorFilter}>
            <SelectTrigger className="w-48 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All staff</SelectItem>
              {Object.entries(actors).map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="text-xs text-muted-foreground">{filtered.length} events</div>
      </Card>

      {loading ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">Loading activity…</Card>
      ) : grouped.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">No activity matches these filters.</Card>
      ) : (
        <div className="space-y-6">
          {grouped.map((g) => (
            <div key={g.day}>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">{dayLabel(g.day)} · {g.items.length} events</div>
              <Card className="divide-y divide-border">
                {g.items.map((r) => {
                  const meta = MODULE_META[r.module] || { icon: ActivityIcon, label: r.module, tone: "text-muted-foreground" };
                  const Icon = meta.icon;
                  return (
                    <div key={r.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted/30">
                      <div className={`mt-0.5 ${meta.tone}`}><Icon className="h-4 w-4" /></div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <span className="font-medium">{actors[r.actor_id] || (r.actor_id ? r.actor_id.slice(0, 6) : "System")}</span>
                          <Badge variant="outline" className={`${actionTone(r.action)} text-[10px] py-0 h-4`}>{r.action}</Badge>
                          <span className="text-muted-foreground">on</span>
                          <span className="font-medium">{meta.label}</span>
                          {r.record_id && <code className="text-[11px] text-muted-foreground">#{r.record_id.slice(0, 8)}</code>}
                        </div>
                        {r.diff && Object.keys(r.diff).length > 0 && (
                          <div className="mt-1 text-[11px] text-muted-foreground truncate">
                            {Object.entries(r.diff).slice(0, 3).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join(" · ")}
                          </div>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground whitespace-nowrap pt-0.5">
                        {new Date(r.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                  );
                })}
              </Card>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
