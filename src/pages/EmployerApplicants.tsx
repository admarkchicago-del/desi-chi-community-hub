import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { getEmployerApplications, updateApplicationStatus, type EmployerApplication } from "@/lib/jobs/api";
import { toast } from "sonner";
import { ArrowLeft, Mail, Phone, FileText } from "lucide-react";

const STATUS_STYLES: Record<string, string> = {
  applied: "bg-primary/10 text-primary",
  viewed: "bg-muted text-muted-foreground",
  shortlisted: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  interview: "bg-purple-500/10 text-purple-700 dark:text-purple-400",
  rejected: "bg-destructive/10 text-destructive",
  hired: "bg-primary text-primary-foreground",
  withdrawn: "bg-muted text-muted-foreground",
};

type ApplicantListProps = {
  jobId?: string;
  authLoading: boolean;
  signedIn: boolean;
};

const ApplicantList = ({ jobId, authLoading, signedIn }: ApplicantListProps) => {
  const [apps, setApps] = useState<EmployerApplication[]>([]);
  const [loading, setLoading] = useState(Boolean(jobId));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId) return;
    let current = true;

    getEmployerApplications(jobId)
      .then((rows) => { if (current) setApps(rows); })
      .catch((error) => {
        if (current) setError(error instanceof Error ? error.message : "Could not load applicants");
      })
      .finally(() => { if (current) setLoading(false); });

    return () => { current = false; };
  }, [jobId]);

  const setStatus = async (appId: string, status: string) => {
    try {
      setBusy(appId);
      await updateApplicationStatus(appId, status);
      setApps((prev) => prev.map((a) => (a.id === appId ? { ...a, status } : a)));
      toast.success(`Marked ${status}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update");
    } finally { setBusy(null); }
  };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-6">
        <Button asChild variant="ghost" size="sm"><Link to="/employer"><ArrowLeft className="h-4 w-4" /> Dashboard</Link></Button>
      </section>
      <section className="container pb-10">
        <h1 className="text-2xl md:text-3xl font-bold">{apps[0]?.job_title ?? "Applicants"}</h1>
        <p className="text-sm text-muted-foreground mt-1">{apps.length} applicants</p>

        {authLoading || loading ? (
          <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>
        ) : !signedIn ? (
          <div className="mt-6 rounded-2xl border border-border/60 bg-card p-10 text-center">
            <h3 className="mb-4 font-semibold">Sign in to view applicants</h3>
            <Button asChild><Link to="/auth">Sign in</Link></Button>
          </div>
        ) : error ? (
          <div className="mt-6 rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-sm text-destructive">{error}</div>
        ) : apps.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-border/60 bg-card p-10 text-center">
            <h3 className="font-semibold">No applicants available</h3>
            <p className="text-sm text-muted-foreground mt-1">This job has no applications you can view.</p>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl bg-card border border-border/60 overflow-hidden">
            <div className="divide-y divide-border/60">
              {apps.map((a) => (
                <article key={a.id} className="p-5 flex flex-wrap items-start gap-4">
                  <div className="h-11 w-11 rounded-full bg-primary/10 text-primary grid place-items-center font-bold shrink-0">
                    {(a.applicant_name ?? "?").split(" ").map((w) => w[0]).slice(0, 2).join("")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold">{a.applicant_name ?? "Candidate"}</div>
                    <div className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-4 gap-y-1">
                      {a.applicant_email && <a href={`mailto:${a.applicant_email}`} className="inline-flex items-center gap-1 hover:text-primary"><Mail className="h-3 w-3" />{a.applicant_email}</a>}
                      {a.applicant_phone && <a href={`tel:${a.applicant_phone}`} className="inline-flex items-center gap-1 hover:text-primary"><Phone className="h-3 w-3" />{a.applicant_phone}</a>}
                      <span>Applied {new Date(a.applied_at).toLocaleDateString()}</span>
                    </div>
                    {a.cover_letter && <p className="text-sm text-foreground/80 mt-2 whitespace-pre-line">{a.cover_letter}</p>}
                  </div>
                  <span className={`text-xs font-semibold uppercase tracking-wide px-2 py-1 rounded-full ${STATUS_STYLES[a.status] ?? "bg-muted"}`}>{a.status}</span>
                  <div className="flex flex-wrap gap-1">
                    {a.resume_url && (
                      <Button asChild variant="outline" size="sm">
                        <a href={a.resume_url} target="_blank" rel="noreferrer"><FileText className="h-3.5 w-3.5" /> Resume</a>
                      </Button>
                    )}
                    {a.personal_job && (
                      <>
                        <Button variant="outline" size="sm" disabled={busy === a.id} onClick={() => setStatus(a.id, "shortlisted")}>Shortlist</Button>
                        <Button variant="outline" size="sm" disabled={busy === a.id} onClick={() => setStatus(a.id, "interview")}>Interview</Button>
                        <Button variant="ghost" size="sm" disabled={busy === a.id} onClick={() => setStatus(a.id, "hired")}>Hire</Button>
                        <Button variant="ghost" size="sm" disabled={busy === a.id} onClick={() => setStatus(a.id, "rejected")}>Reject</Button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

const EmployerApplicants = () => {
  const { id } = useParams();
  const { user, loading } = useAuth();

  return (
    <ApplicantList
      key={`${loading}:${user?.id ?? ""}:${id ?? ""}`}
      jobId={!loading && user ? id : undefined}
      authLoading={loading}
      signedIn={Boolean(user)}
    />
  );
};

export default EmployerApplicants;
