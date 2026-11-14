import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Upload, FileText, Trash2, Star, Download } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  listResumes, uploadResume, deleteResume, setPrimaryResume,
  getResumeSignedUrl, type ResumeRow,
} from "@/lib/resumes";

const CandidateProfile = () => {
  const { user, loading } = useAuth();
  const [profile, setProfile] = useState({
    headline: "", summary: "", phone: "", email: "",
    city: "", state: "IL",
    skills: "", languages: "", experience_years: "",
    work_authorization: "",
  });
  const [resumes, setResumes] = useState<ResumeRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    listResumes(user.id).then(setResumes).catch(() => {});
    supabase
      .from("candidate_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setProfile({
          headline: data.headline ?? "",
          summary: data.summary ?? "",
          phone: data.phone ?? "",
          email: data.email ?? user.email ?? "",
          city: data.city ?? "",
          state: data.state ?? "IL",
          skills: (data.skills ?? []).join(", "),
          languages: (data.languages ?? []).join(", "),
          experience_years: data.experience_years?.toString() ?? "",
          work_authorization: data.work_authorization ?? "",
        });
      });
  }, [user?.id]);

  const onResume = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!user) {
      toast.error("Sign in to upload a resume");
      return;
    }
    try {
      setUploading(true);
      const row = await uploadResume(user.id, f);
      setResumes((prev) => [row, ...prev]);
      toast.success(`${f.name} uploaded`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const onDelete = async (row: ResumeRow) => {
    if (!confirm(`Delete ${row.file_name}?`)) return;
    try {
      await deleteResume(row);
      setResumes((prev) => prev.filter((r) => r.id !== row.id));
      toast.success("Deleted");
    } catch {
      toast.error("Could not delete");
    }
  };

  const onPrimary = async (row: ResumeRow) => {
    if (!user) return;
    await setPrimaryResume(user.id, row.id);
    setResumes((prev) => prev.map((r) => ({ ...r, is_primary: r.id === row.id })));
    toast.success("Set as primary");
  };

  const onDownload = async (row: ResumeRow) => {
    const url = await getResumeSignedUrl(row.file_url);
    if (url) window.open(url, "_blank");
    else toast.error("Could not generate download link");
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Sign in to save your profile");
      return;
    }
    setSaving(true);
    const payload = {
      user_id: user.id,
      headline: profile.headline || null,
      summary: profile.summary || null,
      phone: profile.phone || null,
      email: profile.email || user.email || null,
      city: profile.city || null,
      state: profile.state || null,
      skills: profile.skills.split(",").map((s) => s.trim()).filter(Boolean),
      languages: profile.languages.split(",").map((s) => s.trim()).filter(Boolean),
      experience_years: profile.experience_years ? Number(profile.experience_years) : null,
      work_authorization: profile.work_authorization || null,
    };
    const { error } = await supabase
      .from("candidate_profiles")
      .upsert(payload, { onConflict: "user_id" });
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Profile saved");
  };

  const set = (k: keyof typeof profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setProfile((prev) => ({ ...prev, [k]: e.target.value }));

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-8">
        <h1 className="text-2xl md:text-3xl font-bold">My Profile & Resume</h1>
        <p className="text-sm text-muted-foreground mt-1">Build a profile once. Apply to any job in seconds.</p>

        {!loading && !user && (
          <div className="mt-6 rounded-2xl border border-border/60 bg-muted/40 p-5 flex items-center justify-between flex-wrap gap-3">
            <p className="text-sm">Sign in to save your profile and upload resumes.</p>
            <Button asChild variant="hero"><Link to="/auth">Sign in</Link></Button>
          </div>
        )}

        <form onSubmit={save} className="mt-6 grid lg:grid-cols-[1fr_320px] gap-6">
          <div className="space-y-6">
            <section className="rounded-2xl bg-card border border-border/60 p-6 space-y-4">
              <h2 className="font-semibold text-lg">Basic info</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div><Label>Headline</Label><Input value={profile.headline} onChange={set("headline")} placeholder="e.g. Pharmacy Tech, 4 yrs" maxLength={120} /></div>
                <div><Label>Email</Label><Input type="email" value={profile.email} onChange={set("email")} maxLength={255} /></div>
                <div><Label>Phone</Label><Input value={profile.phone} onChange={set("phone")} maxLength={40} /></div>
                <div><Label>City</Label><Input value={profile.city} onChange={set("city")} maxLength={80} /></div>
                <div><Label>State</Label><Input value={profile.state} onChange={set("state")} maxLength={4} /></div>
              </div>
              <div><Label>Summary</Label><Textarea rows={4} value={profile.summary} onChange={set("summary")} maxLength={1000} placeholder="Brief professional summary..." /></div>
            </section>

            <section className="rounded-2xl bg-card border border-border/60 p-6 space-y-4">
              <h2 className="font-semibold text-lg">Skills & languages</h2>
              <div><Label>Skills (comma separated)</Label><Input value={profile.skills} onChange={set("skills")} maxLength={400} placeholder="Customer service, QuickBooks, POS" /></div>
              <div><Label>Languages</Label><Input value={profile.languages} onChange={set("languages")} maxLength={200} placeholder="English, Hindi, Urdu, Gujarati" /></div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div><Label>Years of experience</Label><Input type="number" min={0} value={profile.experience_years} onChange={set("experience_years")} /></div>
                <div><Label>Work authorization</Label><Input value={profile.work_authorization} onChange={set("work_authorization")} maxLength={80} placeholder="US Citizen / Green Card / H1B / OPT" /></div>
              </div>
            </section>

            <section className="rounded-2xl bg-card border border-border/60 p-6 space-y-4">
              <h2 className="font-semibold text-lg">Resumes</h2>
              <label className={`border-2 border-dashed border-border/60 rounded-2xl p-8 text-center block transition-smooth ${user ? "cursor-pointer hover:border-primary/40" : "opacity-60 cursor-not-allowed"}`}>
                <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <div className="text-sm font-semibold">{uploading ? "Uploading..." : "Upload PDF or DOCX"}</div>
                <div className="text-xs text-muted-foreground mt-1">Max 10MB · {user ? "Stored privately to your account" : "Sign in to upload"}</div>
                <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={onResume} disabled={!user || uploading} />
              </label>

              {resumes.length > 0 && (
                <ul className="space-y-2">
                  {resumes.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 rounded-xl border border-border/60 bg-background p-3">
                      <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate">{r.file_name}</div>
                        <div className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}{r.is_primary && " · Primary"}</div>
                      </div>
                      <Button type="button" variant="ghost" size="sm" onClick={() => onDownload(r)}><Download className="h-4 w-4" /></Button>
                      {!r.is_primary && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => onPrimary(r)} title="Set as primary"><Star className="h-4 w-4" /></Button>
                      )}
                      <Button type="button" variant="ghost" size="sm" onClick={() => onDelete(r)} className="text-destructive"><Trash2 className="h-4 w-4" /></Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 self-start">
            <Button type="submit" className="w-full" size="lg" variant="hero" disabled={!user || saving}>
              {saving ? "Saving..." : "Save profile"}
            </Button>
            <div className="rounded-2xl bg-muted/40 border border-border/60 p-4 text-xs text-muted-foreground">
              Your profile and resumes are stored privately and shared only when you apply to a job.
            </div>
          </aside>
        </form>
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default CandidateProfile;
