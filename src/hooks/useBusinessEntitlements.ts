import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { FEATURE_DEFAULTS, type Entitlements, type FeatureKey, entBool, entInt } from "@/lib/directory/entitlements";

export interface BusinessCommercialState {
  business_id: string;
  effective_plan: string;
  plan_expires_at: string | null;
  verified: boolean;
  featured: boolean;
  featured_ends_at: string | null;
  entitlements: Entitlements;
  granted_features: { feature_key: string; expires_at: string | null }[];
}

const FAIL_CLOSED: Entitlements = { ...FEATURE_DEFAULTS } as Entitlements;

/**
 * Presentation-only view of what a business can do right now.
 * The backend resolver (`owner_business_commercial`) is authoritative and is
 * re-checked by triggers/RPCs on every write — this hook only shapes the UI.
 * On any failure it falls back to the Free/fail-closed baseline.
 */
export function useBusinessEntitlements(businessId: string | null | undefined) {
  const [state, setState] = useState<BusinessCommercialState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!businessId) { setState(null); setLoading(false); return; }
    setLoading(true);
    setError(null);
    const { data, error } = await (supabase as any).rpc("owner_business_commercial", { _business_id: businessId });
    if (error) {
      setError(error.message);
      setState({
        business_id: businessId,
        effective_plan: "free",
        plan_expires_at: null,
        verified: false,
        featured: false,
        featured_ends_at: null,
        entitlements: FAIL_CLOSED,
        granted_features: [],
      });
    } else {
      setState(data as BusinessCommercialState);
    }
    setLoading(false);
  }, [businessId]);

  useEffect(() => { load(); }, [load]);

  const ent = state?.entitlements ?? FAIL_CLOSED;

  return {
    state,
    loading,
    error,
    reload: load,
    plan: state?.effective_plan ?? "free",
    entitlements: ent,
    can: (key: FeatureKey) => entBool(ent, key),
    limit: (key: FeatureKey) => entInt(ent, key),
  };
}
