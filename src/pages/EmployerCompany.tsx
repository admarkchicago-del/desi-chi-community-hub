import MediaUploadField from "@/components/media/MediaUploadField";
import { attachMedia } from "@/lib/media/client";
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
import { useAuth } from "@/hooks/useAuth";
import { getMyEmployer, upsertEmployer } from "@/lib/jobs/api";
import { toast } from "sonner";
import { ArrowLeft, ShieldCheck } from "lucide-react";

const schema = z.object({
  name: z.string().trim().min(2, "Company name is required").max(120),
  about: z.string().trim().max(2000).optional().or(z.literal("")),
  website: z.string().trim().url("Enter a valid URL").max(255).optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email").max(255).optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
});

const EmployerCompany = () => {
  const nav = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [form, setForm] = useState({ name: "", about: "", website: "", email: "", phone: "" });
  const [employerId,setEmployerId]=useState<string|null>(null);
  const [logo,setLogo]=useState("");
  const [verified, setVerified] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    getMyEmployer()
      .then((e) => {
        if (e) {
          setEmployerId(e.id);setLogo(e.logo||"");
          setForm({
            name: e.name ?? "", about: e.about ?? "", website: e.website ?? "",
            email: e.email ?? "", phone: e.phone ?? "",
          });
          setVerified(!!e.verified);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user?.id]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => { errs[i.path[0] as string] = i.message; });
      setErrors(errs);
      return;
    }
    setErrors({});
    try {
      setSaving(true);
      const id=await upsertEmployer({
        logo,
        name: form.name.trim(),
        about: form.about || undefined,
        website: form.website || undefined,
        email: form.email || undefined,
        phone: form.phone || undefined,
      });
      await attachMedia(logo,id);
      toast.success("Employer profile saved");
      nav("/employer");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save profile");
    } finally { setSaving(false); }
  };

  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container py-20 text-center">
          <h1 className="text-2xl font-bold">Sign in to manage your company</h1>
          <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-6">
        <Button asChild variant="ghost" size="sm"><Link to="/employer"><ArrowLeft className="h-4 w-4" /> Dashboard</Link></Button>
      </section>
      <section className="container pb-12 max-w-2xl">
        <h1 className="text-2xl md:text-3xl font-bold">Employer profile</h1>
        <p className="text-sm text-muted-foreground mt-1">
          This is what candidates see on your job postings.
          {verified && <span className="ml-2 inline-flex items-center gap-1 text-primary"><ShieldCheck className="h-3.5 w-3.5" />Verified employer</span>}
        </p>

        {loading ? (
          <div className="py-16 text-center text-sm text-muted-foreground">Loading…</div>
        ) : (
          <form onSubmit={save} className="mt-6 rounded-2xl bg-card border border-border/60 p-5 sm:p-6 space-y-4">
            <div>
              <Label>Company name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} />
              {errors.name && <p className="text-xs text-destructive mt-1">{errors.name}</p>}
            </div>
            <div>
              <Label>About</Label>
              <Textarea rows={4} value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} maxLength={2000} />
              {errors.about && <p className="text-xs text-destructive mt-1">{errors.about}</p>}
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label>Website</Label>
                <Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://" />
                {errors.website && <p className="text-xs text-destructive mt-1">{errors.website}</p>}
              </div>
              <div>
                <Label>Contact email</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                {errors.email && <p className="text-xs text-destructive mt-1">{errors.email}</p>}
              </div>
            </div>
            <div>
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <MediaUploadField label="Upload employer logo" module="jobs" role="logo" value={logo} recordId={employerId} onChange={setLogo}/>
            <div className="pt-2">
              <Button type="submit" variant="hero" disabled={saving}>{saving ? "Saving…" : "Save profile"}</Button>
            </div>
          </form>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default EmployerCompany;
