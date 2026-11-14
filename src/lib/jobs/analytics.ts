/**
 * DesiHerald Jobs demand & engagement analytics (J2).
 *
 * Mirrors the Directory (D6), Marketplace (M7) and Events (E3) pipelines:
 *  - fail-safe: analytics never breaks the product
 *  - no PII: ids, taxonomy, geography and the raw search string only
 *  - server-owned identity: `user_id` is taken from the JWT inside the RPC
 *  - environment separation: preview/localhost traffic is tagged
 */
import { supabase } from "@/integrations/supabase/client";
import { analyticsEnvironment, analyticsSessionId } from "@/lib/analytics/track";

export const JOB_EVENTS = [
  "search",
  "zero_result",
  "job_impression",
  "job_view",
  "apply_click",
  "application_started",
  "application_submitted",
  "save",
  "alert_created",
] as const;

export type JobEventType = (typeof JOB_EVENTS)[number];

export type JobSurface =
  | "jobs_hub"
  | "jobs_results"
  | "job_detail"
  | "saved_jobs"
  | "employer_dashboard"
  | "home";

export interface JobEventInput {
  type: JobEventType;
  job_id?: string | null;
  employer_id?: string | null;
  category?: string | null;
  work_mode?: string | null;
  surface?: JobSurface;
  city?: string | null;
  state?: string | null;
  query?: string | null;
  filters?: Record<string, unknown>;
  result_count?: number | null;
  position?: number | null;
  sort?: string | null;
  metadata?: Record<string, unknown>;
}

/** Events that carry no meaning without a job id. */
const JOB_SCOPED = new Set<JobEventType>([
  "job_impression",
  "job_view",
  "apply_click",
  "application_started",
  "application_submitted",
  "save",
]);

const BATCH_SIZE = 20;
const FLUSH_INTERVAL_MS = 5_000;
const MAX_QUEUE = 200;
const isBrowser = typeof window !== "undefined";

type WireEvent = Record<string, unknown>;

let queue: WireEvent[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let flushing = false;
const seen = new Set<string>();

const toWire = (e: JobEventInput): WireEvent | null => {
  if (JOB_SCOPED.has(e.type) && !e.job_id) return null;
  return {
    type: e.type,
    job_id: e.job_id ?? null,
    employer_id: e.employer_id ?? null,
    category: e.category ?? null,
    work_mode: e.work_mode ?? null,
    surface: e.surface ?? null,
    city: e.city ?? null,
    state: e.state ?? null,
    query: e.query?.trim() || null,
    filters: e.filters ?? {},
    result_count: typeof e.result_count === "number" ? Math.max(0, Math.round(e.result_count)) : null,
    position: typeof e.position === "number" ? Math.max(0, Math.round(e.position)) : null,
    sort: e.sort ?? null,
    metadata: e.metadata ?? {},
    ts: Date.now(),
  };
};

export const flushJobsAnalytics = async (): Promise<void> => {
  if (!isBrowser || flushing || queue.length === 0) return;
  flushing = true;
  const batch = queue.slice(0, BATCH_SIZE);
  queue = queue.slice(batch.length);
  try {
    await (supabase.rpc as any)("log_job_discovery_events", {
      _events: batch,
      _session_id: analyticsSessionId(),
      _environment: analyticsEnvironment(),
    });
  } catch {
    /* best-effort — drop the batch */
  } finally {
    flushing = false;
  }
};

/** Queue one Jobs signal. Never throws. */
export const trackJob = (event: JobEventInput): void => {
  if (!isBrowser) return;
  try {
    const wire = toWire(event);
    if (!wire) return;
    if (queue.length >= MAX_QUEUE) return;
    queue.push(wire);
    if (queue.length >= BATCH_SIZE) void flushJobsAnalytics();
  } catch {
    /* never break the UI */
  }
};

/** Session-deduped variant so re-renders cannot inflate counts. */
export const trackJobOnce = (key: string, event: JobEventInput): void => {
  if (seen.has(key)) return;
  seen.add(key);
  trackJob(event);
};

/**
 * One executed search = exactly one persisted row. Zero-result searches carry
 * `result_count = 0`, which is what the Activation Center reads as demand-gap.
 */
export const trackJobSearch = (
  input: Omit<JobEventInput, "type"> & { result_count: number },
): void => {
  const key = [
    "search",
    input.query ?? "",
    input.city ?? "",
    input.category ?? "",
    input.work_mode ?? "",
    JSON.stringify(input.filters ?? {}),
    input.result_count,
  ].join("|");
  trackJobOnce(key, { ...input, type: "search" });
};

export const trackJobImpression = (e: Omit<JobEventInput, "type"> & { job_id: string }): void =>
  trackJobOnce(`imp|${e.job_id}|${e.surface ?? ""}|${e.query ?? ""}`, { ...e, type: "job_impression" });

export const startJobsAnalytics = (): void => {
  if (!isBrowser || timer) return;
  timer = setInterval(() => void flushJobsAnalytics(), FLUSH_INTERVAL_MS);
  const bye = () => void flushJobsAnalytics();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") bye();
  });
  window.addEventListener("pagehide", bye);
};
