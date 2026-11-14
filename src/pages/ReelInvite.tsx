/**
 * Reel creator invitation acceptance (R9).
 *
 * An invitation only links a person to the activation funnel and routes them
 * into the creator workspace. It never grants staff rights, never grants
 * ownership of a business, deal, event or story, and never bypasses review.
 */
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { reelsActivation } from "@/lib/reels/activation";

const REASON: Record<string, string> = {
  not_found: "This invitation link is not valid.",
  revoked: "This invitation was withdrawn by the DesiHerald team.",
  expired: "This invitation has expired. Ask the team for a fresh link.",
  used: "This invitation has already been used by another account.",
};

export default function ReelInvite() {
  const { token = "" } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState<"working" | "ok" | "error">("working");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate(`/auth?redirect=${encodeURIComponent(`/reels/invite/${token}`)}`, { replace: true });
      return;
    }
    (async () => {
      try {
        const res = await reelsActivation.acceptInvitation(token);
        if (res?.ok) { setState("ok"); return; }
        setState("error");
        setMessage(REASON[res?.reason ?? ""] ?? "This invitation could not be accepted.");
      } catch (e) {
        setState("error");
        setMessage((e as { message?: string })?.message ?? "This invitation could not be accepted.");
      }
    })();
  }, [loading, user, token, navigate]);

  return (
    <div className="container max-w-lg py-16">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">DesiHerald Reels creator invitation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {state === "working" && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Checking your invitation…
            </p>
          )}
          {state === "ok" && (
            <>
              <p className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                You are set up as a Reels creator. Every Reel is still reviewed before it goes live.
              </p>
              <div className="flex gap-2">
                <Button asChild><Link to="/dashboard/reels/new">Create your first Reel</Link></Button>
                <Button asChild variant="outline"><Link to="/reels/guidelines">Read the guidelines</Link></Button>
              </div>
            </>
          )}
          {state === "error" && (
            <>
              <p className="flex items-center gap-2 text-sm text-destructive">
                <AlertTriangle className="h-4 w-4" /> {message}
              </p>
              <Button asChild variant="outline"><Link to="/dashboard/reels">Go to my Reels</Link></Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
