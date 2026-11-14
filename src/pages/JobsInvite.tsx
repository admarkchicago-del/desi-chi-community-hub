import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Building2, ShieldCheck, AlertTriangle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { jobsErrorMessage, acceptJobInvitation, previewJobInvitation, type InvitationPreview } from "@/lib/jobs/api";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";

const JobsInvite = () => {
  const { token = "" } = useParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [form, setForm] = useState({ name: "", about: "", website: "", phone: "" });

  useDocumentMeta({
    title: "Employer invitation | DesiHerald Jobs",
    description: "Accept your DesiHerald Jobs invitation and start hiring from the community.",
    noindex: true,
  });

  useEffect(() => {
    let alive = true;
    previewJobInvitation(token)
      .then((p) => { if (!alive) return; setPreview(p); setForm((f) => ({ ...f, name: p?.company_name ?? "" })); })
      .catch(() => { if (alive) setPreview(null); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [token]);

  const accept = async () => {
    if (!form.name.trim()) { toast.error("Company name is required."); return; }
    setAccepting(true);
    try {
      await acceptJobInvitation(token, {
        name: form.name.trim(),
        about: form.about.trim() || null,
        website: form.website.trim() || null,
        phone: form.phone.trim() || null,
      });
      toast.success("Welcome to DesiHerald Jobs", { description: "Your hiring workspace is ready." });
      navigate("/employer");
    } catch (e: any) {
      toast.error(jobsErrorMessage(e, "This invitation could not be accepted."));
    } finally {
      setAccepting(false);
    }
  };

  const invalid = !loading && (!preview || preview.status !== "pending");

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-10 max-w-2xl">
        {loading ? (
          <p className="text-sm text-muted-foreground py-16 text-center">Checking your invitation…</p>
        ) : invalid ? (
          <div className="rounded-2xl border border-border/60 bg-card p-10 text-center">
            <AlertTriangle className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <h1 className="text-xl font-bold">This invitation isn't valid</h1>
            <p className="text-sm text-muted-foreground mt-2">
              {preview?.status === "accepted"
                ? "It has already been used. Sign in to reach your hiring workspace."
                : "It may have expired or been revoked. Ask the DesiHerald team for a new link."}
            </p>
            <div className="flex gap-2 justify-center mt-5">
              <Button asChild><Link to="/employer">Go to employer dashboard</Link></Button>
              <Button asChild variant="outline"><Link to="/jobs">Browse jobs</Link></Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 text-xs text-primary font-semibold uppercase tracking-wide">
              <ShieldCheck className="h-4 w-4" /> Verified employer invitation
            </div>
            <h1 className="text-2xl md:text-3xl font-bold mt-2">
              {preview!.company_name}, start hiring on DesiHerald
            </h1>
            <p className="text-sm text-muted-foreground mt-2">
              This invitation was issued to <span className="font-medium">{preview!.email}</span>
              {[preview!.city, preview!.state].filter(Boolean).length > 0 && <> for {[preview!.city, preview!.state].filter(Boolean).join(", ")}</>}.
              It expires on {new Date(preview!.expires_at).toLocaleDateString()}.
            </p>
            {preview!.note && (
              <p className="mt-4 rounded-xl border border-border/60 bg-muted/30 p-4 text-sm">{preview!.note}</p>
            )}

            {!user && !authLoading ? (
              <div className="mt-6 rounded-2xl border border-border/60 bg-card p-6">
                <p className="text-sm">Sign in or create an account with this email to accept the invitation.</p>
                <Button asChild className="mt-3"><Link to={`/auth?redirect=/jobs/invite/${token}`}>Sign in to continue</Link></Button>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-border/60 bg-card p-6 space-y-4">
                <h2 className="font-semibold flex items-center gap-2"><Building2 className="h-4 w-4" />Confirm your hiring profile</h2>
                <div><Label>Company name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div><Label>Website</Label><Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://" /></div>
                  <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                </div>
                <div><Label>About</Label><Textarea rows={3} maxLength={1000} value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} /></div>
                <Button onClick={() => void accept()} disabled={accepting} className="w-full" variant="hero">
                  {accepting ? "Setting up…" : "Accept invitation & open my workspace"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Accepting creates an employer profile you control. Job posts still go through DesiHerald moderation before they appear publicly.
                </p>
              </div>
            )}
          </>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default JobsInvite;
