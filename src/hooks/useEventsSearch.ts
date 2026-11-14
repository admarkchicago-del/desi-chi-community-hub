import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  DEFAULT_RADIUS_KM,
  eventsParamsFromSearch,
  eventsSearchToParams,
  fetchEventsFacets,
  searchEvents,
  type EventsSearchParams,
  type EventsSearchRow,
} from "@/lib/events/search";
import { useUserLocation } from "@/hooks/useUserLocation";
import { trackEvents } from "@/lib/analytics/eventsTrack";

/**
 * Canonical Events discovery state (E3).
 *
 * The URL is the single source of truth, so every discovery view is
 * shareable, back-button safe and reproducible in support tickets.
 * The shared Active Location seeds the "Where" intent on first load only —
 * once the visitor types a location it is theirs, never overwritten.
 */
export function useEventsSearchState(seedFromActiveLocation = true) {
  const [sp, setSp] = useSearchParams();
  const { location: activeLocation } = useUserLocation();
  const seeded = useRef(false);

  const params = useMemo(() => eventsParamsFromSearch(sp), [sp]);

  useEffect(() => {
    if (!seedFromActiveLocation || seeded.current) return;
    seeded.current = true;
    const hasWhere = Boolean(params.city || params.state || params.zip || params.lat != null);
    if (hasWhere) return;
    if (activeLocation.city === "all" && activeLocation.state === "all") return;
    const next = eventsSearchToParams({
      ...params,
      city: activeLocation.city !== "all" ? activeLocation.city : "",
      state: activeLocation.state !== "all" ? activeLocation.state : "",
      zip: activeLocation.zip || "",
      page: 1,
    });
    setSp(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedFromActiveLocation, activeLocation.city, activeLocation.state]);

  const apply = useCallback(
    (patch: Partial<EventsSearchParams>, opts?: { replace?: boolean }) => {
      const next: EventsSearchParams = { ...params, ...patch };
      if (!("page" in patch)) next.page = 1;
      setSp(eventsSearchToParams(next), { replace: opts?.replace ?? false });
    },
    [params, setSp],
  );

  const reset = useCallback(() => setSp(new URLSearchParams()), [setSp]);

  return { params, apply, reset };
}

/** Runs the canonical `events_search` RPC and reports the result to analytics. */
export function useEventsSearchResults(
  params: EventsSearchParams,
  opts?: { surface?: string; enabled?: boolean },
) {
  const key = JSON.stringify(params);
  const reported = useRef<string>("");

  const query = useQuery({
    queryKey: ["events-search", key],
    queryFn: () => searchEvents(params),
    enabled: opts?.enabled !== false,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (query.isLoading || query.isError || !query.data) return;
    if (reported.current === key) return;
    reported.current = key;
    const count = query.data.total;
    trackEvents({
      type: count === 0 ? "events_zero_result" : "events_search",
      surface: (opts?.surface as any) ?? "events_results",
      query: params.q || null,
      category: params.category || null,
      city: params.city || null,
      state: params.state || null,
      date_window: params.when ?? "upcoming",
      sort: params.sort ?? "date",
      result_count: count,
      metadata: { near_me: params.lat != null, page: params.page ?? 1 },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, query.isLoading, query.isError, query.data]);

  return {
    rows: (query.data?.rows ?? []) as EventsSearchRow[],
    total: query.data?.total ?? 0,
    loading: query.isLoading,
    fetching: query.isFetching,
    error: query.error as Error | null,
    refetch: query.refetch,
  };
}

/** Live counts used for honest empty states and browse affordances. */
export function useEventsFacets(city?: string, state?: string) {
  return useQuery({
    queryKey: ["events-facets", city ?? "", state ?? ""],
    queryFn: () => fetchEventsFacets(city, state),
    staleTime: 60_000,
  });
}

export type NearMeState = "idle" | "requesting" | "granted" | "denied" | "unsupported";

/** User-initiated geolocation. Coordinates live in the URL for this visit only. */
export function useEventsNearMe(apply: (p: Partial<EventsSearchParams>) => void) {
  const [state, setState] = useState<NearMeState>("idle");

  const request = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setState("unsupported");
      return;
    }
    setState("requesting");
    trackEvents({ type: "events_near_me_requested", surface: "events_results" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setState("granted");
        trackEvents({ type: "events_near_me_success", surface: "events_results" });
        apply({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
          radiusKm: DEFAULT_RADIUS_KM,
          city: "",
          state: "",
          zip: "",
          sort: "distance",
        });
      },
      () => {
        setState("denied");
        trackEvents({ type: "events_near_me_denied", surface: "events_results" });
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }, [apply]);

  return { state, request };
}
