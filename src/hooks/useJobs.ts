import { useCallback, useEffect, useRef, useState } from "react";
import { searchJobs, getSavedJobIds, toggleSavedJob, type JobSearchFilters } from "@/lib/jobs/api";
import { useAuth } from "@/hooks/useAuth";
import type { JobModel } from "@/data/jobsTaxonomy";


export type JobFilters = JobSearchFilters;

/**
 * Canonical Jobs search hook — backed by the `jobs_search` RPC.
 * Only approved, unexpired jobs are ever returned (enforced server-side).
 */
export function useJobsSearch(filters: JobFilters = {}) {
  const [jobs, setJobs] = useState<JobModel[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(filters);
  const latest = useRef(0);

  const run = useCallback(() => {
    const seq = ++latest.current;
    setLoading(true);
    searchJobs(JSON.parse(key) as JobFilters)
      .then((res) => {
        if (seq !== latest.current) return;
        setJobs(res.jobs);
        setTotal(res.total);
        setError(null);
      })
      .catch((e) => {
        if (seq !== latest.current) return;
        setJobs([]);
        setTotal(0);
        setError(e instanceof Error ? e.message : "Could not load jobs");
      })
      .finally(() => {
        if (seq === latest.current) setLoading(false);
      });
  }, [key]);

  useEffect(() => { run(); }, [run]);

  return { jobs, total, loading, error, refresh: run };
}

const SAVED_KEY = "dh:saved_jobs";

/**
 * Saved jobs (J2).
 *
 * Authenticated candidates are account-synchronised through `saved_jobs`
 * (server-authoritative, isolated per user). Signed-out visitors keep a purely
 * browser-local shortlist which is explicitly NOT account-synchronised — the UI
 * says so rather than implying a synced state.
 */
export function useSavedJobs() {
  const { user } = useAuth();
  const [ids, setIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); } catch { return []; }
  });

  useEffect(() => {
    let alive = true;
    if (!user) {
      try { setIds(JSON.parse(localStorage.getItem(SAVED_KEY) || "[]")); } catch { setIds([]); }
      return () => { alive = false; };
    }
    const refresh = () => getSavedJobIds()
      .then((rows) => { if (alive) setIds(rows.filter(Boolean)); })
      .catch(() => { if (alive) setIds([]); });
    void refresh();
    window.addEventListener("account-saves-changed", refresh);
    return () => { alive = false; window.removeEventListener("account-saves-changed", refresh); };
  }, [user]);

  const toggle = useCallback(async (id: string) => {
    if (!user) {
      setIds((prev) => {
        const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
        localStorage.setItem(SAVED_KEY, JSON.stringify(next));
        return next;
      });
      return;
    }
    // optimistic, reconciled by the RPC's authoritative answer
    setIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    try {
      const saved = await toggleSavedJob(id);
      setIds((prev) => (saved ? Array.from(new Set([...prev, id])) : prev.filter((x) => x !== id)));
      window.dispatchEvent(new CustomEvent("account-saves-changed", {detail: {module: "jobs", id}}));
    } catch {
      setIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    }
  }, [user]);

  return {
    savedIds: ids,
    isSaved: (id: string) => ids.includes(id),
    toggle,
    /** true when saves are persisted to the account rather than the browser */
    synced: !!user,
  };
}


const RECENT_KEY = "dh:recent_jobs";
export function useRecentJobs() {
  const [ids, setIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); } catch { return []; }
  });
  const push = (id: string) => {
    setIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 8);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      return next;
    });
  };
  return { recentIds: ids, push };
}
