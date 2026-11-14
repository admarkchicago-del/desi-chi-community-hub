import ResolvedMedia from "@/components/media/ResolvedMedia";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Briefcase, MapPin, Clock, Globe, ShieldCheck, Flame, Star, Share2,
  Bookmark, Flag, Building2, ArrowLeft, Mail, Phone, ExternalLink, Languages, FileText, Upload,
} from "lucide-react";
import {
  formatSalary, jobTypeLabel, workModeLabel, experienceLabel, timeSince,
} from "@/lib/jobsFormat";
import JobListingCard from "@/components/jobs/JobListingCard";
import { useSavedJobs, useRecentJobs } from "@/hooks/useJobs";
import { useAuth } from "@/hooks/useAuth";
import { listResumes, uploadResume, type ResumeRow } from "@/lib/resumes";
import {
  applyToJob, getMyApplications, getPublicJob, searchJobs, toJobModel,
  registerJobView, reportJob as submitJobReport, JOB_REPORT_REASONS,
} from "@/lib/jobs/api";
import { trackJob, trackJobOnce } from "@/lib/jobs/analytics";
import type { JobModel } from "@/data/jobsTaxonomy";
import { toast } from "sonner";

const baseSchema = z.object({
  name: z.string().trim().min(1, "Required").max(100),
  email: z.string().trim().email("Invalid email").max(255),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  cover: z.string().trim().max(2000).optional().or(z.literal("")),
});

