import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { AlertTriangle, Building2, CheckCircle2, ShieldCheck, Tag } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import {
  acceptInvitation, activationErrorMessage, previewInvitation, type InvitationPreview,
} from "@/lib/deals/activation";

const REASON_COPY: Record<string, string> = {
  not_found: "This invitation link is not valid. Please ask DesiHerald for a new one.",
  missing: "This invitation link is incomplete.",
  expired: "This invitation has expired. Ask DesiHerald to send a fresh link.",
  revoked: "This invitation was revoked.",
  accepted: "This invitation has already been used.",
};

const DealsInvite = () => {
  const { token = "" } = useParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useDocumentMeta({
    title: "Deals invitation | DesiHerald",
    description: "Accept your DesiHerald Deals invitation and publish your first offer to the community.",
    noindex: true,
  });

  useEffect(() => {
    let alive = true;
    previewInvitation(token)
      .then((p) => alive && setPreview(p))
      .catch(() => alive && setPreview(null))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [token, user?.id]);

  const accept = async () => {
    setAccepting(true);
    try {
      const res = await acceptInvitation(token);
      toast.success(`Deals is ready for ${res.business_name}`, {
        description: "Create your first deal to go live.",
      });
      navigate("/deals/submit");
    } catch (e) {
      toast.error(activationErrorMessage(e, "This invitation could not be accepted."));
    } finally {
      setAccepting(false);
    }
  };

  const business = preview?.business;
  const invalid = !loading && (!preview || !preview.valid);

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <section className="container py-10 max-w-2xl">
        {loading ? (
          <p className="text-sm text-muted-foreground">Checking your invitation…</p>
        ) : invalid ? (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6">
            <h1 className="text-xl font-bold text-destructive inline-flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" /> Invitation unavailable
            </h1>
            <p className="text-sm text-muted-foreground mt-2">
              {REASON_COPY[preview?.reason ?? "not_found"] ?? REASON_COPY.not_found}
            </p>
            <Button asChild variant="outline" className="mt-4"><Link to="/deals">Browse deals</Link></Button>
          </div>
        ) : (
          <>
            <p className="text-xs uppercase tracking-widest text-primary font-bold">DesiHerald Deals</p>
            <h1 className="text-2xl md:text-3xl font-bold mt-1 inline-flex items-center gap-2">
              <Building2 className="h-6 w-6 text-primary" /> {business?.name}
            </h1>
            <p className="text-sm text-muted-foreground mt-2">
              You've been invited to publish deals for this business on DesiHerald.
              {business?.city ? ` Listed in ${business.city}${business.state ? `, ${business.state}` : ""}.` : ""}
            </p>

            <ul className="mt-6 space-y-2 text-sm">
              {[
                "Create offers that appear in Deals search and on your Directory listing",
                "Customers save and claim your deal, then show a voucher code in store",
                "You redeem the code at the counter and see claims and redemptions in your dashboard",
                "Every deal is reviewed by DesiHerald before it goes live",
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" /> <span>{t}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 rounded-2xl border border-border/60 bg-card p-5">
              {authLoading ? null : !user ? (
                <>
                  <p className="text-sm">Sign in with the account that manages this business to continue.</p>
                  <Button asChild className="mt-3">
                    <Link to={`/auth?redirect=${encodeURIComponent(`/deals/invite/${token}`)}`}>Sign in to continue</Link>
                  </Button>
                </>
              ) : preview?.authorized ? (
                <>
                  <p className="text-sm inline-flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Your account is an approved owner of {business?.name}.
                  </p>
                  <Button className="mt-3" size="lg" onClick={accept} disabled={accepting}>
                    <Tag className="h-4 w-4 mr-1.5" />
                    {accepting ? "Activating…" : "Accept and create my first deal"}
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm inline-flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5" />
                    <span>
                      Your account isn't an approved owner of {business?.name} yet. DesiHerald verifies business
                      ownership in the Directory before granting Deals access — this invitation cannot skip that step.
                    </span>
                  </p>
                  <Button asChild className="mt-3" variant="outline">
                    <Link to={business?.slug ? `/business/${business.slug}` : "/directory"}>Claim this business</Link>
                  </Button>
                  <p className="text-xs text-muted-foreground mt-2">
                    Once your claim is approved, return to this link to finish activation.
                  </p>
                </>
              )}
            </div>

            {preview?.expires_at && (
              <p className="text-xs text-muted-foreground mt-3">
                This invitation expires on {new Date(preview.expires_at).toLocaleDateString()}.
              </p>
            )}
          </>
        )}
      </section>
      <Footer />
      <MobileNav />
    </div>
  );
};

export default DealsInvite;
