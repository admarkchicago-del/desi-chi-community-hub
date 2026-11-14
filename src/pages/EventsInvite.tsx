import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileNav from "@/components/layout/MobileNav";
import { Button } from "@/components/ui/button";
import { CalendarCheck, PartyPopper, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { acceptInvitation, lookupInvitation } from "@/lib/events/activation";
import { eventErrorMessage } from "@/lib/events/workflow";
import { useDocumentMeta } from "@/lib/seo/useDocumentMeta";

export default function EventsInvite() {
  const { token = "" } = useParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useDocumentMeta({
    title: "Organizer invitation | DesiHerald Events",
    description: "Accept your DesiHerald invitation and start publishing your community events.",
    noindex: true,
  });

  useEffect(() => {
    let active = true;
    lookupInvitation(token)
      .then((res) => { if (active) setState(res); })
      .catch((e) => { if (active) setState({ valid: false, reason: eventErrorMessage(e) }); })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [token]);

  const accept = async () => {
    if (!user) {
      navigate(`/auth?redirect=${encodeURIComponent(`/events/invite/${token}`)}`);
      return;
    }
    setBusy(true);
    try {
      await acceptInvitation(token);
      toast.success("Welcome aboard", { description: "Your organizer profile is ready." });
      navigate("/dashboard/events");
    } catch (e) {
      toast.error(eventErrorMessage(e));
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-16 max-w-xl">
        {loading || authLoading ? (
          <div className="h-40 rounded-2xl bg-muted animate-pulse" />
        ) : state?.valid ? (
          <div className="rounded-2xl border p-8 text-center space-y-4">
            <PartyPopper className="h-10 w-10 mx-auto text-primary" />
            <h1 className="text-2xl font-bold">You are invited to list events</h1>
            <p className="text-muted-foreground">
              DesiHerald invited <strong>{state.organizer_name}</strong>
              {state.city ? ` in ${state.city}` : ""} to publish community events for free.
            </p>
            {state.note && <p className="text-sm italic text-muted-foreground">“{state.note}”</p>}
            <Button size="lg" onClick={accept} disabled={busy}>
              <CalendarCheck className="h-4 w-4 mr-1.5" />
              {user ? "Accept and set up my organizer profile" : "Sign in to accept"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Listing community events on DesiHerald is free. Every event is reviewed before it goes live.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border p-8 text-center space-y-4">
            <XCircle className="h-10 w-10 mx-auto text-muted-foreground" />
            <h1 className="text-xl font-semibold">This invitation is not available</h1>
            <p className="text-muted-foreground">
              {state?.reason === "already_accepted"
                ? "This invitation has already been accepted."
                : state?.reason === "expired"
                  ? "This invitation has expired. Ask our team for a fresh link."
                  : state?.reason === "revoked"
                    ? "This invitation was withdrawn."
                    : "We could not find this invitation."}
            </p>
            <div className="flex justify-center gap-2">
              <Button variant="outline" asChild><Link to="/events">Browse events</Link></Button>
              <Button asChild><Link to="/dashboard/events/organizer">Become an organizer</Link></Button>
            </div>
          </div>
        )}
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
