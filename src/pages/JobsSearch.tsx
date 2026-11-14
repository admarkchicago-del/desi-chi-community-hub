import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import JobListingCard from "@/components/jobs/JobListingCard";
import { JOB_CATEGORIES } from "@/data/jobsTaxonomy";
import { useJobsSearch, useSavedJobs, type JobFilters } from "@/hooks/useJobs";
import JobCardSkeleton from "@/components/jobs/JobCardSkeleton";
import { Briefcase, Search, MapPin, Bell } from "lucide-react";
import SearchAutocomplete from "@/components/search/SearchAutocomplete";
import { trackJob, trackJobImpression, trackJobSearch } from "@/lib/jobs/analytics";
import { saveJobAlert } from "@/lib/jobs/api";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const JobsSearch = () => {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (!v) next.delete(k); else next.set(k, v);
    setParams(next, { replace: true });
  };

  const filters: JobFilters = useMemo(() => ({
    q: params.get("q") || undefined,
    location: params.get("location") || undefined,
    city: params.get("city") || undefined,
    state: params.get("state") || undefined,
    publicDiscovery: params.get("discovery") === "1" || undefined,
    category: params.get("category") || undefined,
    type: (params.get("type") as any) || undefined,
    workMode: (params.get("workMode") as any) || undefined,
    experience: (params.get("experience") as any) || undefined,
    urgent: params.get("urgent") === "1" || undefined,
    visaFriendly: params.get("visa") === "1" || undefined,
    halalEmployer: params.get("halal") === "1" || undefined,
    minSalary: params.get("minSalary") ? Number(params.get("minSalary")) : undefined,
    language: params.get("language") || undefined,
  }), [params]);

  const { jobs: results, total, loading, error } = useJobsSearch(filters);
  const { isSaved, toggle, synced } = useSavedJobs();
  // The alert contract has only a city text field, not exact city+state constraints.
  const structuredAlertUnsupported = Boolean(filters.city || filters.state);

  /* One persisted demand signal per executed search — zero-result included. */
  useEffect(() => {
    if (loading || error) return;
    const count = total || results.length;
    trackJobSearch({
      surface: "jobs_results",
      query: filters.q ?? null,
      city: filters.location ?? null,
      category: filters.category ?? null,
      work_mode: filters.workMode ?? null,
      filters: {
        type: filters.type ?? null,
        experience: filters.experience ?? null,
        urgent: !!filters.urgent,
        visa: !!filters.visaFriendly,
        halal: !!filters.halalEmployer,
        min_salary: filters.minSalary ?? null,
        language: filters.language ?? null,
      },
      result_count: count,
    });
  }, [loading, error, total, results.length, filters]);

  /* Impressions: what discovery actually showed, in order. */
  useEffect(() => {
    if (loading || error) return;
    results.forEach((j, i) =>
      trackJobImpression({
        job_id: j.id,
        surface: "jobs_results",
        category: j.category || null,
        work_mode: j.workMode || null,
        city: j.city || null,
        state: j.state || null,
        query: filters.q ?? null,
        position: i,
      }),
    );
  }, [results, loading, error, filters.q]);

  const onSaveAlert = async () => {
    if (structuredAlertUnsupported) { toast.error("Location alerts aren’t available for this filter yet."); return; }
    if (!user) { toast.error("Sign in to save this search as an alert."); return; }
    try {
      await saveJobAlert({
        keyword: filters.q,
        category_slug: filters.category,
        city: filters.location,
        frequency: "weekly",
      });
      trackJob({ type: "alert_created", surface: "jobs_results", query: filters.q ?? null, city: filters.location ?? null, category: filters.category ?? null });
      toast.success("Alert saved", { description: "Manage it any time from Job alerts." });
    } catch (e: any) {
      toast.error(e?.message ?? "Could not save the alert.");
    }
  };


  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="bg-muted/30 border-b border-border/60">
        <div className="container py-6">
          <h1 className="text-2xl md:text-3xl font-bold">Search Jobs</h1>
          <div className="mt-4 grid md:grid-cols-[1.4fr_1fr_auto] gap-2 bg-card p-2 rounded-2xl border border-border/60">
            <div className="flex items-center gap-2 px-3"><Search className="h-4 w-4 text-muted-foreground" />
              <SearchAutocomplete
                value={filters.q || ""}
                onChange={(v) => set("q", v)}
                scope="jobs"
                onSubmit={(v) => set("q", v)}
                className="flex-1"
                renderInput={({ value, onChange, onFocus, onKeyDown, ...aria }) => (
                  <Input
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onFocus={onFocus}
                    onKeyDown={onKeyDown}
                    placeholder="Title, keyword or company"
                    className="border-0 focus-visible:ring-0"
                    {...aria}
                  />
                )}
              />
            </div>
            <div className="flex items-center gap-2 px-3 md:border-l border-border"><MapPin className="h-4 w-4 text-muted-foreground" />
              <Input value={filters.location || [filters.city, filters.state].filter(Boolean).join(", ")} onChange={(e) => {
                const next = new URLSearchParams(params);
                next.delete("city"); next.delete("state");
                if (e.target.value) next.set("location", e.target.value); else next.delete("location");
                setParams(next, { replace: true });
              }} placeholder="City, zip or 'Remote'" className="border-0 focus-visible:ring-0" />
            </div>
            <Button variant="hero" className="h-11"><Search className="h-4 w-4" /> Search</Button>
          </div>
        </div>
      </section>

      <section className="container py-8 grid lg:grid-cols-[280px_1fr] gap-6">
        <aside className="space-y-5">
          <div className="rounded-2xl border border-border/60 bg-card p-4">
            <h3 className="font-semibold mb-3">Category</h3>
            <Select value={filters.category || "all"} onValueChange={(v) => set("category", v === "all" ? null : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {JOB_CATEGORIES.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-4 space-y-3">
            <h3 className="font-semibold">Job type</h3>
            <Select value={filters.type || "all"} onValueChange={(v) => set("type", v === "all" ? null : v)}>
              <SelectTrigger><SelectValue placeholder="Any" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any</SelectItem>
                <SelectItem value="full_time">Full-time</SelectItem>
                <SelectItem value="part_time">Part-time</SelectItem>
                <SelectItem value="contract">Contract</SelectItem>
                <SelectItem value="temp">Temporary</SelectItem>
                <SelectItem value="internship">Internship</SelectItem>
              </SelectContent>
            </Select>
            <h3 className="font-semibold pt-2">Work mode</h3>
            <Select value={filters.workMode || "all"} onValueChange={(v) => set("workMode", v === "all" ? null : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any</SelectItem>
                <SelectItem value="onsite">On-site</SelectItem>
                <SelectItem value="remote">Remote</SelectItem>
                <SelectItem value="hybrid">Hybrid</SelectItem>
              </SelectContent>
            </Select>
            <h3 className="font-semibold pt-2">Experience</h3>
            <Select value={filters.experience || "all"} onValueChange={(v) => set("experience", v === "all" ? null : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any</SelectItem>
                <SelectItem value="entry">Entry level</SelectItem>
                <SelectItem value="mid">Mid level</SelectItem>
                <SelectItem value="senior">Senior</SelectItem>
                <SelectItem value="manager">Manager</SelectItem>
                <SelectItem value="executive">Executive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-4 space-y-3">
            <h3 className="font-semibold">Min salary (annual)</h3>
            <Input type="number" placeholder="e.g. 50000" value={filters.minSalary || ""} onChange={(e) => set("minSalary", e.target.value || null)} />
            <h3 className="font-semibold pt-2">Language</h3>
            <Input placeholder="Hindi, Urdu, Gujarati..." value={filters.language || ""} onChange={(e) => set("language", e.target.value || null)} />
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-4 space-y-2">
            <h3 className="font-semibold mb-2">Community filters</h3>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={!!filters.urgent} onCheckedChange={(v) => set("urgent", v ? "1" : null)} /> Urgent hiring</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={!!filters.visaFriendly} onCheckedChange={(v) => set("visa", v ? "1" : null)} /> Visa-friendly</label>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={!!filters.halalEmployer} onCheckedChange={(v) => set("halal", v ? "1" : null)} /> Halal/community employer</label>
          </div>

          <Button variant="outline" className="w-full" asChild><Link to="/jobs/search">Reset filters</Link></Button>
        </aside>

        <div>
          <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
            <p className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">{loading ? "…" : total || results.length}</span> jobs found</p>
            <div className="flex items-center gap-2">
              {!synced && <span className="text-xs text-muted-foreground">Saves stay on this device until you sign in</span>}
              <Button size="sm" onClick={onSaveAlert} disabled={structuredAlertUnsupported} aria-describedby={structuredAlertUnsupported ? "jobs-alert-limit" : undefined}><Bell className="h-3.5 w-3.5 mr-1.5" />Save as alert</Button>
            </div>
          </div>
          {structuredAlertUnsupported && <p id="jobs-alert-limit" className="text-sm text-muted-foreground mb-4">Location alerts aren’t available for this filter yet.</p>}
          {loading ? (
            <div className="grid sm:grid-cols-2 gap-4">
              {Array.from({ length: 4 }).map((_, i) => <JobCardSkeleton key={i} />)}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 text-sm text-destructive">{error}</div>
          ) : results.length === 0 ? (
            <div className="rounded-2xl border border-border/60 bg-card p-10 text-center">
              <Briefcase className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <h3 className="font-semibold">No jobs match your search yet</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                {structuredAlertUnsupported ? "No matching roles are available for this location right now. You can change your filters." : "DesiHerald Jobs is still growing supply in this area. Create an alert and we'll surface matching roles as employers post them — or widen your filters."}
              </p>
              <div className="flex flex-wrap gap-2 justify-center mt-4">
                <Button onClick={onSaveAlert} disabled={structuredAlertUnsupported} aria-describedby={structuredAlertUnsupported ? "jobs-alert-limit" : undefined}><Bell className="h-4 w-4 mr-1.5" />Create an alert for this search</Button>
                <Button variant="outline" asChild><Link to="/jobs/search">Reset filters</Link></Button>
                <Button variant="ghost" asChild><Link to="/jobs/post">Hiring? Post a job</Link></Button>
              </div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {results.map((j) => <JobListingCard key={j.id} job={j} saved={isSaved(j.id)} onToggleSave={toggle} />)}
            </div>
          )}
        </div>

      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default JobsSearch;
