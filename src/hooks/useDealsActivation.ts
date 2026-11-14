import { useCallback, useEffect, useState } from "react";
import {
  fetchOverview, fetchSupplyGaps, fetchFollowUps, fetchPilotReadiness, fetchProspects,
  fetchBusinessDetail,
  type ActivationOverview, type GapRow, type FollowUpRow, type PilotReadiness,
  type ProspectRow, type ProspectFilters,
} from "@/lib/deals/activation";

/** Generic async state used by every activation panel. */
type State<T> = { data: T | null; loading: boolean; error: string | null };

function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<State<T>>({ data: null, loading: true, error: null });
  const run = useCallback(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn()
      .then((d) => { if (alive) setState({ data: d, loading: false, error: null }); })
      .catch((e: any) => { if (alive) setState({ data: null, loading: false, error: e?.message || "Failed to load" }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => run(), [run]);
  return { ...state, refresh: run };
}

export const useDealsOverview = (days = 30) =>
  useAsync<ActivationOverview>(() => fetchOverview(days), [days]);

export const useDealsSupplyGaps = () =>
  useAsync<{ by_city: GapRow[]; by_category: GapRow[]; by_city_category: GapRow[] }>(
    () => fetchSupplyGaps(), []);

export const useDealsFollowUps = () =>
  useAsync<Record<string, FollowUpRow[] | string>>(() => fetchFollowUps(), []);

export const useDealsPilotReadiness = () =>
  useAsync<PilotReadiness>(() => fetchPilotReadiness(), []);

export const useDealsProspects = (filters: ProspectFilters) =>
  useAsync<{ rows: ProspectRow[]; total: number }>(
    () => fetchProspects(filters),
    [filters.q, filters.city, filters.category, filters.stage, filters.onlyQualified,
     filters.excludeActive, filters.limit, filters.offset]);

export const useDealsBusinessDetail = (businessId: string | null) => {
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchBusinessDetail>> | null>(null);
  const [loading, setLoading] = useState(false);
  const refresh = useCallback(async () => {
    if (!businessId) { setData(null); return; }
    setLoading(true);
    try { setData(await fetchBusinessDetail(businessId)); }
    finally { setLoading(false); }
  }, [businessId]);
  useEffect(() => { refresh(); }, [refresh]);
  return { data, loading, refresh };
};
