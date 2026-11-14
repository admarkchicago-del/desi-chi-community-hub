import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { BusinessBillingState } from "@/lib/directory/billing";

/**
 * Owner/staff view of a business's billing state.
 *
 * Read-only by construction: the RPC is SECURITY DEFINER and authorises on
 * ownership or `view_directory_billing`. There is no client path that can
 * write a subscription, a customer ID, a price ID or a period — those are
 * provisioned server-side from verified provider state only.
 */
export function useBusinessBilling(businessId: string | null | undefined) {
  const [state, setState] = useState<BusinessBillingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!businessId) { setState(null); setLoading(false); return; }
    setLoading(true);
    setError(null);
    const { data, error } = await (supabase as any).rpc("owner_business_billing", { _business_id: businessId });
    if (error) {
      setError(error.message);
      setState(null);
    } else {
      setState(data as BusinessBillingState);
    }
    setLoading(false);
  }, [businessId]);

  useEffect(() => { load(); }, [load]);

  return { state, loading, error, reload: load };
}
