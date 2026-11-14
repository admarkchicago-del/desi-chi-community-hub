import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  listMySavedDeals, ownerDealPerformance, toggleDealSave,
  type DealPerformanceRow, type SavedDeal,
} from "@/lib/deals/engagement";

/** Server-backed save state for a single deal (no localStorage). */
export const useDealSave = (dealId?: string | null) => {
  const { user } = useAuth();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!user || !dealId) { setSaved(false); return; }
    const refresh = async () => {
      const { data } = await supabase
        .from("deal_saves")
        .select("id")
        .eq("deal_id", dealId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled) setSaved(!!data);
    };
    void refresh();
    window.addEventListener("account-saves-changed", refresh);
    return () => { cancelled = true; window.removeEventListener("account-saves-changed", refresh); };
  }, [user, dealId]);

  const toggle = useCallback(async () => {
    if (!dealId) return false;
    setBusy(true);
    try {
      const next = await toggleDealSave(dealId);
      setSaved(next);
      return next;
    } finally {
      setBusy(false);
    }
  }, [dealId]);

  return { saved, busy, toggle, canSave: !!user };
};

/** The signed-in user's saved deals, resolved server-side. */
export const useMySavedDeals = () => {
  const { user } = useAuth();
  const [deals, setDeals] = useState<SavedDeal[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) { setDeals([]); return; }
    setLoading(true);
    try { setDeals(await listMySavedDeals()); }
    catch { setDeals([]); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { void refresh(); }, [refresh]);
  return { deals, loading, refresh };
};

/** Real per-deal performance for the businesses the user actually owns. */
export const useOwnerDealPerformance = (businessId?: string | null, days = 30) => {
  const { user } = useAuth();
  const [rows, setRows] = useState<DealPerformanceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) { setRows([]); return; }
    setLoading(true); setError(null);
    try { setRows(await ownerDealPerformance(businessId, days)); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load performance"); setRows([]); }
    finally { setLoading(false); }
  }, [user, businessId, days]);

  useEffect(() => { void refresh(); }, [refresh]);
  return { rows, loading, error, refresh };
};
