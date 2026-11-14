import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import Can, { useCan } from "@/components/admin/Can";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { relativeTime } from "@/lib/news/workspace";
import {
  ASSIGNMENT_STATUS_TONE, CONTRIBUTOR_STATUS_TONE, coverageHealth, newsOps,
  type ActivationFunnel, type AgingRow, type AssignmentRow, type ContributorRow,
  type ContributorStatus, type CoverageRow, type EditorWorkloadRow, type InvitationRow,
  type OpsPipeline, type SearchGapRow,
} from "@/lib/news/ops";
import {
  AlertTriangle, CheckCircle2, ClipboardList, Copy, Loader2, RefreshCw, UserPlus, Users,
} from "lucide-react";

const AGING_BUCKETS: { key: string; label: string; metric: keyof OpsPipeline }[] = [
  { key: "long_review", label: "Waiting too long in review", metric: "long_review" },
  { key: "approved_unscheduled", label: "Approved but not scheduled", metric: "approved_unscheduled" },
  { key: "stale_drafts", label: "Stale drafts", metric: "stale_drafts" },
  { key: "stale_returned", label: "Returned and untouched", metric: "stale_returned" },
];

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "warn" | "good" }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone === "warn" ? "text-destructive" : tone === "good" ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}`}>
        {value}
      </p>
    </div>
  );
}

export default function AdminNewsOperations() {
  const { toast } = useToast();
  const canManage = useCan("news", "edit");

  const [pipeline, setPipeline] = useState<OpsPipeline | null>(null);
  const [funnel, setFunnel] = useState<ActivationFunnel | null>(null);
  const [workload, setWorkload] = useState<EditorWorkloadRow[]>([]);
  const [bucket, setBucket] = useState<string>("long_review");
  const [aging, setAging] = useState<AgingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [contributors, setContributors] = useState<ContributorRow[]>([]);
  const [cSearch, setCSearch] = useState("");
  const [cStatus, setCStatus] = useState<string>("all");
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);

  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [aStatus, setAStatus] = useState<string>("open");

  const [dimension, setDimension] = useState<"section" | "topic" | "location">("section");
  const [coverage, setCoverage] = useState<CoverageRow[]>([]);
  const [gaps, setGaps] = useState<SearchGapRow[]>([]);

  const [busy, setBusy] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);

  const fail = useCallback((e: unknown) => {
    const msg = e instanceof Error ? e.message : "Something went wrong.";
    toast({ title: "Action failed", description: msg, variant: "destructive" });
  }, [toast]);

  const loadOverview = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [p, f, w] = await Promise.all([
        newsOps.pipeline(), newsOps.funnel(), newsOps.editorWorkload(),
      ]);
      setPipeline(p); setFunnel(f); setWorkload(w);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load newsroom operations.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadOverview(); }, [loadOverview]);

  useEffect(() => { newsOps.aging(bucket).then(setAging).catch(() => setAging([])); }, [bucket, loading]);

  const loadContributors = useCallback(async () => {
    try {
      const [rows, inv] = await Promise.all([
        newsOps.contributors({ search: cSearch || null, status: cStatus === "all" ? null : cStatus }),
        newsOps.invitations(),
      ]);
      setContributors(rows); setInvitations(inv);
    } catch (e) { fail(e); }
  }, [cSearch, cStatus, fail]);

  useEffect(() => {
    const t = setTimeout(() => { void loadContributors(); }, 250);
    return () => clearTimeout(t);
  }, [loadContributors]);

  const loadAssignments = useCallback(async () => {
    try {
      setAssignments(await newsOps.assignments({ status: aStatus === "all" ? null : aStatus }));
    } catch (e) { fail(e); }
  }, [aStatus, fail]);

  useEffect(() => { void loadAssignments(); }, [loadAssignments]);

  const loadCoverage = useCallback(async () => {
    try {
      const [c, g] = await Promise.all([newsOps.coverage(dimension), newsOps.searchGaps()]);
      setCoverage(c); setGaps(g);
    } catch (e) { fail(e); }
  }, [dimension, fail]);

  useEffect(() => { void loadCoverage(); }, [loadCoverage]);

  const run = async (key: string, fn: () => Promise<unknown>, done?: string) => {
    setBusy(key);
    try {
      await fn();
      if (done) toast({ title: done });
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const gapRows = useMemo(() => coverage.filter((r) => coverageHealth(r) !== "healthy"), [coverage]);

  if (loading) {
    return (
      <div className="p-6">
        <AdminPageHeader title="News Operations" description="Loading newsroom operations…" />
        <div className="flex items-center gap-2 text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Fetching pipeline health
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <AdminPageHeader title="News Operations" />
        <Card><CardContent className="p-6 space-y-3">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="outline" onClick={() => void loadOverview()}>Try again</Button>
        </CardContent></Card>
      </div>
    );
  }

  return (
    <div className="p-6">
      <AdminPageHeader
        title="News Operations"
        description="Newsroom throughput, contributor supply, assignments and coverage gaps."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadOverview()}>
            <RefreshCw className="h-4 w-4 mr-1.5" /> Refresh
          </Button>
        }
      />

      <Tabs defaultValue="pipeline" className="space-y-4">
        <TabsList>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="contributors">Contributors</TabsTrigger>
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="coverage">Coverage</TabsTrigger>
        </TabsList>

        {/* ---------------- Pipeline ---------------- */}
        <TabsContent value="pipeline" className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Published (7d)" value={pipeline?.published_7d ?? 0} tone="good" />
            <Stat label="In review" value={pipeline?.states?.in_review ?? 0} />
            <Stat label="Unassigned in review" value={pipeline?.unassigned_review ?? 0}
              tone={(pipeline?.unassigned_review ?? 0) > 0 ? "warn" : undefined} />
            <Stat label="Overdue assignments" value={pipeline?.assignments.overdue ?? 0}
              tone={(pipeline?.assignments.overdue ?? 0) > 0 ? "warn" : undefined} />
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" /> Needs attention
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {AGING_BUCKETS.map((b) => (
                  <Button
                    key={b.key}
                    size="sm"
                    variant={bucket === b.key ? "default" : "outline"}
                    onClick={() => setBucket(b.key)}
                  >
                    {b.label}
                    <span className="ml-1.5 text-xs opacity-80">{(pipeline as any)?.[b.metric] ?? 0}</span>
                  </Button>
                ))}
              </div>
              {aging.length === 0 ? (
                <p className="text-sm text-muted-foreground flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Nothing is stuck in this bucket.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Story</TableHead>
                      <TableHead>Section</TableHead>
                      <TableHead>Byline</TableHead>
                      <TableHead>Editor</TableHead>
                      <TableHead className="text-right">Waiting</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {aging.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium max-w-[320px] truncate">
                          <Link className="hover:underline" to={`/dashboard/news/${r.id}`}>{r.title}</Link>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{r.category ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{r.author_name ?? "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{r.editor_name ?? "Unassigned"}</TableCell>
                        <TableCell className="text-right tabular-nums">{Math.round(r.age_hours)}h</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Editor workload</CardTitle></CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Editor</TableHead>
                      <TableHead className="text-right">Contributors</TableHead>
                      <TableHead className="text-right">In review</TableHead>
                      <TableHead className="text-right">Published 30d</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {workload.map((w) => (
                      <TableRow key={w.editor_id}>
                        <TableCell className="font-medium">{w.editor_name ?? "Unnamed"}</TableCell>
                        <TableCell className="text-right tabular-nums">{w.contributors}</TableCell>
                        <TableCell className="text-right tabular-nums">{w.awaiting_review}</TableCell>
                        <TableCell className="text-right tabular-nums">{w.published_30d}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Contributor activation funnel</CardTitle></CardHeader>
              <CardContent className="grid grid-cols-2 gap-3">
                {funnel && Object.entries({
                  Prospects: funnel.prospects, Contacted: funnel.contacted, Invited: funnel.invited,
                  Accepted: funnel.accepted, Active: funnel.active, "First draft": funnel.first_draft,
                  "First published": funnel.first_published,
                  "Dormant actives": pipeline?.contributors.inactive_signal ?? 0,
                }).map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-muted/50 px-3 py-2">
                    <p className="text-xs text-muted-foreground">{k}</p>
                    <p className="text-lg font-semibold tabular-nums">{v as number}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ---------------- Contributors ---------------- */}
        <TabsContent value="contributors" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Search contributors by name or email"
              value={cSearch}
              onChange={(e) => setCSearch(e.target.value)}
              className="max-w-xs"
            />
            <Select value={cStatus} onValueChange={setCStatus}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["all", "prospect", "invited", "active", "inactive", "suspended", "archived"].map((s) => (
                  <SelectItem key={s} value={s}>{s === "all" ? "All statuses" : s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Can resource="news" action="edit">
              <NewContributorDialog onCreated={() => void loadContributors()} onError={fail} />
            </Can>
          </div>

          {contributors.length === 0 ? (
            <Card><CardContent className="p-8 text-center space-y-2">
              <Users className="h-6 w-6 mx-auto text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No contributors match these filters.</p>
            </CardContent></Card>
          ) : (
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Contributor</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Coverage</TableHead>
                    <TableHead>Editor</TableHead>
                    <TableHead className="text-right">Published</TableHead>
                    <TableHead className="text-right">Last active</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contributors.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <div className="font-medium">{c.display_name}</div>
                        <div className="text-xs text-muted-foreground">{c.contact_email ?? "No email"}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={CONTRIBUTOR_STATUS_TONE[c.status]}>{c.status}</Badge>
                        {c.is_inactive_signal && (
                          <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">dormant</div>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[220px]">
                        {[...c.sections, ...c.states].slice(0, 4).join(", ") || "Not set"}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">{c.primary_editor_name ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{c.published_count}</TableCell>
                      <TableCell className="text-right text-muted-foreground text-sm">
                        {relativeTime(c.last_activity_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Can resource="news" action="edit">
                          <div className="flex justify-end gap-1.5">
                            {c.status !== "active" && (
                              <Button
                                size="sm" variant="outline"
                                disabled={busy === `inv-${c.id}` || !c.contact_email}
                                onClick={() => void run(`inv-${c.id}`, async () => {
                                  const res = await newsOps.invite(c.id);
                                  setInviteLink(`${window.location.origin}/news/invite/${res.token}`);
                                  await loadContributors();
                                }, "Invitation created")}
                              >
                                <UserPlus className="h-3.5 w-3.5 mr-1" /> Invite
                              </Button>
                            )}
                            {c.status === "active" && (
                              <Button
                                size="sm" variant="ghost"
                                disabled={busy === `off-${c.id}`}
                                onClick={() => void run(`off-${c.id}`, async () => {
                                  await newsOps.setContributorStatus(c.id, "inactive");
                                  await loadContributors();
                                }, "Contributor deactivated")}
                              >
                                Deactivate
                              </Button>
                            )}
                          </div>
                        </Can>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent></Card>
          )}

          {inviteLink && (
            <Card className="border-emerald-500/40">
              <CardContent className="p-4 flex items-center gap-3">
                <p className="text-sm flex-1 break-all">{inviteLink}</p>
                <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(inviteLink); toast({ title: "Invitation link copied" }); }}>
                  <Copy className="h-3.5 w-3.5 mr-1" /> Copy
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setInviteLink(null)}>Dismiss</Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Invitations</CardTitle></CardHeader>
            <CardContent className="p-0">
              {invitations.length === 0 ? (
                <p className="text-sm text-muted-foreground px-6 pb-6">No invitations have been sent yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invitee</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Sent by</TableHead>
                      <TableHead className="text-right">Expires</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invitations.map((i) => (
                      <TableRow key={i.id}>
                        <TableCell>
                          <div className="font-medium">{i.display_name ?? "—"}</div>
                          <div className="text-xs text-muted-foreground">{i.email}</div>
                        </TableCell>
                        <TableCell><Badge variant="secondary">{i.status}</Badge></TableCell>
                        <TableCell className="text-sm text-muted-foreground">{i.invited_by_name ?? "—"}</TableCell>
                        <TableCell className="text-right text-sm text-muted-foreground">{relativeTime(i.expires_at)}</TableCell>
                        <TableCell className="text-right">
                          {i.status === "pending" && canManage && (
                            <Button
                              size="sm" variant="ghost"
                              disabled={busy === `rev-${i.id}`}
                              onClick={() => void run(`rev-${i.id}`, async () => {
                                await newsOps.revokeInvitation(i.id);
                                await loadContributors();
                              }, "Invitation revoked")}
                            >
                              Revoke
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------- Assignments ---------------- */}
        <TabsContent value="assignments" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={aStatus} onValueChange={setAStatus}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["all", "open", "assigned", "in_progress", "converted", "completed", "cancelled"].map((s) => (
                  <SelectItem key={s} value={s}>{s === "all" ? "All statuses" : s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Can resource="news" action="edit">
              <NewAssignmentDialog
                contributors={contributors.filter((c) => c.status === "active")}
                onCreated={() => void loadAssignments()}
                onError={fail}
              />
            </Can>
          </div>

          {assignments.length === 0 ? (
            <Card><CardContent className="p-8 text-center space-y-2">
              <ClipboardList className="h-6 w-6 mx-auto text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No assignments here yet. Create one from a coverage gap.</p>
            </CardContent></Card>
          ) : (
            <Card><CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Working title</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Assigned to</TableHead>
                    <TableHead>Section</TableHead>
                    <TableHead className="text-right">Due</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assignments.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium max-w-[300px] truncate">
                        {a.working_title}
                        {a.source_query && (
                          <div className="text-xs text-muted-foreground">from search: “{a.source_query}”</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={ASSIGNMENT_STATUS_TONE[a.status]}>{a.status}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{a.contributor_name ?? "Unassigned"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{a.category_slug ?? "—"}</TableCell>
                      <TableCell className="text-right text-sm text-muted-foreground">{a.due_date ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        {canManage && !["converted", "completed", "cancelled"].includes(a.status) && (
                          <Button
                            size="sm" variant="ghost"
                            disabled={busy === `can-${a.id}`}
                            onClick={() => void run(`can-${a.id}`, async () => {
                              await newsOps.cancelAssignment(a.id);
                              await loadAssignments();
                            }, "Assignment cancelled")}
                          >
                            Cancel
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent></Card>
          )}
        </TabsContent>

        {/* ---------------- Coverage ---------------- */}
        <TabsContent value="coverage" className="space-y-4">
          <div className="flex items-center gap-2">
            <Select value={dimension} onValueChange={(v) => setDimension(v as typeof dimension)}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="section">By section</SelectItem>
                <SelectItem value="topic">By topic</SelectItem>
                <SelectItem value="location">By state</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              {gapRows.length} of {coverage.length} need supply attention
            </p>
          </div>

          <Card><CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Beat</TableHead>
                  <TableHead className="text-right">Contributors</TableHead>
                  <TableHead className="text-right">Published 30d</TableHead>
                  <TableHead className="text-right">In flight</TableHead>
                  <TableHead className="text-right">Demand</TableHead>
                  <TableHead>Health</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {coverage.map((r) => {
                  const health = coverageHealth(r);
                  return (
                    <TableRow key={r.key}>
                      <TableCell className="font-medium">{r.label}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.active_contributors}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.published_recent}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.drafts + r.in_review + r.approved + r.scheduled}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{r.demand_views + r.demand_searches}</TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={
                            health === "gap" ? "bg-destructive/15 text-destructive"
                              : health === "thin" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          }
                        >
                          {health}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent></Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Reader demand with no story</CardTitle></CardHeader>
            <CardContent className="p-0">
              {gaps.length === 0 ? (
                <p className="text-sm text-muted-foreground px-6 pb-6">
                  No repeated zero-result searches in the last 30 days.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Search</TableHead>
                      <TableHead className="text-right">Zero results</TableHead>
                      <TableHead className="text-right">Sessions</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gaps.map((g) => (
                      <TableRow key={g.query}>
                        <TableCell className="font-medium">{g.query}</TableCell>
                        <TableCell className="text-right tabular-nums">{g.zero_results}</TableCell>
                        <TableCell className="text-right tabular-nums">{g.sessions}</TableCell>
                        <TableCell className="text-right">
                          {canManage && (g.has_assignment ? (
                            <span className="text-xs text-muted-foreground">assigned</span>
                          ) : (
                            <Button
                              size="sm" variant="outline"
                              disabled={busy === `gap-${g.query}`}
                              onClick={() => void run(`gap-${g.query}`, async () => {
                                await newsOps.createAssignment({
                                  working_title: g.query,
                                  source_kind: "search_gap",
                                  source_query: g.query,
                                  brief: `Readers searched “${g.query}” ${g.zero_results} times with no results.`,
                                });
                                await Promise.all([loadAssignments(), loadCoverage()]);
                              }, "Assignment created")}
                            >
                              Create assignment
                            </Button>
                          ))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function NewContributorDialog({ onCreated, onError }: { onCreated: () => void; onError: (e: unknown) => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ display_name: "", contact_email: "", state_code: "", coverage_interest: "" });

  const submit = async () => {
    setSaving(true);
    try {
      await newsOps.upsertContributor({ ...form, source: "staff_recruitment" });
      setOpen(false);
      setForm({ display_name: "", contact_email: "", state_code: "", coverage_interest: "" });
      onCreated();
    } catch (e) { onError(e); } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm"><UserPlus className="h-4 w-4 mr-1.5" /> Add contributor</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add a contributor prospect</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Name</Label>
            <Input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></div>
          <div><Label>Email</Label>
            <Input type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} /></div>
          <div><Label>State code</Label>
            <Input maxLength={2} value={form.state_code} onChange={(e) => setForm({ ...form, state_code: e.target.value.toUpperCase() })} /></div>
          <div><Label>Coverage interest</Label>
            <Textarea rows={3} value={form.coverage_interest} onChange={(e) => setForm({ ...form, coverage_interest: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button disabled={saving || !form.display_name.trim()} onClick={() => void submit()}>
            {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NewAssignmentDialog({
  contributors, onCreated, onError,
}: { contributors: ContributorRow[]; onCreated: () => void; onError: (e: unknown) => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ working_title: "", brief: "", contributor_id: "", due_date: "" });

  const submit = async (force = false) => {
    setSaving(true);
    try {
      await newsOps.createAssignment({
        working_title: form.working_title,
        brief: form.brief,
        contributor_id: form.contributor_id || null,
        due_date: form.due_date || null,
      }, force);
      setOpen(false);
      setForm({ working_title: "", brief: "", contributor_id: "", due_date: "" });
      onCreated();
    } catch (e) { onError(e); } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><ClipboardList className="h-4 w-4 mr-1.5" /> New assignment</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Create an assignment</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Working title</Label>
            <Input value={form.working_title} onChange={(e) => setForm({ ...form, working_title: e.target.value })} /></div>
          <div><Label>Brief</Label>
            <Textarea rows={3} value={form.brief} onChange={(e) => setForm({ ...form, brief: e.target.value })} /></div>
          <div><Label>Assign to</Label>
            <Select value={form.contributor_id || "none"} onValueChange={(v) => setForm({ ...form, contributor_id: v === "none" ? "" : v })}>
              <SelectTrigger><SelectValue placeholder="Leave open" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Leave open</SelectItem>
                {contributors.map((c) => <SelectItem key={c.id} value={c.id}>{c.display_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label>Due date</Label>
            <Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button disabled={saving || !form.working_title.trim()} onClick={() => void submit(false)}>
            {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />} Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
