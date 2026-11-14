import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Briefcase, Plus, FileText, Bell, Bookmark, Eye, Users, Pencil, Megaphone, RotateCcw, AlertTriangle,
} from "lucide-react";
import StatusBadge, { type AnyStatus } from "@/components/dashboard/StatusBadge";
import StatCard from "@/components/dashboard/StatCard";
import EmptyState from "@/components/dashboard/EmptyState";
import { toast } from "sonner";
import {
  getEmployerApplications, getEmployerPerformance, getMyApplications, getMyEmployer, getMyJobAlerts,
  getMyJobs, jobsErrorMessage, getSavedJobs, renewJob, repostJob, updateApplicationStatus,
  type CandidateApplication, type EmployerApplication, type EmployerJobPerformance, type EmployerProfile,
  type JobAlertRow, type MyJob, type SavedJobRow,
} from "@/lib/jobs/api";

const DAY = 86_400_000;
const STATUS_MAP: Record<string, AnyStatus> = {
  approved: "live", archived: "paused", draft: "draft", pending: "pending",
  rejected: "rejected", expired: "expired", applied: "applied", viewed: "viewed",
  shortlisted: "shortlisted", hired: "hired", new: "new",
};
const badgeStatus = (s: string | null | undefined): AnyStatus => STATUS_MAP[s ?? ""] ?? "draft";

const daysLeft = (iso: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / DAY) : null);

