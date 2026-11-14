import { useEffect, useState } from "react";
import {
  fetchMarketplaceLaunchStatus,
  type MarketplaceLaunchStatus,
} from "@/lib/marketplace/launch";

/**
 * Reads the Marketplace launch gate once per mount. The value is advisory for
 * the UI only — the database enforces the same rules on every write.
 */
export function useMarketplaceLaunch() {
  const [status, setStatus] = useState<MarketplaceLaunchStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      const s = await fetchMarketplaceLaunchStatus();
      if (!alive) return;
      setStatus(s);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, []);

  return {
    status,
    loading,
    publicEnabled: status?.public_enabled ?? false,
    viewerIsStaff: status?.viewer_is_staff ?? false,
    submissionsEnabled: status?.submissions_enabled ?? false,
    inquiriesEnabled: status?.inquiries_enabled ?? false,
    checkoutEnabled: status?.checkout_enabled ?? false,
  };
}
