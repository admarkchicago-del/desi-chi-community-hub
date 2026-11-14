import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Newspaper, Sparkles, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { newsSubmissions, loadNewsSections } from "@/lib/news/submissions";

const schema = z.object({
  name: z.string().trim().min(2, "Your name is required").max(120),
  email: z.string().trim().email("Valid email required").max(255),
  phone: z.string().trim().max(40).optional(),
  title: z.string().trim().min(8, "Headline must be at least 8 characters").max(160),
  category: z.string().min(1, "Pick a category"),
  city: z.string().trim().max(120).optional(),
  summary: z.string().trim().min(20, "Add a short summary").max(500),
  body: z.string().trim().min(60, "Tell the full story (at least 60 chars)").max(8000),
  sourceUrl: z.string().trim().url("Must be a valid URL").max(500).optional().or(z.literal("")),
  consent: z.literal(true, { errorMap: () => ({ message: "You must confirm to submit" }) }),
});

const SubmitStory = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [sections, setSections] = useState<{ slug: string; label: string }[]>([]);
  const [form, setForm] = useState({
    name: "", email: "", phone: "",
    title: "", category: "", city: "",
    summary: "", body: "", sourceUrl: "",
    consent: false as boolean,
  });
  const set = (k: string, v: string | boolean) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => { loadNewsSections().then(setSections).catch(() => setSections([])); }, []);
  useEffect(() => {
    if (user?.email && !form.email) set("email", user.email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const submit = async () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.errors[0]?.message || "Please fix the form");
      return;
    }
    if (!user) {
      navigate(`/auth?redirect=${encodeURIComponent("/news/submit")}`);
      return;
    }
    setBusy(true);
    try {
      const saved = await newsSubmissions.save({
        title: form.title,
        summary: form.summary,
        body: form.body,
        category: form.category,
        city: form.city || null,
        sourceUrl: form.sourceUrl || null,
        rightsAttested: true,
        name: form.name,
        email: form.email,
        phone: form.phone || null,
      });
      await newsSubmissions.submit(saved.id);
      toast.success("Story submitted! Our editors review submissions within 1–2 business days.");
      navigate("/dashboard/news");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-6">
        <Link to="/news" className="text-sm text-muted-foreground inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to news
        </Link>
        <h1 className="text-3xl md:text-4xl font-bold mt-3">Submit a Story</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          Share community news, tips, or first-person stories. Our editors review every submission and may follow up for verification before publishing.
          Submitting a story does not make you a DesiHerald contributor and does not guarantee publication.
        </p>
      </section>

      <section className="container grid lg:grid-cols-[1fr_360px] gap-8 pb-12">
        <div className="rounded-2xl border border-border/60 bg-card p-6 md:p-8 space-y-6">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className={`h-7 w-7 grid place-items-center rounded-full ${step >= 1 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>1</span>
            About you
            <span className="h-px flex-1 bg-border" />
            <span className={`h-7 w-7 grid place-items-center rounded-full ${step >= 2 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>2</span>
            Story
            <span className="h-px flex-1 bg-border" />
            <span className={`h-7 w-7 grid place-items-center rounded-full ${step >= 3 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>3</span>
            Review
          </div>

          {!authLoading && !user && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm text-muted-foreground">
              You'll be asked to sign in before your story reaches the newsroom, so you can track its status.
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <Label>Your name *</Label>
                <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Priya Sharma" />
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label>Email *</Label>
                  <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@example.com" />
                </div>
                <div>
                  <Label>Phone (optional)</Label>
                  <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="(312) 555-0100" />
                </div>
              </div>
              <div className="pt-2 flex justify-end">
                <Button onClick={() => setStep(2)}>Next: Your story</Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <Label>Headline *</Label>
                <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="A clear, specific headline" />
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label>Suggested section *</Label>
                  <Select value={form.category} onValueChange={(v) => set("category", v)}>
                    <SelectTrigger><SelectValue placeholder="Select section" /></SelectTrigger>
                    <SelectContent>
                      {sections.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground mt-1">Editors decide the final placement.</p>
                </div>
                <div>
                  <Label>City / Region</Label>
                  <Input value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="e.g. Chicago, IL" />
                </div>
              </div>
              <div>
                <Label>Short summary *</Label>
                <Textarea value={form.summary} onChange={(e) => set("summary", e.target.value)} rows={3} placeholder="One or two sentences that capture the story." />
              </div>
              <div>
                <Label>Full story *</Label>
                <Textarea value={form.body} onChange={(e) => set("body", e.target.value)} rows={10} placeholder="Who, what, when, where, why. Include quotes and any relevant context." />
              </div>
              <div>
                <Label>Source / reference URL (optional)</Label>
                <Input value={form.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} placeholder="https://…" />
              </div>
              <div className="pt-2 flex justify-between">
                <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                <Button onClick={() => setStep(3)}>Next: Review</Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-border/60 bg-muted/30 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-primary">
                  {sections.find((c) => c.slug === form.category)?.label || "Section"}
                </div>
                <h3 className="text-lg font-bold mt-1">{form.title || "Story headline"}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  By {form.name || "—"}{form.city ? ` · ${form.city}` : ""}
                </p>
                <p className="text-sm mt-3 line-clamp-4">{form.summary}</p>
              </div>

              <label className="flex items-start gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={form.consent}
                  onChange={(e) => set("consent", e.target.checked)}
                />
                <span>
                  I confirm this story is accurate to the best of my knowledge and I have the right to share it.
                  I understand DesiHerald editors may edit, verify or decline the submission.
                </span>
              </label>

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
                <Button variant="hero" onClick={submit} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Submit for review
                </Button>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2 text-primary">
              <Sparkles className="h-4 w-4" />
              <h3 className="font-bold">Tips for a strong submission</h3>
            </div>
            <ul className="mt-3 text-sm text-muted-foreground space-y-2 list-disc pl-5">
              <li>Lead with the most newsworthy fact.</li>
              <li>Include names, dates, and locations.</li>
              <li>Add quotes from people involved when possible.</li>
              <li>Link to original sources or documents.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2">
              <Newspaper className="h-4 w-4 text-primary" />
              <h3 className="font-bold">Editorial review</h3>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              We typically respond within 1–2 business days. Time-sensitive tips are prioritized.
              Track your submission any time under Dashboard → News.
            </p>
          </div>
        </aside>
      </section>

      <Footer />
      <MobileNav />
    </div>
  );
};

export default SubmitStory;
