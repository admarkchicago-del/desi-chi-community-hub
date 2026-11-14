/**
 * DesiHerald Reels — R4 moderation workspace (canonical staff surface).
 *
 * Server-backed queue + reports operations. No fixture data, no client-side
 * table scans: filtering, search, ordering, paging and counts all come from
 * authorization-gated RPCs. Lifecycle mutations happen on the review screen.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Loader2, RefreshCw, Film, Flag, Search, ChevronLeft, ChevronRight, ShieldAlert, Clock, RotateCcw, BarChart3, Megaphone, Rocket,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ReelsCommercialBoard from "@/components/reels/ReelsCommercialBoard";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  reelsAdmin, adminError, waitingFor, STATUS_LABEL, STATUS_TONE, REPORT_REASON_LABEL,
  type QueueRow, type QueueCounts, type QueueTab, type ReelCapabilities, type ReelReportRow,
} from "@/lib/reels/admin";
import { REEL_CATEGORIES } from "@/lib/reels/api";
import ReelPoster from "@/components/reels/ReelPoster";
import ReelsAnalyticsBoard from "@/components/reels/ReelsAnalyticsBoard";
import ReelsActivationCenter from "@/components/reels/ReelsActivationCenter";
import { missingReelPosters } from '@/lib/reels/posters';

const PAGE_SIZE = 20;

const TABS: Array<{ value: QueueTab; label: string; countKey: keyof QueueCounts }> = [
  { value: "pending", label: "Pending review", countKey: "pending" },
  { value: "rejected", label: "Awaiting creator", countKey: "rejected" },
  { value: "approved", label: "Published", countKey: "approved" },
  { value: "archived", label: "Archived", countKey: "archived" },
  { value: "draft", label: "Drafts", countKey: "draft" },
  { value: "all", label: "All", countKey: "all_reels" },
  { value: "missing_poster", label: "Missing poster", countKey: "missing_poster" },
];

export default function AdminReels() {
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const viewParam = params.get("view");
  const view: "reports" | "analytics" | "commercial" | "activation" | "queue" =
    viewParam === "reports" ? "reports"
      : viewParam === "analytics" ? "analytics"
      : viewParam === "commercial" ? "commercial"
      : viewParam === "activation" ? "activation"
      : "queue";

  const [caps, setCaps] = useState<ReelCapabilities | null>(null);
  const [capsLoading, setCapsLoading] = useState(true);

  const [tab, setTab] = useState<QueueTab>("pending");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [stateFilter, setStateFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [page, setPage] = useState(0);

  const [rows, setRows] = useState<QueueRow[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<QueueCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [missingCount,setMissingCount]=useState<number>();

  /* ---------------- authorization (server-declared) ---------------- */
  useEffect(() => {
    reelsAdmin
      .capabilities()
      .then(setCaps)
      .catch(() => setCaps({ can_view: false, can_review: false, can_commercial: false }))
      .finally(() => setCapsLoading(false));
  }, []);

  /* ---------------- debounce search ---------------- */
  useEffect(() => {
    const t = setTimeout(() => { setSearch(q); setPage(0); }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const loadCounts = useCallback(() => {
    reelsAdmin.counts().then(setCounts).catch(() => setCounts(null));
    missingReelPosters({limit:1}).then(r=>setMissingCount(r.missing_count)).catch(()=>setMissingCount(undefined));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if(tab==='missing_poster'){
        const res=await missingReelPosters({q:search,category:category==='all'?null:category,city:cityFilter.trim(),state:stateFilter.trim(),limit:PAGE_SIZE,offset:page*PAGE_SIZE});
        setRows(res.items as QueueRow[]);setTotal(res.total);setMissingCount(res.missing_count);return;
      }
      const res = await reelsAdmin.queue({
        status: tab,
        q: search,
        category: category === "all" ? null : category,
        city: cityFilter.trim() || null,
        state: stateFilter.trim() || null,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setRows(res.items);
      setTotal(res.total);
    } catch (e) {
      setError(adminError(e));
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [tab, search, category, cityFilter, stateFilter, page]);

  useEffect(() => { if (caps?.can_view && view === "queue") void load(); }, [caps, view, load]);
  useEffect(() => { if (caps?.can_view) loadCounts(); }, [caps, loadCounts]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  if (capsLoading) {
    return <div className="grid place-items-center py-24"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  if (!caps?.can_view) {
    return (
      <Card className="max-w-lg">
        <CardContent className="p-8 text-center space-y-3">
          <ShieldAlert className="h-8 w-8 mx-auto text-destructive" />
          <h1 className="text-lg font-bold">Reel moderation is restricted</h1>
          <p className="text-sm text-muted-foreground">
            Your account doesn't have permission to view the Reels moderation queue.
            Ask an administrator for a moderator or content manager role.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Reels moderation</h1>
          <p className="text-sm text-muted-foreground">
            Review submissions, act on reports, and control publication. Every action is audited.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => { void load(); loadCounts(); }}>
            <RefreshCw className="h-4 w-4 mr-1" /> Refresh
          </Button>
        </div>
      </div>

      {/* Real, server-side operational counts */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: "Pending", value: counts?.pending, tone: "text-amber-600" },
          { label: "Awaiting creator", value: counts?.rejected, tone: "text-destructive" },
          { label: "Published", value: counts?.approved, tone: "text-emerald-600" },
          { label: "Archived", value: counts?.archived, tone: "text-muted-foreground" },
          { label: "Open reports", value: counts?.open_reports, tone: "text-destructive" },
        ].map((c) => (
          <Card key={c.label}>
            <CardContent className="p-4">
              <div className="text-xs text-muted-foreground">{c.label}</div>
              <div className={`text-2xl font-bold ${c.tone}`}>{c.value ?? "—"}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs value={view} onValueChange={(v) => setParams(v === "queue" ? {} : { view: v })}>
        <TabsList>
          <TabsTrigger value="queue"><Film className="h-4 w-4 mr-1" /> Moderation queue</TabsTrigger>
          <TabsTrigger value="reports">
            <Flag className="h-4 w-4 mr-1" /> Reports
            {counts?.open_reports ? (
              <Badge variant="destructive" className="ml-2">{counts.open_reports}</Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="analytics"><BarChart3 className="h-4 w-4 mr-1" /> Analytics</TabsTrigger>
          <TabsTrigger value="commercial"><Megaphone className="h-4 w-4 mr-1" /> Commercial</TabsTrigger>
          <TabsTrigger value="activation"><Rocket className="h-4 w-4 mr-1" /> Activation</TabsTrigger>
        </TabsList>
      </Tabs>

      {view === "activation" ? (
        <ReelsActivationCenter />
      ) : view === "commercial" ? (
        <ReelsCommercialBoard canCommercial={!!caps.can_commercial} />
      ) : view === "analytics" ? (
        <ReelsAnalyticsBoard />
      ) : view === "reports" ? (
        <ReportsQueue canReview={!!caps.can_review} onChanged={loadCounts} />
      ) : (
        <>
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="pl-8"
                  placeholder="Search title, caption, slug, category or creator"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <Select value={category} onValueChange={(v) => { setCategory(v); setPage(0); }}>
                <SelectTrigger className="w-[160px]"><SelectValue placeholder="Category" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {REEL_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input
                className="w-[140px]" placeholder="City"
                value={cityFilter} onChange={(e) => { setCityFilter(e.target.value); setPage(0); }}
              />
              <Input
                className="w-[110px]" placeholder="State"
                value={stateFilter} onChange={(e) => { setStateFilter(e.target.value); setPage(0); }}
              />
            </CardContent>
          </Card>

          <Tabs value={tab} onValueChange={(v) => { setTab(v as QueueTab); setPage(0); }}>
            <TabsList className="flex-wrap h-auto">
              {TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                  <span className="ml-1.5 text-xs text-muted-foreground">{t.countKey==='missing_poster'?missingCount??'—':counts?.[t.countKey]??'—'}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {TABS.find((t) => t.value === tab)?.label}
                {tab === "pending" && <span className="ml-2 text-xs font-normal text-muted-foreground">oldest submission first</span>}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-6 space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-20 rounded-lg bg-muted animate-pulse" />
                  ))}
                </div>
              ) : error ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm text-destructive">{error}</p>
                  <Button variant="outline" size="sm" onClick={() => void load()}>Try again</Button>
                </div>
              ) : rows.length === 0 ? (
                <div className="p-10 text-center text-sm text-muted-foreground">
                  {tab === "pending" ? "No Reels waiting for review." : "Nothing here yet."}
                </div>
              ) : (
                <ul className="divide-y">
                  {rows.map((r) => (
                    <li key={r.id} className="p-4 flex items-start gap-4">
                      <ReelPoster path={r.thumbnail_path} className="h-24 w-16 rounded-md shrink-0" />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link to={`/admin/reels/${r.id}`} className="font-medium hover:underline truncate max-w-[26rem]">
                            {r.title}
                          </Link>
                          <Badge variant="outline" className={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                          {r.is_resubmission && (
                            <Badge variant="outline" className="gap-1 border-sky-500/40 text-sky-600">
                              <RotateCcw className="h-3 w-3" /> Resubmitted ×{r.rejection_count}
                            </Badge>
                          )}
                          {r.open_reports > 0 && (
                            <Badge variant="destructive" className="gap-1"><Flag className="h-3 w-3" />{r.open_reports}</Badge>
                          )}
                          {r.is_featured && <Badge className="bg-amber-500 hover:bg-amber-500">Featured</Badge>}
                          {r.is_sponsored && <Badge className="bg-purple-500 hover:bg-purple-500">Sponsored</Badge>}
                        </div>
                        {r.caption && <p className="text-xs text-muted-foreground line-clamp-2">{r.caption}</p>}
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span>{r.creator_name || "Unnamed creator"}</span>
                          {r.category && <span>{r.category}</span>}
                          {(r.city || r.state) && <span>{[r.city, r.state].filter(Boolean).join(", ")}</span>}
                          {r.status === "pending" && r.submitted_at && (
                            <span className="inline-flex items-center gap-1 text-amber-600">
                              <Clock className="h-3 w-3" /> Waiting {waitingFor(r.submitted_at)}
                            </span>
                          )}
                          {r.status !== "pending" && r.updated_at && (
                            <span>Updated {new Date(r.updated_at).toLocaleString()}</span>
                          )}
                        </div>
                      </div>
                      <Button size="sm" asChild>
                        <Link to={`/admin/reels/${r.id}`}>Review</Link>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" /> Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reports queue                                                       */
/* ------------------------------------------------------------------ */

function ReportsQueue({ canReview, onChanged }: { canReview: boolean; onChanged: () => void }) {
  const { toast } = useToast();
  const [status, setStatus] = useState<"open" | "dismissed" | "actioned" | "all">("open");
  const [items, setItems] = useState<ReelReportRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolving, setResolving] = useState<ReelReportRow | null>(null);
  const [resolution, setResolution] = useState<"dismissed" | "actioned">("dismissed");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await reelsAdmin.reports(status, PAGE_SIZE, page * PAGE_SIZE);
      setItems(res.items); setTotal(res.total);
    } catch (e) {
      setError(adminError(e)); setItems([]); setTotal(0);
    } finally { setLoading(false); }
  }, [status, page]);

  useEffect(() => { void load(); }, [load]);

  const submitResolution = async () => {
    if (!resolving) return;
    setBusy(true);
    try {
      await reelsAdmin.resolveReport(resolving.id, resolution, notes);
      toast({ title: resolution === "dismissed" ? "Report dismissed" : "Report marked actioned" });
      setResolving(null); setNotes("");
      await load(); onChanged();
    } catch (e) {
      toast({ title: "Couldn't resolve report", description: adminError(e), variant: "destructive" });
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <Tabs value={status} onValueChange={(v) => { setStatus(v as typeof status); setPage(0); }}>
        <TabsList>
          <TabsTrigger value="open">Open</TabsTrigger>
          <TabsTrigger value="dismissed">Dismissed</TabsTrigger>
          <TabsTrigger value="actioned">Actioned</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 rounded-lg bg-muted animate-pulse" />)}
            </div>
          ) : error ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" size="sm" onClick={() => void load()}>Try again</Button>
            </div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              {status === "open" ? "No open reports." : "Nothing here yet."}
            </div>
          ) : (
            <ul className="divide-y">
              {items.map((r) => (
                <li key={r.id} className="p-4 flex items-start gap-4">
                  <ReelPoster path={r.reel_thumbnail_path} className="h-20 w-14 rounded-md shrink-0" />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/admin/reels/${r.reel_id}`} className="font-medium hover:underline truncate max-w-[22rem]">
                        {r.reel_title}
                      </Link>
                      <Badge variant="outline">{REPORT_REASON_LABEL[r.reason] ?? r.reason}</Badge>
                      <Badge variant="outline" className={STATUS_TONE[r.reel_status]}>{STATUS_LABEL[r.reel_status]}</Badge>
                      {r.reel_open_reports > 1 && (
                        <Badge variant="destructive">{r.reel_open_reports} open reports on this reel</Badge>
                      )}
                    </div>
                    {r.details && <p className="text-xs text-muted-foreground line-clamp-3">“{r.details}”</p>}
                    <p className="text-xs text-muted-foreground">
                      Reported {new Date(r.created_at).toLocaleString()}
                      {r.status !== "open" && (
                        <> · {r.status === "dismissed" ? "Dismissed" : "Actioned"} by {r.reviewer_name || "staff"} on {r.reviewed_at ? new Date(r.reviewed_at).toLocaleString() : "—"}</>
                      )}
                    </p>
                    {r.resolution_notes && (
                      <p className="text-xs text-muted-foreground">Staff note: {r.resolution_notes}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <Button size="sm" variant="outline" asChild><Link to={`/admin/reels/${r.reel_id}`}>Open reel</Link></Button>
                    {r.status === "open" && canReview && (
                      <Button size="sm" onClick={() => { setResolving(r); setResolution("dismissed"); setNotes(""); }}>
                        Resolve
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={(page + 1) * PAGE_SIZE >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      <Dialog open={!!resolving} onOpenChange={(o) => !o && setResolving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolve report</DialogTitle>
            <DialogDescription>
              Resolving records the outcome — the report itself is preserved for operational history.
              To remove the reel from public surfaces, archive it from the review screen.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Select value={resolution} onValueChange={(v) => setResolution(v as typeof resolution)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="dismissed">Dismiss — no action needed</SelectItem>
                <SelectItem value="actioned">Actioned — the reel was dealt with</SelectItem>
              </SelectContent>
            </Select>
            <Textarea
              placeholder="Internal resolution note (optional, staff-only)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolving(null)} disabled={busy}>Cancel</Button>
            <Button onClick={submitResolution} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Save resolution
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
