import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { newsOps } from "@/lib/news/ops";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";
import { CheckCircle2, Loader2, Newspaper, ShieldAlert } from "lucide-react";

/**
 * Contributor invitation landing page. The token is validated server-side;
 * acceptance links the signed-in account to the contributor record and grants
 * the contributor role — no client-side privilege decisions.
 */
export default function AcceptNewsInvitation() {
  const { token = "" } = useParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<{ valid: boolean; reason?: string; display_name?: string; email?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta({
    title: "Contributor invitation | DesiHerald News",
    description: "Accept your DesiHerald newsroom contributor invitation and start filing stories.",
    noindex: true,
  });

  useEffect(() => {
    let alive = true;
    newsOps.invitationPreview(token)
      .then((p) => { if (alive) setPreview(p); })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : "Could not check this invitation."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [token]);

  const accept = async () => {
    setAccepting(true); setError(null);
    try {
      await newsOps.acceptInvitation(token);
      setAccepted(true);
      setTimeout(() => navigate("/dashboard/news"), 1500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not accept this invitation.");
    } finally { setAccepting(false); }
  };

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen flex items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardContent className="p-8 text-center space-y-4">{children}</CardContent>
      </Card>
    </div>
  );

  if (loading || authLoading) {
    return shell(<Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />);
  }

  if (!preview?.valid) {
    return shell(
      <>
        <ShieldAlert className="h-10 w-10 mx-auto text-destructive" />
        <h1 className="text-xl font-bold">Invitation unavailable</h1>
        <p className="text-sm text-muted-foreground">{preview?.reason ?? error ?? "This invitation link is not valid."}</p>
        <Button asChild variant="outline" className="w-full"><Link to="/news">Back to News</Link></Button>
      </>,
    );
  }

  if (accepted) {
    return shell(
      <>
        <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500" />
        <h1 className="text-xl font-bold">You're in</h1>
        <p className="text-sm text-muted-foreground">Taking you to your newsroom workspace…</p>
      </>,
    );
  }

  return shell(
    <>
      <Newspaper className="h-10 w-10 mx-auto text-primary" />
      <h1 className="text-xl font-bold">
        {preview.display_name ? `Welcome, ${preview.display_name}` : "DesiHerald contributor invitation"}
      </h1>
      <p className="text-sm text-muted-foreground">
        The DesiHerald newsroom invited you to file stories as a contributor. Accepting links this
        invitation to your account and opens your drafts workspace. Every story you submit is reviewed
        by an editor before it goes live.
      </p>
      {preview.email && (
        <p className="text-xs text-muted-foreground">Invitation sent to {preview.email}</p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {user ? (
        <Button className="w-full" disabled={accepting} onClick={() => void accept()}>
          {accepting && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />} Accept invitation
        </Button>
      ) : (
        <Button asChild className="w-full">
          <Link to={`/auth?redirect=/news/invite/${token}`}>Sign in to accept</Link>
        </Button>
      )}
    </>,
  );
}
