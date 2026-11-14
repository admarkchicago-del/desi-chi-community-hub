import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { JOB_CATEGORIES } from "@/data/jobsTaxonomy";
import { useAuth } from "@/hooks/useAuth";
import { checkDuplicateJobs, getJobDraft, getMyEmployer, saveJobDraft, submitJobForReview, type DuplicateJobHint, type EmployerProfile, jobsErrorMessage } from "@/lib/jobs/api";
import { toast } from "sonner";
import { ArrowLeft, Check, Sparkles, Star } from "lucide-react";

const PACKAGES = [
  { kind: "free", name: "Free Basic", price: 0, features: ["30-day visibility", "Easy Apply", "Searchable"], icon: Check },
  { kind: "featured", name: "Featured", price: null, features: ["Featured badge", "Category top placement"], icon: Star },
  { kind: "sponsored", name: "Sponsored", price: null, features: ["Homepage rotation", "Sponsored label"], icon: Sparkles },
];

type FormState = {
  title: string;
  category_slug: string;
  type: string;
  work_mode: string;
  experience_level: string;
  city: string;
  state: string;
  zip: string;
  schedule: string;
  salary_min: string;
  salary_max: string;
  salary_period: string;
  description: string;
  responsibilities: string;
  qualifications: string;
  benefits: string;
  languages: string;
  visa_friendly: boolean;
  halal_employer: boolean;
  urgent: boolean;
  application_method: string;
  application_target: string;
};

const EMPTY: FormState = {
  title: "", category_slug: "restaurant-food", type: "full_time", work_mode: "onsite",
  experience_level: "entry", city: "", state: "IL", zip: "", schedule: "",
  salary_min: "", salary_max: "", salary_period: "year",
  description: "", responsibilities: "", qualifications: "", benefits: "", languages: "",
  visa_friendly: false, halal_employer: false, urgent: false,
  application_method: "easy_apply", application_target: "",
};

const toCents = (v: string, period: string) => {
  const n = Number(v);
  if (!v || Number.isNaN(n)) return null;
  return Math.round(n * 100);
};

