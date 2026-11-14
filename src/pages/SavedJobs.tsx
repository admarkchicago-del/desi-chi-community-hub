import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useSavedJobs } from "@/hooks/useJobs";
import { getSavedJobs, searchJobs, type SavedJobRow } from "@/lib/jobs/api";
import { categoryLabel, type JobModel } from "@/data/jobsTaxonomy";
import JobListingCard from "@/components/jobs/JobListingCard";
import { Bookmark, MapPin, Clock, AlertTriangle } from "lucide-react";
import { formatSalary } from "@/lib/jobsFormat";

/** A saved job whose posting is no longer open still deserves an honest state. */
const statusNote = (row: SavedJobRow) => {
  if (row.status === "approved") return null;
  if (row.status === "expired") return "This posting expired";
  if (row.status === "archived") return "This posting was closed by the employer";
  return "No longer accepting applications";
};

const SavedJobsPage = () => {
  const { user, loading: authLoading } = useAuth();
  const { savedIds, isSaved, toggle, synced } = useSavedJobs();
  const [rows, setRows] = useState<SavedJobRow[]>([]);
  const [localJobs, setLocalJobs] = useState<JobModel[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (user) {
        setRows(await getSavedJobs());
      } else if (savedIds.length) {
        const r = await searchJobs({ limit: 100 });
        setLocalJobs(r.jobs.filter((j) => savedIds.includes(j.id)));
      } else {
        setLocalJobs([]);
      }
    } catch {
      setRows([]); setLocalJobs([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id, savedIds.join(",")]);

  useEffect(() => { if (!authLoading) void load(); }, [authLoading, load]);

  const count = user ? rows.length : localJobs.length;

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Saved Jobs</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {count} saved · {synced ? "synced to your account" : "stored on this device only"}
            </p>
          </div>
          <Button asChild variant="outline"><Link to="/jobs/search">Find more jobs</Link></Button>
        </div>

        {!user && !authLoading && count > 0 && (
          <div className="rounded-xl border border-border/60 bg-muted/30 p-4 mb-6 text-sm flex items-center justify-between gap-3 flex-wrap">
            <span>Sign in to keep these saved jobs on every device and get alerts.</span>
            <Button asChild size="sm"><Link to="/auth">Sign in</Link></Button>
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>
        ) : count === 0 ? (
          <div className="rounded-2xl border border-border/60 bg-card p-10 text-center">
            <Bookmark className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-semibold">No saved jobs yet</h3>
            <p className="text-sm text-muted-foreground mt-1 mb-4">Tap Save on any job to shortlist it here.</p>
            <div className="flex gap-2 justify-center">
              <Button asChild><Link to="/jobs">Browse jobs</Link></Button>
              <Button asChild variant="outline"><Link to="/jobs/alerts">Create a job alert</Link></Button>
            </div>
          </div>
        ) : user ? (
          <div className="space-y-3">
            {rows.map((r) => {
              const note = statusNote(r);
              return (
                <div key={r.job_id} className="rounded-2xl border border-border/60 bg-card p-4 flex gap-4 flex-wrap items-start">
                  <div className="flex-1 min-w-[220px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link to={`/jobs/${r.slug}`} className="font-semibold hover:text-primary">{r.title}</Link>
                      {r.category_slug && <Badge variant="secondary">{categoryLabel(r.category_slug)}</Badge>}
                      {note && (
                        <Badge variant="outline" className="text-destructive border-destructive/40">
                          <AlertTriangle className="h-3 w-3 mr-1" />{note}
                        </Badge>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">{r.employer_name ?? "Employer"}</div>
                    <div className="text-xs text-muted-foreground mt-1 flex gap-3 flex-wrap">
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{[r.city, r.state].filter(Boolean).join(", ") || "—"}</span>
                      <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />Saved {new Date(r.saved_at).toLocaleDateString()}</span>
                      <span>{formatSalary({
                        salaryMin: r.salary_min_cents ? Math.round(r.salary_min_cents / 100) : undefined,
                        salaryMax: r.salary_max_cents ? Math.round(r.salary_max_cents / 100) : undefined,
                        salaryPeriod: ((r.salary_period as any) ?? "year"),
                      })}</span>

                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button asChild size="sm" disabled={r.status !== "approved"}>
                      <Link to={`/jobs/${r.slug}`}>{r.status === "approved" ? "View & apply" : "View"}</Link>
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => { void toggle(r.job_id); setRows((p) => p.filter((x) => x.job_id !== r.job_id)); }}>
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {localJobs.map((j) => <JobListingCard key={j.id} job={j} saved={isSaved(j.id)} onToggleSave={toggle} />)}
          </div>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default SavedJobsPage;