const JobDetail = () => {
  const { slug } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { isSaved, toggle } = useSavedJobs();
  const { push } = useRecentJobs();

  const [row, setRow] = useState<Awaited<ReturnType<typeof getPublicJob>>>(null);
  const [loading, setLoading] = useState(true);
  const [related, setRelated] = useState<JobModel[]>([]);
  const [applied, setApplied] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [cover, setCover] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resumes, setResumes] = useState<ResumeRow[]>([]);
  const [resumeId, setResumeId] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>("scam");
  const [reportDetails, setReportDetails] = useState("");
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getPublicJob(slug ?? "")
      .then((r) => { if (alive) setRow(r); })
      .catch(() => { if (alive) setRow(null); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [slug]);

  const job = useMemo(() => (row ? toJobModel(row) : null), [row]);

  useEffect(() => { if (job) push(job.id); }, [job?.id]);

  /* Demand measurement: one counted view per job per session. */
  useEffect(() => {
    if (!row || row.status !== "approved" || row.is_preview) return;
    trackJobOnce(`view|${row.id}`, {
      type: "job_view",
      job_id: row.id,
      employer_id: row.employer_id,
      category: row.category_slug,
      work_mode: row.work_mode,
      city: row.city,
      state: row.state,
      surface: "job_detail",
    });
    void registerJobView(row.id);
  }, [row?.id, row?.status, row?.is_preview]);

  /* Expired/closed postings stay readable but must never look active to crawlers. */
  const isExpired = !!row && (row.status === "expired" || (!!row.expires_at && new Date(row.expires_at) <= new Date()));
  const indexable = !!row && row.status === "approved" && !isExpired && !row.is_preview;

  useDocumentMeta({media:{module:"jobs",recordId:job?.id,role:"logo"},title:job ? `${isExpired ? "[Closed] " : ""}${job.title} at ${job.company} | DesiHerald Jobs` : "Job — DesiHerald",description:job?.description.slice(0,155),canonicalPath:`/jobs/${slug??""}`,image:job?.logo,noindex:!indexable});

  useEffect(() => {
    if (!row || row.status !== "approved" || isExpired) return;
    const el = document.createElement("script");
    el.type = "application/ld+json";
    el.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: row.title,
      description: row.description ?? "",
      datePosted: row.posted_at,
      validThrough: row.expires_at,
      employmentType: row.type,
      hiringOrganization: { "@type": "Organization", name: row.employer_name ?? "" },
      jobLocation: {
        "@type": "Place",
        address: { "@type": "PostalAddress", addressLocality: row.city, addressRegion: row.state, addressCountry: "US" },
      },
    });
    document.head.appendChild(el);
    return () => { el.remove(); };
  }, [row?.id, row?.status, isExpired]);

  useEffect(() => {
    if (!job?.category) return;
    searchJobs({ category: job.category, limit: 4 })
      .then((r) => setRelated(r.jobs.filter((j) => j.id !== job.id).slice(0, 3)))
      .catch(() => setRelated([]));
  }, [job?.category, job?.id]);

  useEffect(() => {
    if (!user || !job) return;
    getMyApplications()
      .then((apps) => setApplied(apps.some((a) => a.job_id === job.id && a.status !== "withdrawn")))
      .catch(() => {});
  }, [user?.id, job?.id]);

  useEffect(() => {
    if (!user || !applyOpen) return;
    listResumes(user.id).then((rs) => {
      setResumes(rs);
      const primary = rs.find((r) => r.is_primary) ?? rs[0];
      if (primary) setResumeId(primary.id);
      if (user.email && !email) setEmail(user.email);
    }).catch(() => {});
  }, [user?.id, applyOpen]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center text-muted-foreground">Loading job…</div>
        <Footer />
      </div>
    );
  }

  if (!job || !row) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center">
          <h1 className="text-2xl font-bold">Job not found</h1>
          <p className="text-sm text-muted-foreground mt-2">This posting may have been closed or is no longer public.</p>
          <Button asChild className="mt-4"><Link to="/jobs">Back to jobs</Link></Button>
        </div>
        <Footer />
      </div>
    );
  }

  const expired = !!row.expires_at && new Date(row.expires_at) <= new Date();
  const canApply = row.status === "approved" && !expired;

  const onResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!user) { toast.error("Sign in to upload a resume"); return; }
    try {
      setUploading(true);
      const r = await uploadResume(user.id, f);
      setResumes((prev) => [r, ...prev]);
      setResumeId(r.id);
      toast.success("Resume uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  /** One funnel signal per outbound application intent, whatever the method. */
  const trackApplyClick = (method: string) => {
    if (!job) return;
    trackJob({
      type: "apply_click", job_id: job.id, employer_id: row?.employer_id ?? null,
      category: job.category, work_mode: job.workMode, city: job.city, state: job.state,
      surface: "job_detail", metadata: { method },
    });
  };

  const submitApply = async () => {
    if (!user) { toast.error("Sign in to apply"); nav("/auth"); return; }
    const errs: Record<string, string> = {};
    const parsed = baseSchema.safeParse({ name, email, phone, cover });
    if (!parsed.success) parsed.error.issues.forEach((i) => { errs[i.path[0] as string] = i.message; });
    setErrors(errs);
    if (Object.keys(errs).length > 0) { toast.error("Please fix the highlighted fields"); return; }
    try {
      setSubmitting(true);
      await applyToJob(job.id, {
        applicant_name: name,
        applicant_email: email,
        applicant_phone: phone || undefined,
        cover_letter: cover || undefined,
        resume_id: resumeId || null,
      });
      setApplied(true);
      setApplyOpen(false);
      trackJob({
        type: "application_submitted", job_id: job.id, employer_id: row?.employer_id ?? null,
        category: job.category, work_mode: job.workMode, city: job.city, state: job.state,
        surface: "job_detail",
      });
      toast.success("Application submitted");
      setTimeout(() => nav("/jobs/applications"), 600);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit application");
    } finally {
      setSubmitting(false);
    }
  };

  const sendReport = async () => {
    if (!user) { toast.error("Sign in to report a job"); return; }
    setReporting(true);
    try {
      await submitJobReport(job.id, reportReason, reportDetails.trim() || undefined);
      setReportOpen(false);
      setReportDetails("");
      toast.success("Report sent", { description: "Our moderation team reviews every report." });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send the report");
    } finally {
      setReporting(false);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: job.title, url });
      else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
    } catch { /* cancelled */ }
  };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <div className="container py-6">
        <Button variant="ghost" size="sm" onClick={() => nav(-1)}><ArrowLeft className="h-4 w-4" /> Back</Button>
      </div>

      {row.is_preview && (
        <div className="container">
          <div className="rounded-xl border border-border/60 bg-muted/50 px-4 py-3 text-sm">
            Private preview — this posting is <strong>{row.status}</strong> and is not visible to the public.
          </div>
        </div>
      )}
      {expired && !row.is_preview && (
        <div className="container">
          <div className="rounded-xl border border-border/60 bg-muted/50 px-4 py-3 text-sm">
            This posting has expired and is no longer accepting applications.
          </div>
        </div>
      )}

      <section className="container grid lg:grid-cols-[1fr_360px] gap-6 py-6 pb-12">
        <article className="space-y-6">
          <header className="rounded-2xl bg-card border border-border/60 p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 rounded-xl bg-gradient-warm grid place-items-center shrink-0 overflow-hidden">
                <ResolvedMedia module="jobs" recordId={job.id} role="logo" variant="logo_square" src={job.logo} alt={job.company} className="h-full w-full object-cover" fallback={<Briefcase className="h-6 w-6 text-primary" />} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  {job.urgent && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-destructive/10 text-destructive uppercase tracking-wide inline-flex items-center gap-1"><Flame className="h-3 w-3" />Urgent</span>}
                  {job.isFeatured && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-accent/15 text-accent uppercase tracking-wide inline-flex items-center gap-1"><Star className="h-3 w-3" />Featured</span>}
                  {job.isSponsored && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-secondary/15 text-secondary uppercase tracking-wide">Sponsored</span>}
                </div>
                <h1 className="text-2xl md:text-3xl font-bold leading-tight">{job.title}</h1>
                <div className="mt-1 text-sm text-muted-foreground inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5" />{job.company}
                </div>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{job.location || "—"}</span>
                  <span className="flex items-center gap-1"><Briefcase className="h-4 w-4" />{jobTypeLabel(job.type)}</span>
                  <span className="flex items-center gap-1"><Globe className="h-4 w-4" />{workModeLabel(job.workMode)}</span>
                  <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{timeSince(job.postedAt)}</span>
                  <span className="font-bold text-primary">{formatSalary(job)}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {job.visaFriendly && <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 text-primary inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> Visa-friendly</span>}
                  {job.halalEmployer && <span className="text-[11px] px-2 py-0.5 rounded-full bg-accent/15 text-accent-foreground">Halal employer</span>}
                  {job.languages.map((l) => <span key={l} className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground inline-flex items-center gap-1"><Languages className="h-3 w-3" />{l}</span>)}
                </div>
              </div>
            </div>
          </header>

          <section className="rounded-2xl bg-card border border-border/60 p-5 sm:p-6 space-y-6">
            <div>
              <h2 className="font-semibold text-lg mb-2">About the role</h2>
              <p className="text-sm leading-relaxed text-foreground/80 whitespace-pre-line">{job.description}</p>
            </div>
            {job.responsibilities.length > 0 && (
              <div>
                <h2 className="font-semibold text-lg mb-2">Responsibilities</h2>
                <ul className="list-disc pl-5 space-y-1 text-sm text-foreground/80">
                  {job.responsibilities.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
            )}
            {job.qualifications.length > 0 && (
              <div>
                <h2 className="font-semibold text-lg mb-2">Qualifications</h2>
                <ul className="list-disc pl-5 space-y-1 text-sm text-foreground/80">
                  {job.qualifications.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
            )}
            {job.benefits.length > 0 && (
              <div>
                <h2 className="font-semibold text-lg mb-2">Benefits</h2>
                <ul className="list-disc pl-5 space-y-1 text-sm text-foreground/80">
                  {job.benefits.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-border/60">
              <div><div className="text-xs text-muted-foreground">Experience</div><div className="font-semibold">{experienceLabel(job.experience)}</div></div>
              <div><div className="text-xs text-muted-foreground">Schedule</div><div className="font-semibold">{job.schedule || "Standard"}</div></div>
            </div>
          </section>

          {related.length > 0 && (
            <section>
              <h2 className="text-xl font-bold mb-4">Related jobs</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {related.map((j) => <JobListingCard key={j.id} job={j} saved={isSaved(j.id)} onToggleSave={toggle} />)}
              </div>
            </section>
          )}
        </article>

        <aside className="space-y-4 lg:sticky lg:top-24 self-start">
          <div className="rounded-2xl bg-card border border-border/60 p-5 space-y-3">
            {!canApply ? (
              <Button disabled className="w-full" size="lg">Not accepting applications</Button>
            ) : applied ? (
              <Button disabled className="w-full" size="lg">Already applied</Button>
            ) : job.applicationMethod === "easy_apply" ? (
              <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full" size="lg" variant="hero" onClick={() => { trackApplyClick("easy_apply"); trackJob({ type: "application_started", job_id: job.id, surface: "job_detail" }); }}>
                    Easy Apply
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-h-[85vh] overflow-y-auto">
                  <DialogHeader><DialogTitle>Apply to {job.title}</DialogTitle></DialogHeader>
                  {!user ? (
                    <div className="py-4 text-sm">
                      <p className="text-muted-foreground">You need an account to apply so you can track your application.</p>
                      <Button asChild className="mt-3 w-full"><Link to="/auth">Sign in to continue</Link></Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <Label>Full name *</Label>
                          <Input value={name} onChange={(e) => setName(e.target.value)} />
                          {errors.name && <p className="text-xs text-destructive mt-1">{errors.name}</p>}
                        </div>
                        <div>
                          <Label>Email *</Label>
                          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                          {errors.email && <p className="text-xs text-destructive mt-1">{errors.email}</p>}
                        </div>
                      </div>
                      <div>
                        <Label>Phone</Label>
                        <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                      </div>

                      <div className="rounded-xl border border-border/60 p-3 bg-muted/30 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-sm">Resume</Label>
                          <label className="text-xs font-semibold text-primary cursor-pointer inline-flex items-center gap-1">
                            <Upload className="h-3 w-3" />
                            {uploading ? "Uploading..." : "Upload new"}
                            <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={onResumeUpload} disabled={uploading} />
                          </label>
                        </div>
                        {resumes.length === 0 ? (
                          <p className="text-xs text-muted-foreground">No resumes yet — upload one above (optional).</p>
                        ) : (
                          <Select value={resumeId} onValueChange={setResumeId}>
                            <SelectTrigger><SelectValue placeholder="Select a resume" /></SelectTrigger>
                            <SelectContent>
                              {resumes.map((r) => (
                                <SelectItem key={r.id} value={r.id}>
                                  <span className="inline-flex items-center gap-2"><FileText className="h-3 w-3" />{r.file_name}{r.is_primary && " (primary)"}</span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </div>

                      <div>
                        <Label>Cover note (optional)</Label>
                        <Textarea value={cover} onChange={(e) => setCover(e.target.value)} rows={3} maxLength={2000} />
                      </div>
                    </div>
                  )}
                  {user && (
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setApplyOpen(false)}>Cancel</Button>
                      <Button onClick={submitApply} disabled={submitting}>
                        {submitting ? "Submitting…" : "Submit application"}
                      </Button>
                    </DialogFooter>
                  )}
                </DialogContent>
              </Dialog>
            ) : job.applicationMethod === "external" ? (
              <Button asChild className="w-full" size="lg" variant="hero">
                <a href={job.applicationTarget} target="_blank" rel="noreferrer" onClick={() => trackApplyClick("external")}><ExternalLink className="h-4 w-4" /> Apply on company site</a>
              </Button>
            ) : job.applicationMethod === "email" ? (
              <Button asChild className="w-full" size="lg" variant="hero">
                <a href={`mailto:${job.applicationTarget}?subject=${encodeURIComponent("Application: " + job.title)}`} onClick={() => trackApplyClick("email")}><Mail className="h-4 w-4" /> Email application</a>
              </Button>
            ) : (
              <Button asChild className="w-full" size="lg" variant="hero">
                <a href={`tel:${job.applicationTarget}`} onClick={() => trackApplyClick("phone")}><Phone className="h-4 w-4" /> Call {job.applicationTarget}</a>
              </Button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Button variant={isSaved(job.id) ? "secondary" : "outline"} onClick={() => { void toggle(job.id); if (!isSaved(job.id)) trackJob({ type: "save", job_id: job.id, surface: "job_detail", category: job.category, city: job.city, state: job.state }); }}>
                <Bookmark className="h-4 w-4" /> {isSaved(job.id) ? "Saved" : "Save"}
              </Button>
              <Button variant="outline" onClick={handleShare}><Share2 className="h-4 w-4" /> Share</Button>
            </div>
            <Dialog open={reportOpen} onOpenChange={setReportOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" className="w-full text-muted-foreground">
                  <Flag className="h-4 w-4" /> Report this job
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Report this job</DialogTitle></DialogHeader>
                {!user ? (
                  <div className="py-2 text-sm">
                    <p className="text-muted-foreground">Sign in so our moderators can follow up on your report.</p>
                    <Button asChild className="mt-3 w-full"><Link to="/auth">Sign in</Link></Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <Label>What's wrong with this posting?</Label>
                      <Select value={reportReason} onValueChange={setReportReason}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {JOB_REPORT_REASONS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Details (optional)</Label>
                      <Textarea rows={3} maxLength={1000} value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Reports go to DesiHerald moderators. Repeated abuse of reporting is itself moderated.
                    </p>
                  </div>
                )}
                {user && (
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
                    <Button onClick={() => void sendReport()} disabled={reporting}>{reporting ? "Sending…" : "Send report"}</Button>
                  </DialogFooter>
                )}
              </DialogContent>
            </Dialog>
          </div>

          {(row.employer_about || row.employer_website) && (
            <div className="rounded-2xl bg-card border border-border/60 p-5">
              <h3 className="font-semibold mb-2">About the employer</h3>
              {row.employer_about && <p className="text-sm text-muted-foreground mb-3">{row.employer_about}</p>}
              {row.employer_website && (
                <Button asChild variant="outline" className="w-full">
                  <a href={row.employer_website} target="_blank" rel="noreferrer">Visit website</a>
                </Button>
              )}
            </div>
          )}
        </aside>
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default JobDetail;
