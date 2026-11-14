import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import {
  closeJob, jobsErrorMessage, getEmployerPerformance, getMyEmployer, getMyJobs, renewJob, repostJob, submitJobForReview,
  type EmployerJobPerformance, type EmployerProfile, type MyJob,
} from "@/lib/jobs/api";
import { Briefcase, Eye, Users, BarChart3, Plus, ShieldCheck, CheckCircle2, Circle, AlertTriangle, RotateCcw } from "lucide-react";
import { toast } from "sonner";

const STATUS_STYLES: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  pending: "bg-accent/15 text-accent-foreground",
  approved: "bg-primary/10 text-primary",
  rejected: "bg-destructive/10 text-destructive",
  archived: "bg-muted text-muted-foreground",
  expired: "bg-muted text-muted-foreground",
};

const DAY = 86_400_000;
/** Days remaining before a live posting drops out of public discovery. */
const daysLeft = (iso: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / DAY) : null);

const EmployerDashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const [employer, setEmployer] = useState<EmployerProfile | null>(null);
  const [jobs, setJobs] = useState<MyJob[]>([]);
  const [perf, setPerf] = useState<Map<string, EmployerJobPerformance>>(new Map());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([getMyEmployer(), getMyJobs(), getEmployerPerformance().catch(() => [])])
      .then(([e, j, p]) => {
        setEmployer(e); setJobs(j);
        setPerf(new Map((p as EmployerJobPerformance[]).map((r) => [r.job_id, r])));
      })
      .catch((e) => toast.error(e instanceof Error ? e.message : "Could not load your jobs"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    load();
  }, [user?.id]);

  const stats = useMemo(() => {
    const active = jobs.filter((j) => j.status === "approved").length;
    const views = jobs.reduce((s, j) => s + (perf.get(j.id)?.views ?? j.view_count ?? 0), 0);
    const apps = jobs.reduce((s, j) => s + (perf.get(j.id)?.applications ?? j.application_count ?? 0), 0);
    return [
      { icon: Briefcase, label: "Published jobs", value: active },
      { icon: Eye, label: "Total views", value: views },
      { icon: Users, label: "Applicants", value: apps },
      { icon: BarChart3, label: "Drafts & pending", value: jobs.filter((j) => j.status === "draft" || j.status === "pending").length },
    ];
  }, [jobs, perf]);

  /* Activation onboarding — the shortest honest path to a live posting. */
  const checklist = useMemo(() => ([
    { label: "Create your company profile", done: !!employer, href: "/employer/company" },
    { label: "Add company details (logo, about, website)", done: !!(employer?.about || employer?.logo || employer?.website), href: "/employer/company" },
    { label: "Create your first job post", done: jobs.length > 0, href: "/jobs/post" },
    { label: "Submit a job for review", done: jobs.some((j) => j.status !== "draft"), href: "/jobs/post" },
    { label: "Get your first job published", done: jobs.some((j) => j.status === "approved"), href: "/jobs/post" },
  ]), [employer, jobs]);
  const checklistDone = checklist.filter((c) => c.done).length;

  const submit = async (id: string) => {
    try {
      setBusy(id);
      await submitJobForReview(id);
      toast.success("Submitted for review");
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not submit");
    } finally { setBusy(null); }
  };

  const close = async (id: string) => {
    try {
      setBusy(id);
      await closeJob(id);
      toast.success("Job closed");
      load();
    } catch (e) {
      toast.error(jobsErrorMessage(e, "Could not close job"));
    } finally { setBusy(null); }
  };

  const renew = async (id: string) => {
    try {
      setBusy(id);
      await renewJob(id);
      toast.success("Posting renewed", { description: "It stays live for another cycle." });
      load();
    } catch (e) {
      toast.error(jobsErrorMessage(e, "Could not renew this job"));
    } finally { setBusy(null); }
  };

  const repost = async (id: string) => {
    try {
      setBusy(id);
      await repostJob(id);
      toast.success("Reposted", { description: "The refreshed post goes through review before it's public again." });
      load();
    } catch (e) {
      toast.error(jobsErrorMessage(e, "Could not repost this job"));
    } finally { setBusy(null); }
  };


  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center">
          <h1 className="text-2xl font-bold">Sign in to manage your jobs</h1>
          <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Employer Dashboard</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {employer ? (
                <>
                  {employer.name}
                  {employer.verified && <span className="ml-2 inline-flex items-center gap-1 text-primary"><ShieldCheck className="h-3.5 w-3.5" />Verified</span>}
                </>
              ) : "Set up your employer profile to start posting."}
            </p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline"><Link to="/employer/company">{employer ? "Edit company" : "Create company"}</Link></Button>
            <Button asChild variant="hero"><Link to="/jobs/post"><Plus className="h-4 w-4" /> Post a job</Link></Button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="rounded-2xl bg-card border border-border/60 p-5">
                <Icon className="h-5 w-5 text-primary" />
                <div className="mt-3 text-2xl font-bold">{s.value}</div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
              </div>
            );
          })}
        </div>

        {checklistDone < checklist.length && (
          <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5 mb-8">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="font-semibold">Get your first role in front of the community</h2>
              <span className="text-xs text-muted-foreground">{checklistDone} of {checklist.length} complete</span>
            </div>
            <div className="mt-3 grid sm:grid-cols-2 gap-2">
              {checklist.map((c) => (
                <Link key={c.label} to={c.href} className="flex items-center gap-2 text-sm hover:text-primary">
                  {c.done ? <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" /> : <Circle className="h-4 w-4 text-muted-foreground shrink-0" />}
                  <span className={c.done ? "text-muted-foreground line-through" : ""}>{c.label}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="rounded-2xl bg-card border border-border/60 overflow-hidden">
          <div className="p-5 border-b border-border/60 flex items-center justify-between">
            <h2 className="font-semibold">Your jobs</h2>
            <span className="text-xs text-muted-foreground">{jobs.length} total</span>
          </div>
          {loading ? (
            <div className="p-10 text-center text-sm text-muted-foreground">Loading…</div>
          ) : jobs.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-muted-foreground mb-4">No job postings yet.</p>
              <Button asChild variant="hero"><Link to="/jobs/post">Create your first job</Link></Button>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {jobs.map((j) => {
                const p = perf.get(j.id);
                const left = j.status === "approved" ? daysLeft(j.expires_at) : null;
                const expiringSoon = left !== null && left <= 7;
                return (
                <div key={j.id} className="p-5 flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-0">
                    {j.status === "approved" ? (
                      <Link to={`/jobs/${j.slug}`} className="font-semibold hover:text-primary block truncate">{j.title}</Link>
                    ) : (
                      <span className="font-semibold block truncate">{j.title || "Untitled draft"}</span>
                    )}
                    <div className="text-xs text-muted-foreground">
                      {[j.location, j.category_slug].filter(Boolean).join(" · ") || "Incomplete"}
                    </div>
                    {j.status === "rejected" && j.rejection_reason && (
                      <p className="text-xs text-destructive mt-1">Needs changes: {j.rejection_reason}</p>
                    )}
                    {expiringSoon && (
                      <p className="text-xs text-amber-600 mt-1 inline-flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        {left! <= 0 ? "Expires today" : `Expires in ${left} day${left === 1 ? "" : "s"}`} — renew to stay visible
                      </p>
                    )}
                    {p && p.views > 25 && p.applications === 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {p.views} views, no applications yet — clearer pay or requirements usually help.
                      </p>
                    )}
                  </div>
                  <span className={`text-xs font-semibold uppercase tracking-wide px-2 py-1 rounded-full ${STATUS_STYLES[j.status] ?? "bg-muted"}`}>{j.status}</span>
                  <div className="text-xs text-muted-foreground hidden sm:block">{p?.views ?? j.view_count ?? 0} views</div>
                  <div className="text-xs text-muted-foreground hidden sm:block">{p?.applications ?? j.application_count ?? 0} applicants</div>
                  <div className="flex gap-2 flex-wrap">
                    <Button asChild variant="outline" size="sm"><Link to={`/jobs/post?id=${j.id}`}>Edit</Link></Button>
                    <Button asChild variant="outline" size="sm"><Link to={`/employer/jobs/${j.id}/applicants`}>Applicants</Link></Button>
                    {(j.status === "draft" || j.status === "rejected") && (
                      <Button size="sm" disabled={busy === j.id} onClick={() => submit(j.id)}>Submit</Button>
                    )}
                    {j.status === "approved" && (
                      <>
                        {expiringSoon && (
                          <Button size="sm" disabled={busy === j.id} onClick={() => renew(j.id)}>
                            <RotateCcw className="h-3.5 w-3.5 mr-1" />Renew
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" disabled={busy === j.id} onClick={() => close(j.id)}>Close</Button>
                      </>
                    )}
                    {(j.status === "expired" || j.status === "archived") && (
                      <Button size="sm" disabled={busy === j.id} onClick={() => repost(j.id)}>
                        <RotateCcw className="h-3.5 w-3.5 mr-1" />Repost
                      </Button>
                    )}
                  </div>
                </div>
                );
              })}

            </div>
          )}
        </section>
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default EmployerDashboard;
