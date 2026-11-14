import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface CheckoutAvailability {
  allowed: boolean;
  reason: string | null;
  environment: "test" | "live";
  live_billing_enabled: boolean;
  commercial_pause: boolean;
}

/**
 * Whether this product can actually be bought right now.
 *
 * The gate lives in the database and is enforced again server-side at
 * checkout; this hook exists so the owner never sees a button that would
 * fail, and reads the real reason instead of a generic error.
 */
export function useCheckoutAvailability(planCode: "premium" | "featured") {
  const [availability, setAvailability] = useState<CheckoutAvailability | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await (supabase as any).rpc("owner_checkout_availability", { _plan_code: planCode });
      if (cancelled) return;
      setAvailability(error ? null : (data as CheckoutAvailability));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [planCode]);

  return { availability, loading };
}