export default function DashboardJobs() {
  const [mode, setMode] = useState<"seeker" | "employer">("seeker");
  const [tab, setTab] = useState("applications");

  const [apps, setApps] = useState<CandidateApplication[]>([]);
  const [saved, setSaved] = useState<SavedJobRow[]>([]);
  const [alerts, setAlerts] = useState<JobAlertRow[]>([]);
  const [seekerLoading, setSeekerLoading] = useState(true);

  const [employer, setEmployer] = useState<EmployerProfile | null>(null);
  const [jobs, setJobs] = useState<MyJob[]>([]);
  const [perf, setPerf] = useState<Map<string, EmployerJobPerformance>>(new Map());
  const [applicants, setApplicants] = useState<EmployerApplication[]>([]);
  const [employerLoading, setEmployerLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      getMyApplications().catch(() => []),
      getSavedJobs().catch(() => []),
      getMyJobAlerts().catch(() => []),
    ]).then(([a, s, al]) => {
      if (!alive) return;
      setApps(a); setSaved(s); setAlerts(al); setSeekerLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const loadEmployer = useCallback(async () => {
    setEmployerLoading(true);
    try {
      const [e, j, p, ap] = await Promise.all([
        getMyEmployer().catch(() => null),
        getMyJobs().catch(() => []),
        getEmployerPerformance().catch(() => []),
        getEmployerApplications().catch(() => []),
      ]);
      setEmployer(e); setJobs(j); setApplicants(ap);
      setPerf(new Map((p as EmployerJobPerformance[]).map((r) => [r.job_id, r])));
    } finally {
      setEmployerLoading(false);
    }
  }, []);

  useEffect(() => { if (mode === "employer") void loadEmployer(); }, [mode, loadEmployer]);

  const shortlisted = useMemo(() => applicants.filter((a) => a.status === "shortlisted"), [applicants]);
  const totalViews = useMemo(() => jobs.reduce((s, j) => s + (perf.get(j.id)?.views ?? j.view_count ?? 0), 0), [jobs, perf]);

  const act = async (id: string, fn: (id: string) => Promise<unknown>, msg: string) => {
    setBusy(id);
    try { await fn(id); toast.success(msg); await loadEmployer(); }
    catch (e: any) { toast.error(jobsErrorMessage(e, "Action failed")); }
    finally { setBusy(null); }
  };

  const setApplicantStatus = async (id: string, status: string) => {
    try {
      await updateApplicationStatus(id, status);
      setApplicants((p) => p.map((a) => (a.id === id ? { ...a, status } : a)));
      toast.success("Applicant updated");
    } catch (e: any) { toast.error(jobsErrorMessage(e, "Could not update the applicant")); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Jobs</h1>
          <p className="text-sm text-muted-foreground">Track applications and alerts as a seeker — or post and review applicants as an employer.</p>
        </div>
        <div className="flex gap-2">
          <Button variant={mode === "seeker" ? "secondary" : "ghost"} onClick={() => { setMode("seeker"); setTab("applications"); }}>I'm a seeker</Button>
          <Button variant={mode === "employer" ? "secondary" : "ghost"} onClick={() => { setMode("employer"); setTab("posts"); }}>I'm hiring</Button>
        </div>
      </div>

      {mode === "seeker" ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard icon={FileText} label="Applications" value={apps.length} hint={`${apps.filter((a) => a.status === "shortlisted").length} shortlisted`} />
            <StatCard icon={Bookmark} label="Saved jobs" value={saved.length} href="/jobs/saved" />
            <StatCard icon={Bell} label="Active alerts" value={alerts.filter((a) => a.is_active).length} href="/jobs/alerts" />
            <StatCard icon={Briefcase} label="Open matches" value={saved.filter((s) => s.status === "approved").length} hint="saved & still hiring" />
          </div>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="applications">My Applications</TabsTrigger>
              <TabsTrigger value="saved">Saved Jobs</TabsTrigger>
              <TabsTrigger value="alerts">Job Alerts</TabsTrigger>
              <TabsTrigger value="profile">Job Profile</TabsTrigger>
            </TabsList>

            <TabsContent value="applications" className="mt-4">
              {seekerLoading ? (
                <p className="text-sm text-muted-foreground py-8 text-center">Loading…</p>
              ) : apps.length === 0 ? (
                <EmptyState icon={FileText} title="No applications yet" description="Apply to jobs to track their status here. Add a resume to apply faster next time." ctaLabel="Browse jobs" ctaHref="/jobs" />
              ) : (
                <div className="space-y-2">
                  {apps.map((a) => (
                    <Card key={a.id}>
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <StatusBadge status={badgeStatus(a.status)} />
                            <span className="text-xs text-muted-foreground">Applied {new Date(a.applied_at).toLocaleDateString()}</span>
                          </div>
                          <div className="font-medium mt-0.5">{a.job_title}</div>
                          <div className="text-xs text-muted-foreground">{a.employer_name ?? "Employer"}</div>
                        </div>
                        <Button asChild size="sm" variant="outline"><Link to={`/jobs/${a.job_slug}`}>View</Link></Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="saved" className="mt-4">
              {saved.length === 0 ? (
                <EmptyState icon={Bookmark} title="No saved jobs yet" description="Shortlist roles while you browse and they'll appear here." ctaLabel="Browse jobs" ctaHref="/jobs/search" />
              ) : (
                <div className="space-y-2">
                  {saved.map((s) => (
                    <Card key={s.job_id}>
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="font-medium">{s.title}</div>
                          <div className="text-xs text-muted-foreground">
                            {s.employer_name ?? "Employer"} · {[s.city, s.state].filter(Boolean).join(", ") || "—"}
                            {s.status !== "approved" && <span className="text-destructive"> · no longer open</span>}
                          </div>
                        </div>
                        <Button asChild size="sm" variant="outline"><Link to={`/jobs/${s.slug}`}>View</Link></Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="alerts" className="mt-4">
              {alerts.length === 0 ? (
                <EmptyState icon={Bell} title="No job alerts yet" description="Create an alert to get matched to jobs by role, location, and category." ctaLabel="Create alert" ctaHref="/jobs/alerts" />
              ) : (
                <div className="space-y-2">
                  {alerts.map((a) => (
                    <Card key={a.id}>
                      <CardContent className="p-4 flex items-center justify-between gap-3">
                        <div className="text-sm">
                          <span className="font-medium">{a.keyword || "All jobs"}</span>
                          <span className="text-muted-foreground"> · {a.category_slug ?? "all categories"}{a.city ? ` · ${a.city}` : ""} · {a.frequency}</span>
                        </div>
                        <Button asChild size="sm" variant="outline"><Link to="/jobs/alerts">Manage</Link></Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="profile" className="mt-4">
              <Card>
                <CardContent className="p-5 space-y-3">
                  <h3 className="font-semibold">Job seeker profile</h3>
                  <p className="text-sm text-muted-foreground">Upload a resume, set your preferred role and location, and let employers find you.</p>
                  <div className="flex gap-2">
                    <Button asChild><Link to="/jobs/profile">Open profile</Link></Button>
                    <Button asChild variant="outline"><Link to="/jobs/profile">Upload resume</Link></Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard icon={Briefcase} label="Job posts" value={jobs.length} hint={`${jobs.filter((j) => j.status === "approved").length} live`} />
            <StatCard icon={Eye} label="Views" value={totalViews} hint="all published posts" />
            <StatCard icon={Users} label="Applicants" value={applicants.length} hint={`${shortlisted.length} shortlisted`} tone="warn" />
            <StatCard icon={Megaphone} label="Expiring soon" value={jobs.filter((j) => j.status === "approved" && (daysLeft(j.expires_at) ?? 99) <= 7).length} hint="renew to stay live" />
          </div>

          <div className="flex justify-end gap-2">
            {!employer && <Button asChild variant="outline"><Link to="/employer/company">Create company profile</Link></Button>}
            <Button asChild><Link to="/jobs/post"><Plus className="h-4 w-4 mr-1.5" />Post a job</Link></Button>
          </div>

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="posts">My Job Posts</TabsTrigger>
              <TabsTrigger value="applicants">Applicants</TabsTrigger>
              <TabsTrigger value="shortlist">Shortlisted</TabsTrigger>
            </TabsList>

            <TabsContent value="posts" className="mt-4">
              {employerLoading ? (
                <p className="text-sm text-muted-foreground py-8 text-center">Loading…</p>
              ) : jobs.length === 0 ? (
                <EmptyState icon={Briefcase} title="No job posts yet" description="Post your first role and start collecting applications." ctaLabel="Post a job" ctaHref="/jobs/post" />
              ) : (
                <div className="space-y-2">
                  {jobs.map((j) => {
                    const p = perf.get(j.id);
                    const left = j.status === "approved" ? daysLeft(j.expires_at) : null;
                    const expiring = left !== null && left <= 7;
                    return (
                      <Card key={j.id}>
                        <CardContent className="p-4 flex flex-col md:flex-row gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <StatusBadge status={badgeStatus(j.status)} />
                              <span className="text-xs text-muted-foreground">{(j.type ?? "").replace("_", " ")}</span>
                              {expiring && (
                                <span className="text-xs text-amber-600 inline-flex items-center gap-1">
                                  <AlertTriangle className="h-3 w-3" />{left! <= 0 ? "Expires today" : `${left}d left`}
                                </span>
                              )}
                            </div>
                            <h3 className="font-medium mt-0.5">{j.title || "Untitled draft"}</h3>
                            <div className="text-xs text-muted-foreground">{j.location || [j.city, j.state].filter(Boolean).join(", ") || "—"}</div>
                            <div className="text-xs text-muted-foreground mt-1">
                              {p?.views ?? j.view_count ?? 0} views · {p?.applications ?? j.application_count ?? 0} applicants
                              {j.posted_at ? ` · posted ${new Date(j.posted_at).toLocaleDateString()}` : ""}
                            </div>
                            {j.status === "rejected" && j.rejection_reason && (
                              <p className="text-xs text-destructive mt-1">Needs changes: {j.rejection_reason}</p>
                            )}
                          </div>
                          <div className="flex md:flex-col gap-2 shrink-0">
                            <Button asChild size="sm" variant="outline"><Link to={`/jobs/post?id=${j.id}`}><Pencil className="h-3.5 w-3.5 mr-1" />Edit</Link></Button>
                            <Button asChild size="sm" variant="ghost"><Link to={`/employer/jobs/${j.id}/applicants`}><Users className="h-3.5 w-3.5 mr-1" />Applicants</Link></Button>
                            {expiring && (
                              <Button size="sm" disabled={busy === j.id} onClick={() => act(j.id, renewJob, "Posting renewed")}>
                                <RotateCcw className="h-3.5 w-3.5 mr-1" />Renew
                              </Button>
                            )}
                            {(j.status === "expired" || j.status === "archived") && (
                              <Button size="sm" disabled={busy === j.id} onClick={() => act(j.id, repostJob, "Reposted for review")}>
                                <RotateCcw className="h-3.5 w-3.5 mr-1" />Repost
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            <TabsContent value="applicants" className="mt-4">
              {applicants.length === 0 ? (
                <EmptyState icon={Users} title="No applicants yet" description="Once candidates apply to your jobs, they'll show up here." />
              ) : (
                <div className="space-y-2">
                  {applicants.map((a) => (
                    <Card key={a.id}>
                      <CardContent className="p-4 flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium">{a.applicant_name ?? "Candidate"}</span>
                            <StatusBadge status={badgeStatus(a.status)} />
                          </div>
                          <div className="text-xs text-muted-foreground">{a.job_title} · applied {new Date(a.applied_at).toLocaleDateString()}</div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          {a.resume_url && <Button asChild size="sm" variant="outline"><a href={a.resume_url} target="_blank" rel="noreferrer">Resume</a></Button>}
                          {a.status !== "shortlisted" && <Button size="sm" onClick={() => setApplicantStatus(a.id, "shortlisted")}>Shortlist</Button>}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="shortlist" className="mt-4">
              {shortlisted.length === 0 ? (
                <EmptyState icon={Users} title="Nobody shortlisted yet" description="Shortlist promising candidates to keep them in one place." />
              ) : (
                <div className="space-y-2">
                  {shortlisted.map((a) => (
                    <Card key={a.id}>
                      <CardContent className="p-4 flex items-center justify-between">
                        <div>
                          <div className="font-medium">{a.applicant_name ?? "Candidate"}</div>
                          <div className="text-xs text-muted-foreground">{a.job_title} · applied {new Date(a.applied_at).toLocaleDateString()}</div>
                        </div>
                        {a.applicant_email && (
                          <Button asChild size="sm"><a href={`mailto:${a.applicant_email}`}>Message</a></Button>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </>
      )}
    </div>
  );
}
