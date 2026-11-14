import { AlertTriangle, Lock, PauseCircle } from "lucide-react";
import { useMarketplaceLaunch } from "@/hooks/useMarketplaceLaunch";
import { LAUNCH_STATE_LABEL } from "@/lib/marketplace/launch";

/**
 * Honest, launch-aware messaging for the public Marketplace.
 *
 * Staff keep working while the module is closed, but they are always told
 * that the public cannot see what they see.
 */
export default function MarketplaceLaunchNotice() {
  const { status, loading } = useMarketplaceLaunch();
  if (loading || !status) return null;

  if (!status.public_enabled) {
    if (status.viewer_is_staff) {
      return (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="text-sm">
            <p className="font-medium">Marketplace is not public yet · {LAUNCH_STATE_LABEL[status.state]}</p>
            <p className="text-muted-foreground">
              You can see listings because you are staff. Visitors currently see an unavailable notice.
              {status.pause_reason ? ` Reason: ${status.pause_reason}` : ""}
            </p>
          </div>
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-border/70 bg-muted/30 p-8 text-center">
        <PauseCircle className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Marketplace is opening soon</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {status.status_message ||
            "We are putting the finishing touches on Desi Herald Marketplace. Check back shortly — the rest of Desi Herald is fully available in the meantime."}
        </p>
      </div>
    );
  }

  if (!status.inquiries_enabled || !status.submissions_enabled) {
    return (
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-border/70 bg-muted/40 p-4">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="text-sm">
          <p className="font-medium">Some Marketplace actions are paused</p>
          <p className="text-muted-foreground">
            {!status.inquiries_enabled && "Contacting sellers is temporarily unavailable. "}
            {!status.submissions_enabled && "New listing submissions are temporarily on hold. "}
            Browsing is unaffected.
          </p>
        </div>
      </div>
    );
  }

  return null;
}
