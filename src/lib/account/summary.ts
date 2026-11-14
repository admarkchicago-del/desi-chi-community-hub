import { supabase } from "@/integrations/supabase/client";

export type AccountModule = "directory" | "marketplace" | "news" | "news_submissions" | "reels" | "tv" | "events" | "jobs" | "deals";
export type StatusCounts = Record<string, number>;
export interface ModuleSummary {
  version: "account-hub-module-v1";
  module: AccountModule;
  counts: StatusCounts;
  capabilities: { isOrganizer?: boolean; isEmployer?: boolean; jobApplications?: number; unreadInquiries?: number };
}
export const ACCOUNT_MODULES: AccountModule[] = ["directory", "marketplace", "news", "news_submissions", "reels", "tv", "events", "jobs", "deals"];
const PENDING = new Set(["pending", "pending_review", "submitted", "in_review", "under_review", "needs_changes", "changes_requested", "revision_requested"]);
const LIVE = new Set(["active", "published", "approved", "live"]);
export const totalOf = (c: StatusCounts) => Object.values(c).reduce((a, b) => a + b, 0);
export const pendingOf = (c: StatusCounts) => Object.entries(c).reduce((a, [s, n]) => a + (PENDING.has(s) ? n : 0), 0);
export const liveOf = (c: StatusCounts) => Object.entries(c).reduce((a, [s, n]) => a + (LIVE.has(s) ? n : 0), 0);
const plain = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
const count = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Number.isInteger(v) && v >= 0;

export function parseModuleSummary(raw: unknown, module: AccountModule): ModuleSummary {
  const invalid = () => new Error("Your account section returned invalid data. Please retry.");
  if (!plain(raw) || raw.version !== "account-hub-module-v1" || raw.module !== module || !plain(raw.counts) || !plain(raw.capabilities)) throw invalid();
  if (Object.keys(raw).sort().join(",") !== "capabilities,counts,module,version") throw invalid();
  const counts: StatusCounts = {};
  for (const [status, value] of Object.entries(raw.counts)) {
    if (!status.trim() || !count(value)) throw invalid();
    Object.defineProperty(counts, status, { value, enumerable: true });
  }
  const fields = module === "events" ? ["isOrganizer"] : module === "jobs" ? ["isEmployer", "jobApplications"] : module === "marketplace" ? ["unreadInquiries"] : [];
  if (Object.keys(raw.capabilities).sort().join(",") !== fields.sort().join(",")) throw invalid();
  for (const field of fields) {
    const value = raw.capabilities[field];
    if (field.startsWith("is") ? typeof value !== "boolean" : !count(value)) throw invalid();
  }
  return { version: "account-hub-module-v1", module, counts, capabilities: raw.capabilities };
}

export async function fetchAccountModuleSummary(module: AccountModule, signal?: AbortSignal): Promise<ModuleSummary> {
  const request = supabase.rpc("account_hub_module_summary_v1", { _module: module });
  const { data, error } = await (signal ? request.abortSignal(signal) : request);
  if (error) throw new Error("We couldn't load this account section.");
  return parseModuleSummary(data, module);
}
