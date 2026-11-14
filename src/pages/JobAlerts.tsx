import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { JOB_CATEGORIES } from "@/data/jobsTaxonomy";
import { toast } from "sonner";
import { Bell, Trash2, Info } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { deleteJobAlert, getMyJobAlerts, saveJobAlert, type JobAlertRow } from "@/lib/jobs/api";
import { trackJob } from "@/lib/jobs/analytics";

const emptyForm = { keyword: "", category: "all", city: "", frequency: "weekly" };

const JobAlerts = () => {
  const { user, loading: authLoading } = useAuth();
  const [alerts, setAlerts] = useState<JobAlertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    if (!user) { setAlerts([]); setLoading(false); return; }
    setLoading(true);
    try { setAlerts(await getMyJobAlerts()); } catch { setAlerts([]); } finally { setLoading(false); }
  };

  useEffect(() => { if (!authLoading) void load(); }, [authLoading, user?.id]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) { toast.error("Sign in to create job alerts."); return; }
    setSaving(true);
    try {
      await saveJobAlert({
        keyword: form.keyword.trim() || undefined,
        category_slug: form.category === "all" ? undefined : form.category,
        city: form.city.trim() || undefined,
        frequency: form.frequency,
      });
      trackJob({ type: "alert_created", surface: "jobs_hub", query: form.keyword || null, city: form.city || null, category: form.category === "all" ? null : form.category });
      setForm(emptyForm);
      toast.success("Alert saved");
      await load();
    } catch (err: any) {
      toast.error(err?.message ?? "Could not save the alert.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    setAlerts((p) => p.filter((a) => a.id !== id));
    try { await deleteJobAlert(id); } catch { void load(); }
  };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8">
        <h1 className="text-2xl md:text-3xl font-bold">Job Alerts</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Tell us what you're looking for and we'll match new postings to it.
        </p>

        {/* Truthful delivery status — alerts are stored and matched, email sending is not live yet. */}
        <div className="mt-4 rounded-xl border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground flex gap-2">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Alerts are saved to your account and used to match new jobs. Email delivery is not enabled yet —
            check <Link to="/jobs/search" className="underline">Search</Link> or your dashboard for matches in the meantime.
          </span>
        </div>

        {!user && !authLoading && (
          <div className="mt-4 rounded-xl border border-border/60 bg-card p-4 text-sm flex items-center justify-between gap-3 flex-wrap">
            <span>Sign in to create and manage job alerts.</span>
            <Button asChild size="sm"><Link to="/auth">Sign in</Link></Button>
          </div>
        )}

        <form onSubmit={add} className="mt-6 rounded-2xl bg-card border border-border/60 p-6 grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div><Label>Keyword</Label><Input value={form.keyword} onChange={(e) => setForm({ ...form, keyword: e.target.value })} placeholder="e.g. driver" /></div>
          <div><Label>Category</Label>
            <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {JOB_CATEGORIES.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label>City</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          <div><Label>Frequency</Label>
            <Select value={form.frequency} onValueChange={(v) => setForm({ ...form, frequency: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="instant">Instant</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" variant="hero" disabled={saving || !user}>
            <Bell className="h-4 w-4" /> {saving ? "Saving…" : "Create alert"}
          </Button>
        </form>

        <div className="mt-8 space-y-3">
          {loading ? (
            <p className="text-sm text-muted-foreground text-center py-10">Loading…</p>
          ) : alerts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-10">No alerts yet.</p>
          ) : alerts.map((a) => (
            <div key={a.id} className="rounded-xl border border-border/60 bg-card p-4 flex items-center justify-between gap-3 flex-wrap">
              <div className="text-sm">
                <span className="font-semibold">{a.keyword || "All jobs"}</span>
                <span className="text-muted-foreground"> in </span>
                <span className="font-semibold">{a.category_slug ? (JOB_CATEGORIES.find(c => c.slug === a.category_slug)?.name ?? a.category_slug) : "all categories"}</span>
                {a.city && <><span className="text-muted-foreground"> · </span><span className="font-semibold">{a.city}</span></>}
                <span className="text-muted-foreground"> · {a.frequency}</span>
              </div>
              <Button variant="ghost" size="sm" onClick={() => remove(a.id)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default JobAlerts;
