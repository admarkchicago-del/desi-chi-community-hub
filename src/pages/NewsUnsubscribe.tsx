import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { subscriberByToken, unsubscribeByToken, resubscribeByToken } from "@/lib/news/audience";

/** One-click unsubscribe target for DesiHerald News emails. */
export default function NewsUnsubscribe() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [phase, setPhase] = useState<"loading" | "confirm" | "done" | "invalid">("loading");
  const [email, setEmail] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useDocumentMeta({
    title: "Unsubscribe from DesiHerald News",
    description: "Manage or stop your DesiHerald News emails.",
    canonicalPath: "/news/unsubscribe",
    noindex: true,
  });

  useEffect(() => {
    let cancelled = false;
    if (!token) { setPhase("invalid"); return; }
    subscriberByToken(token)
      .then((res) => {
        if (cancelled) return;
        if (res.state !== "ok") { setPhase("invalid"); return; }
        setEmail(res.email ?? null);
        if (res.status === "unsubscribed" || res.status === "suppressed") {
          setPhase("done");
          setMessage("You are already unsubscribed. No further DesiHerald News emails will be sent.");
        } else {
          setPhase("confirm");
        }
      })
      .catch(() => !cancelled && setPhase("invalid"));
    return () => { cancelled = true; };
  }, [token]);

  const doUnsubscribe = async () => {
    setBusy(true);
    try {
      const res = await unsubscribeByToken(token, "email_footer");
      setMessage(res.message ?? "You have been unsubscribed.");
      setPhase("done");
    } catch {
      setMessage("We could not complete that. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const doResubscribe = async () => {
    setBusy(true);
    try {
      const res = await resubscribeByToken(token);
      setMessage(res.message ?? "Your subscription is active again.");
    } catch {
      setMessage("We could not complete that. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main className="container py-20">
        <div className="max-w-md mx-auto text-center rounded-2xl border border-border bg-card p-8">
          {phase === "loading" && <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />}

          {phase === "invalid" && (
            <>
              <div className="mx-auto h-12 w-12 rounded-full bg-destructive/10 text-destructive grid place-items-center">
                <XCircle className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-xl font-bold text-secondary">This link is not valid</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                The unsubscribe link may have been altered. Use the link in a recent DesiHerald News email.
              </p>
              <Button asChild className="mt-6" variant="outline"><Link to="/news">Back to News</Link></Button>
            </>
          )}

          {phase === "confirm" && (
            <>
              <h1 className="text-xl font-bold text-secondary">Unsubscribe from DesiHerald News?</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {email ? <>We will stop sending DesiHerald News to <span className="font-medium text-foreground">{email}</span>.</> : "We will stop sending DesiHerald News to this address."}
              </p>
              <div className="mt-6 flex flex-col gap-2">
                <Button variant="destructive" onClick={doUnsubscribe} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Unsubscribe"}
                </Button>
                <Button asChild variant="outline">
                  <Link to={`/news/preferences?token=${encodeURIComponent(token)}`}>
                    Get fewer emails instead
                  </Link>
                </Button>
              </div>
            </>
          )}

          {phase === "done" && (
            <>
              <div className="mx-auto h-12 w-12 rounded-full bg-emerald-500/10 text-emerald-600 grid place-items-center">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="mt-4 text-xl font-bold text-secondary">You're unsubscribed</h1>
              <p className="mt-2 text-sm text-muted-foreground">{message}</p>
              <div className="mt-6 flex flex-col gap-2">
                <Button variant="outline" onClick={doResubscribe} disabled={busy}>
                  Changed your mind? Resubscribe
                </Button>
                <Button asChild><Link to="/news">Back to News</Link></Button>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
