import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

type GateOptions = {
  /** Override the message shown when an unauthenticated user is asked to sign in. */
  signInMessage?: string;
  /**
   * If true, route signed-in users to the unified "Post Your Need" hub
   * (`/dashboard/post`) instead of the vertical-specific target. The original
   * target is still passed forward as `?next=` so the hub can chain back into
   * the right form.
   */
  useHub?: boolean;
};

/**
 * Shared gate used by every landing-page "post / submit input" CTA
 * (classifieds, business, jobs, deals, events…).
 *
 * Usage:
 *   const gate = usePostGate();
 *   <Button onClick={() => gate("/marketplace/new", "Sign in to post a classified")}/>
 *
 *   // Land on the unified dashboard hub instead:
 *   gate("/marketplace/new", { useHub: true });
 */
export function usePostGate() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  return useCallback(
    (target: string, messageOrOptions?: string | GateOptions) => {
      if (loading) return;

      const opts: GateOptions =
        typeof messageOrOptions === "string"
          ? { signInMessage: messageOrOptions }
          : messageOrOptions || {};
      const signInMessage = opts.signInMessage ?? "Please sign in to continue";

      if (!user) {
        toast.info(signInMessage);
        navigate(`/auth?redirect=${encodeURIComponent(target)}`);
        return;
      }

      if (opts.useHub) {
        navigate(`/dashboard/post?next=${encodeURIComponent(target)}`);
        return;
      }

      navigate(target);
    },
    [user, loading, navigate]
  );
}
