import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { getMyApplications, type CandidateApplication } from "@/lib/jobs/api";
import { FileText } from "lucide-react";

const STATUS_STYLES: Record<string, string> = {
  applied: "bg-muted text-muted-foreground",
  viewed: "bg-primary/10 text-primary",
  shortlisted: "bg-accent/15 text-accent-foreground",
  interview: "bg-secondary/15 text-secondary",
  hired: "bg-primary text-primary-foreground",
  rejected: "bg-destructive/10 text-destructive",
  withdrawn: "bg-muted text-muted-foreground",
};

const Applications = () => {
  const { user, loading: authLoading } = useAuth();
  const [apps, setApps] = useState<CandidateApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) { setApps([]); setLoading(false); return; }
    setLoading(true);
    getMyApplications()
      .then((rows) => { setApps(rows); setError(null); })
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load applications"))
      .finally(() => setLoading(false));
  }, [user?.id]);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">My Applications</h1>
            <p className="text-sm text-muted-foreground mt-1">{apps.length} tracked</p>
          </div>
          <Button asChild variant="outline"><Link to="/jobs/search">Find jobs</Link></Button>
        </div>

        {authLoading || loading ? (
          <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>
        ) : !user ? (
          <div className="rounded-2xl border border-border/60 bg-card p-10 text-center">
            <h3 className="font-semibold">Sign in to see your applications</h3>
            <p className="text-sm text-muted-foreground mt-1 mb-4">Applications are stored securely on your account.</p>
            <Button asChild><Link to="/auth">Sign in</Link></Button>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-sm text-destructive">{error}</div>
        ) : apps.length === 0 ? (
          <div className="rounded-2xl border border-border/60 bg-card p-10 text-center">
            <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-semibold">No applications yet</h3>
            <p className="text-sm text-muted-foreground mt-1 mb-4">Apply to a job and track its status here.</p>
            <Button asChild><Link to="/jobs">Browse jobs</Link></Button>
          </div>
        ) : (
          <div className="space-y-3">
            {apps.map((a) => (
              <article key={a.id} className="rounded-2xl bg-card border border-border/60 p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <Link to={`/jobs/${a.job_slug}`} className="font-semibold hover:text-primary block truncate">{a.job_title}</Link>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {a.employer_name} · Applied {new Date(a.applied_at).toLocaleDateString()}
                    </div>
                  </div>
                  <span className={`text-xs font-semibold uppercase tracking-wide px-2 py-1 rounded-full ${STATUS_STYLES[a.status] ?? "bg-muted"}`}>
                    {a.status}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default Applications;
