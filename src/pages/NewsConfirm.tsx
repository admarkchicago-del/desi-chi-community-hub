import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import useDocumentMeta from "@/lib/seo/useDocumentMeta";
import { verifySubscription } from "@/lib/news/audience";

/** Double opt-in landing page. The token is single-use and verified server-side. */
export default function NewsConfirm() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<"loading" | "active" | "invalid" | "expired" | "blocked">("loading");
  const [message, setMessage] = useState("");
  const [manageToken, setManageToken] = useState<string | null>(null);

  useDocumentMeta({
    title: "Confirm your DesiHerald News subscription",
    description: "Confirm your email address to start receiving DesiHerald News.",
    canonicalPath: "/news/confirm",
    noindex: true,
  });

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setState("invalid");
      setMessage("This confirmation link is missing its token.");
      return;
    }
    verifySubscription(token)
      .then((res) => {
        if (cancelled) return;
        setState((res.state as any) ?? "invalid");
        setMessage(res.message ?? "");
        setManageToken(res.manage_token ?? null);
      })
      .catch(() => {
        if (cancelled) return;
        setState("invalid");
        setMessage("We could not confirm this link. Please try subscribing again.");
      });
    return () => { cancelled = true; };
  }, [token]);

  const ok = state === "active";

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <Header />
      <main className="container py-20">
        <div className="max-w-md mx-auto text-center rounded-2xl border border-border bg-card p-8">
          {state === "loading" && (
            <>
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
              <p className="mt-4 text-sm text-muted-foreground">Confirming your subscription…</p>
            </>
          )}

          {state !== "loading" && (
            <>
              <div
                className={`mx-auto h-12 w-12 rounded-full grid place-items-center ${
                  ok ? "bg-emerald-500/10 text-emerald-600" : "bg-destructive/10 text-destructive"
                }`}
              >
                {ok ? <CheckCircle2 className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}
              </div>
              <h1 className="mt-4 text-xl font-bold text-secondary">
                {ok ? "You're subscribed" : state === "expired" ? "This link has expired" : "We couldn't confirm that"}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {message ||
                  (state === "expired"
                    ? "Confirmation links are valid for a limited time. Please subscribe again to get a fresh link."
                    : "This confirmation link is not valid or has already been used.")}
              </p>
              <div className="mt-6 flex flex-col gap-2">
                {ok && manageToken && (
                  <Button asChild variant="outline">
                    <Link to={`/news/preferences?token=${encodeURIComponent(manageToken)}`}>
                      Choose what you receive
                    </Link>
                  </Button>
                )}
                <Button asChild variant={ok ? "default" : "outline"}>
                  <Link to="/news">{ok ? "Read the latest" : "Back to News"}</Link>
                </Button>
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