const PostJob = () => {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const jobIdParam = params.get("id");
  const { user, loading: authLoading } = useAuth();

  const [employer, setEmployer] = useState<EmployerProfile | null>(null);
  const [checking, setChecking] = useState(true);
  const [jobId, setJobId] = useState<string | null>(jobIdParam);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [duplicates, setDuplicates] = useState<DuplicateJobHint[]>([]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!user) { setChecking(false); return; }
    getMyEmployer()
      .then(setEmployer)
      .catch(() => setEmployer(null))
      .finally(() => setChecking(false));
  }, [user?.id]);

  useEffect(() => {
    if (!jobIdParam || !user) return;
    getJobDraft(jobIdParam).then((d) => {
      if (!d) return;
      setForm({
        title: d.title ?? "",
        category_slug: d.category_slug ?? "restaurant-food",
        type: d.type ?? "full_time",
        work_mode: d.work_mode ?? "onsite",
        experience_level: d.experience_level ?? "entry",
        city: d.city ?? "",
        state: d.state ?? "IL",
        zip: d.zip ?? "",
        schedule: d.schedule ?? "",
        salary_min: d.salary_min_cents ? String(d.salary_min_cents / 100) : "",
        salary_max: d.salary_max_cents ? String(d.salary_max_cents / 100) : "",
        salary_period: d.salary_period ?? "year",
        description: d.description ?? "",
        responsibilities: d.responsibilities ?? "",
        qualifications: d.qualifications ?? "",
        benefits: d.benefits ?? "",
        languages: (d.languages ?? []).join(", "),
        visa_friendly: !!d.visa_friendly,
        halal_employer: !!d.halal_employer,
        urgent: !!d.urgent,
        application_method: d.application_method ?? "easy_apply",
        application_target: d.application_target ?? "",
      });
    }).catch((e) => toast.error(e instanceof Error ? e.message : "Could not load draft"));
  }, [jobIdParam, user?.id]);

  const payload = () => ({
    title: form.title.trim(),
    category_slug: form.category_slug,
    type: form.type,
    work_mode: form.work_mode,
    experience_level: form.experience_level,
    schedule: form.schedule,
    salary_min_cents: toCents(form.salary_min, form.salary_period),
    salary_max_cents: toCents(form.salary_max, form.salary_period),
    salary_period: form.salary_period,
    description: form.description,
    responsibilities: form.responsibilities,
    qualifications: form.qualifications,
    benefits: form.benefits,
    languages: form.languages.split(",").map((s) => s.trim()).filter(Boolean),
    visa_friendly: form.visa_friendly,
    halal_employer: form.halal_employer,
    urgent: form.urgent,
    city: form.city,
    state: form.state,
    zip: form.zip,
    location: [form.city, form.state].filter(Boolean).join(", "),
    application_method: form.application_method,
    application_target: form.application_target,
  });

  /* Duplicate protection: warn before a near-identical posting reaches moderation. */
  useEffect(() => {
    const title = form.title.trim();
    if (!employer || title.length < 4) { setDuplicates([]); return; }
    const t = setTimeout(() => {
      void checkDuplicateJobs(employer.id, title, form.city || null, jobId)
        .then(setDuplicates)
        .catch(() => setDuplicates([]));
    }, 500);
    return () => clearTimeout(t);
  }, [employer?.id, form.title, form.city, jobId]);

  const validate = () => {
    if (!form.title.trim()) { toast.error("Job title is required"); return false; }
    if (!form.category_slug || !JOB_CATEGORIES.some((c) => c.slug === form.category_slug)) {
      toast.error("Select a job category before continuing.");
      return false;
    }
    return true;
  };

  const saveDraft = async (silent = false) => {
    if (!validate()) return null;
    try {
      setSaving(true);
      const id = await saveJobDraft(jobId, payload());
      setJobId(id);
      if (!silent) toast.success("Draft saved");
      return id;
    } catch (e) {
      toast.error(jobsErrorMessage(e, "Could not save draft"));
      return null;
    } finally { setSaving(false); }
  };


  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = await saveDraft(true);
    if (!id) return;
    try {
      setSubmitting(true);
      await submitJobForReview(id);
      toast.success("Submitted for review — approval typically within 24 hours.");
      setTimeout(() => nav("/employer"), 700);
    } catch (err) {
      toast.error(jobsErrorMessage(err, "Could not submit for review"));
    } finally { setSubmitting(false); }
  };

  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center">
          <h1 className="text-2xl font-bold">Sign in to post a job</h1>
          <p className="text-sm text-muted-foreground mt-2">Job postings are tied to your employer account.</p>
          <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
        </div>
        <Footer />
      </div>
    );
  }

  if (!checking && user && !employer) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center max-w-lg mx-auto">
          <h1 className="text-2xl font-bold">Create your employer profile</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Before posting, tell candidates who is hiring. It takes a minute.
          </p>
          <Button asChild className="mt-4" variant="hero"><Link to="/employer/company">Set up employer profile</Link></Button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="bg-gradient-to-b from-secondary/10 to-transparent border-b border-border/60">
        <div className="container py-10">
          <Link to="/employer" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground mb-3">
            <ArrowLeft className="h-4 w-4" /> Employer dashboard
          </Link>
          <h1 className="text-3xl md:text-4xl font-bold">{jobId ? "Edit job" : "Post a Job"}</h1>
          <p className="text-muted-foreground mt-2 max-w-2xl">
            Posting as <span className="font-semibold text-foreground">{employer?.name}</span>. Drafts save to your account; listings go live after moderation.
          </p>
        </div>
      </section>

      {duplicates.length > 0 && (
        <div className="container pt-6">
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
            <div className="font-semibold text-amber-700">This looks similar to a job you already posted</div>
            <ul className="mt-1.5 space-y-1 text-muted-foreground">
              {duplicates.slice(0, 3).map((d) => (
                <li key={d.id}>
                  {d.title}{d.city ? ` · ${d.city}` : ""} · {d.status}
                  {d.posted_at ? ` · posted ${new Date(d.posted_at).toLocaleDateString()}` : ""}
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground mt-2">
              Renewing or editing the existing post keeps its history and performance. Duplicates may be rejected in review.
            </p>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="container py-8 grid lg:grid-cols-[1fr_340px] gap-8">
        <div className="space-y-6">
          <section className="rounded-2xl bg-card border border-border/60 p-5 sm:p-6 space-y-4">
            <h2 className="font-semibold text-lg">Job basics</h2>
            <div><Label>Job title *</Label><Input required value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Restaurant Manager" /></div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div><Label>Category *</Label>
                <Select value={form.category_slug} onValueChange={(v) => set("category_slug", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{JOB_CATEGORIES.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Type</Label>
                <Select value={form.type} onValueChange={(v) => set("type", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full_time">Full-time</SelectItem>
                    <SelectItem value="part_time">Part-time</SelectItem>
                    <SelectItem value="contract">Contract</SelectItem>
                    <SelectItem value="temp">Temporary</SelectItem>
                    <SelectItem value="internship">Internship</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Work mode</Label>
                <Select value={form.work_mode} onValueChange={(v) => set("work_mode", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="onsite">On-site</SelectItem>
                    <SelectItem value="remote">Remote</SelectItem>
                    <SelectItem value="hybrid">Hybrid</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-card border border-border/60 p-5 sm:p-6 space-y-4">
            <h2 className="font-semibold text-lg">Location & schedule</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              <div><Label>City *</Label><Input required value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Chicago" /></div>
              <div><Label>State</Label><Input value={form.state} onChange={(e) => set("state", e.target.value)} /></div>
              <div><Label>ZIP</Label><Input value={form.zip} onChange={(e) => set("zip", e.target.value)} /></div>
            </div>
            <div><Label>Schedule</Label><Input value={form.schedule} onChange={(e) => set("schedule", e.target.value)} placeholder="e.g. Mon-Fri 9-5, evenings, weekends" /></div>
          </section>

          <section className="rounded-2xl bg-card border border-border/60 p-5 sm:p-6 space-y-4">
            <h2 className="font-semibold text-lg">Compensation</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              <div><Label>Min</Label><Input type="number" value={form.salary_min} onChange={(e) => set("salary_min", e.target.value)} placeholder="50000" /></div>
              <div><Label>Max</Label><Input type="number" value={form.salary_max} onChange={(e) => set("salary_max", e.target.value)} placeholder="65000" /></div>
              <div><Label>Period</Label>
                <Select value={form.salary_period} onValueChange={(v) => set("salary_period", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hour">Per hour</SelectItem>
                    <SelectItem value="year">Per year</SelectItem>
                    <SelectItem value="month">Per month</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-card border border-border/60 p-5 sm:p-6 space-y-4">
            <h2 className="font-semibold text-lg">Role details</h2>
            <div><Label>Description *</Label><Textarea required rows={5} value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="What's this job about?" /></div>
            <div><Label>Responsibilities</Label><Textarea rows={4} value={form.responsibilities} onChange={(e) => set("responsibilities", e.target.value)} placeholder="One per line" /></div>
            <div><Label>Qualifications</Label><Textarea rows={4} value={form.qualifications} onChange={(e) => set("qualifications", e.target.value)} placeholder="One per line" /></div>
            <div><Label>Benefits</Label><Textarea rows={3} value={form.benefits} onChange={(e) => set("benefits", e.target.value)} placeholder="One per line" /></div>
            <div><Label>Required languages</Label><Input value={form.languages} onChange={(e) => set("languages", e.target.value)} placeholder="English, Hindi, Urdu" /></div>
            <div><Label>Experience level</Label>
              <Select value={form.experience_level} onValueChange={(v) => set("experience_level", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="entry">Entry level</SelectItem>
                  <SelectItem value="mid">Mid level</SelectItem>
                  <SelectItem value="senior">Senior</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="executive">Executive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid sm:grid-cols-2 gap-2 pt-1">
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.visa_friendly} onCheckedChange={(v) => set("visa_friendly", !!v)} /> Visa-friendly / sponsorship available</label>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.halal_employer} onCheckedChange={(v) => set("halal_employer", !!v)} /> Halal/community employer</label>
              <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.urgent} onCheckedChange={(v) => set("urgent", !!v)} /> Urgent hiring</label>
            </div>
          </section>

          <section className="rounded-2xl bg-card border border-border/60 p-5 sm:p-6 space-y-4">
            <h2 className="font-semibold text-lg">Application method</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label>Method</Label>
                <Select value={form.application_method} onValueChange={(v) => set("application_method", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="easy_apply">DesiHerald Easy Apply</SelectItem>
                    <SelectItem value="external">External URL</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Target (URL / email / phone)</Label>
                <Input
                  value={form.application_target}
                  onChange={(e) => set("application_target", e.target.value)}
                  placeholder="careers@company.com"
                  disabled={form.application_method === "easy_apply"}
                />
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 self-start">
          <div className="rounded-2xl bg-card border border-border/60 p-5">
            <h3 className="font-semibold mb-3">Visibility</h3>
            <div className="space-y-2">
              {PACKAGES.map((p) => {
                const Icon = p.icon;
                const active = p.kind === "free";
                return (
                  <div key={p.kind}
                    className={`rounded-xl border p-3 ${active ? "border-primary bg-primary/5" : "border-border/60 opacity-60"}`}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold inline-flex items-center gap-2"><Icon className="h-4 w-4 text-primary" />{p.name}</span>
                      <span className="text-xs font-bold">{p.price === 0 ? "Included" : "Coming soon"}</span>
                    </div>
                    <ul className="mt-1 text-xs text-muted-foreground space-y-0.5">
                      {p.features.map((f) => <li key={f}>• {f}</li>)}
                    </ul>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              Paid placement is not yet available — featured and sponsored slots are assigned by DesiHerald staff.
            </p>
          </div>

          <Button type="button" variant="outline" className="w-full" disabled={saving} onClick={() => saveDraft()}>
            {saving ? "Saving…" : "Save draft"}
          </Button>
          <Button type="submit" className="w-full" size="lg" variant="hero" disabled={submitting || saving}>
            {submitting ? "Submitting…" : "Submit for approval"}
          </Button>
        </aside>
      </form>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default PostJob;
