import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import StatCard from "@/components/dashboard/StatCard";
import EmptyState from "@/components/dashboard/EmptyState";
import {
  Newspaper, FileEdit, Clock, CheckCircle2, Search, PlusCircle, Eye,
  MessageSquare, Loader2, AlertTriangle, CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import {
  newsWorkspace, type MyArticleRow, STATE_TONE, CONTRIBUTOR_STATE_HELP,
  CONTRIBUTOR_EDITABLE, relativeTime,
} from "@/lib/news/workspace";
import { NEWS_STATE_LABELS, type NewsEditorialState } from "@/lib/news/lifecycle";
import { newsOps, type MyAssignmentRow } from "@/lib/news/ops";
import { loadNewsCaps, type NewsCaps } from "@/lib/news/console";
import DashboardNewsSubmissions from "./DashboardNewsSubmissions";



const TABS: { value: string; label: string; states: NewsEditorialState[] }[] = [
  { value: "all",       label: "All",       states: [] },
  { value: "draft",     label: "Drafts",    states: ["draft"] },
  { value: "in_review", label: "Submitted", states: ["in_review"] },
  { value: "rejected",  label: "Returned",  states: ["rejected"] },
  { value: "scheduled", label: "Scheduled", states: ["approved", "scheduled"] },
  { value: "published", label: "Published", states: ["published"] },
];

export default function DashboardNews() {
  const nav = useNavigate();
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<MyArticleRow[]>([]);
  const [counts, setCounts] = useState<Partial<Record<NewsEditorialState, number>>>({});
  const [assignments, setAssignments] = useState<MyAssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [caps, setCaps] = useState<NewsCaps | null>(null);
  const isContributor = !!caps?.isContributor;

  useEffect(() => {
    loadNewsCaps().then(setCaps).catch(() => setCaps({ userId: null, isAdmin: false, isEditor: false, isContributor: false }));
  }, []);

  useEffect(() => {
    if (!isContributor) return;
    newsOps.myAssignments().then(setAssignments).catch(() => setAssignments([]));
  }, [isContributor]);


  const load = useCallback(async () => {
    if (!isContributor) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const [list, c] = await Promise.all([
        newsWorkspace.myArticles({ search: q || undefined, limit: 100 }),
        newsWorkspace.myCounts(),
      ]);
      setRows(list || []);
      setCounts(c || {});
    } catch (e: any) {
      setError(e.message || "Could not load your stories.");
    } finally {
      setLoading(false);
    }
  }, [q, isContributor]);

  useEffect(() => {
    const t = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);


  const visible = useMemo(() => {
    const def = TABS.find(t => t.value === tab)!;
    if (!def.states.length) return rows;
    return rows.filter(r => def.states.includes(r.editorial_state));
  }, [rows, tab]);

  const n = (s: NewsEditorialState) => counts[s] ?? 0;
  const total = Object.values(counts).reduce((a, b) => a + (b || 0), 0);
  const needsAttention = n("rejected");

  const startNew = async () => {
    try {
      nav("/dashboard/news/new");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  // Newsroom membership ≠ account membership: community members get the intake workspace.
  if (caps === null) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your newsroom…
      </div>
    );
  }
  if (!caps.isContributor) return <DashboardNewsSubmissions />;

  return (

    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Newsroom</h1>
          <p className="text-sm text-muted-foreground">
            Write, submit and track your stories through the DesiHerald editorial workflow.
          </p>
        </div>
        <Button onClick={startNew}><PlusCircle className="h-4 w-4 mr-1" /> New story</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={FileEdit}      label="Drafts"          value={n("draft")} hint={`${total} stories total`} />
        <StatCard icon={Clock}         label="In review"       value={n("in_review")} tone={n("in_review") ? "warn" : "default"} />
        <StatCard icon={AlertTriangle} label="Needs your edits" value={needsAttention} tone={needsAttention ? "warn" : "default"} />
        <StatCard icon={CheckCircle2}  label="Published"       value={n("published")} tone="success" />
      </div>

      {assignments.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Assignments from the newsroom</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {assignments.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 p-3">
                <div className="min-w-0">
                  <p className="font-medium truncate">{a.working_title}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.editor_name ? `From ${a.editor_name}` : "From the newsroom"}
                    {a.due_date ? ` · due ${a.due_date}` : ""}
                    {a.category_slug ? ` · ${a.category_slug}` : ""}
                  </p>
                  {a.brief && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.brief}</p>}
                </div>
                <Button size="sm" variant="outline" onClick={() => nav("/dashboard/news/new")}>
                  Start draft
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}


      <Card>
        <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base">Your stories</CardTitle>
          <div className="relative w-64">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your stories…" className="pl-8 h-8" />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="flex-wrap h-auto">
              {TABS.map(t => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                  {t.states.length > 0 && (
                    <span className="ml-1 text-xs text-muted-foreground">
                      ({t.states.reduce((a, s) => a + n(s), 0)})
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading your stories…
            </div>
          ) : error ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" size="sm" onClick={load}>Try again</Button>
            </div>
          ) : visible.length === 0 ? (
            <EmptyState
              icon={Newspaper}
              title={rows.length === 0 ? "No stories yet" : "Nothing in this view"}
              description={
                rows.length === 0
                  ? "Start a draft and submit it to the DesiHerald newsroom for review."
                  : "Try a different tab or clear your search."
              }
              ctaLabel="Start a draft"
              ctaHref="/dashboard/news/new"
            />
          ) : (
            <ul className="divide-y border rounded-md">
              {visible.map((r) => {
                const editable = CONTRIBUTOR_EDITABLE.includes(r.editorial_state);
                return (
                  <li key={r.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${STATE_TONE[r.editorial_state]}`}>
                          {NEWS_STATE_LABELS[r.editorial_state]}
                        </span>
                        {r.note_count > 0 && (
                          <Badge variant="outline" className="text-[10px] gap-1">
                            <MessageSquare className="h-3 w-3" />{r.note_count}
                          </Badge>
                        )}
                        {r.scheduled_at && r.editorial_state === "scheduled" && (
                          <Badge variant="secondary" className="text-[10px] gap-1">
                            <CalendarClock className="h-3 w-3" />
                            {new Date(r.scheduled_at).toLocaleString()}
                          </Badge>
                        )}
                      </div>
                      <div className="font-medium truncate mt-1">{r.title || "Untitled story"}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {r.category || "Uncategorised"} · updated {relativeTime(r.updated_at)}
                        {r.assigned_editor_name && ` · editor ${r.assigned_editor_name}`}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{CONTRIBUTOR_STATE_HELP[r.editorial_state]}</p>
                      {r.last_note && (
                        <p className="text-xs mt-1 italic border-l-2 pl-2 text-muted-foreground line-clamp-2">
                          Latest note: {r.last_note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button asChild size="sm" variant="ghost">
                        <Link to={`/dashboard/news/${r.id}/preview`}><Eye className="h-4 w-4 mr-1" /> Preview</Link>
                      </Button>
                      <Button asChild size="sm" variant={editable ? "default" : "outline"}>
                        <Link to={`/dashboard/news/${r.id}`}>{editable ? "Continue" : "Open"}</Link>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
