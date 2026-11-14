import { describe, expect, it } from "vitest";
import { parseReadiness, rate } from "@/lib/jobs/readiness";

/**
 * Permanent regression guard for the false "PILOT READY" defect.
 *
 * The Activation Center once read field names the readiness RPC never returned,
 * so every metric collapsed to 0 and `0 >= 0` reported an empty marketplace as
 * pilot ready. Readiness must now require explicit positive evidence and fail
 * closed in every degraded case.
 */

const emptyMarketplace = {
  generated_at: "2026-08-11T00:00:00Z",
  pilot_state: "internal_activation",
  overall_status: "supply_not_ready",
  supply_ready: false,
  communication_ready: false,
  blocking_reasons: ["Active jobs 0 of 25"],
  targets: { active_jobs: 25, activated_employers: 8, cities: 3, categories: 5 },
  actual: { active_jobs: 0, activated_employers: 0, cities: 0, categories: 0, pending_review: 0, expiring_7d: 0, open_reports: 0 },
  email: { state: "disabled", delivery_enabled: false, sent_30d: 0, queued_30d: 0, failed_30d: 0 },
  cities: [], categories: [], queues: {}, checklist: [], funnel: {},
  distribution: { max_jobs_single_employer: 0, top_employer_share: null, jobs_per_employer: null, by_employer: [] },
  exclusions: { test_jobs: 0, test_employers: 0, rule: "approved + unexpired + non-test" },
};

const readyMarketplace = {
  ...emptyMarketplace,
  overall_status: "eligible_for_pilot_review",
  supply_ready: true,
  communication_ready: true,
  blocking_reasons: [],
  actual: { active_jobs: 26, activated_employers: 9, cities: 4, categories: 6, pending_review: 1, expiring_7d: 0, open_reports: 0 },
  email: { state: "ready", delivery_enabled: true, sent_30d: 12, queued_30d: 0, failed_30d: 0 },
};

describe("jobs pilot readiness — fail closed", () => {
  it("renders canonical counts from a correct payload", () => {
    const v = parseReadiness(emptyMarketplace)!;
    expect(v.coverage.map((c) => `${c.actual}/${c.target}`)).toEqual(["0/25", "0/8", "0/3", "0/5"]);
    expect(v.statusLabel).toBe("SUPPLY NOT READY");
  });

  it("never reports readiness for an empty marketplace", () => {
    const v = parseReadiness(emptyMarketplace)!;
    expect(v.supplyReady).toBe(false);
    expect(v.statusLabel).not.toContain("READY FOR");
    expect(v.status).toBe("supply_not_ready");
  });

  it("fails closed when required fields are missing", () => {
    const { actual, ...noActual } = emptyMarketplace as any;
    expect(parseReadiness(noActual)).toBeNull();
    expect(parseReadiness({ ...emptyMarketplace, targets: { active_jobs: 25 } })).toBeNull();
    expect(parseReadiness({ ...emptyMarketplace, email: undefined })).toBeNull();
    expect(parseReadiness({ ...emptyMarketplace, supply_ready: "yes" })).toBeNull();
  });

  it("fails closed when the RPC returns nothing at all", () => {
    expect(parseReadiness(null)).toBeNull();
    expect(parseReadiness(undefined)).toBeNull();
    expect(parseReadiness("boom")).toBeNull();
    expect(parseReadiness({})).toBeNull();
  });

  it("rejects a ready status that the coverage evidence contradicts", () => {
    const lying = { ...readyMarketplace, actual: { ...emptyMarketplace.actual } };
    const v = parseReadiness(lying)!;
    expect(v.status).toBe("supply_not_ready");
    expect(v.supplyReady).toBe(false);
  });

  it("only becomes eligible when thresholds are genuinely met", () => {
    const v = parseReadiness(readyMarketplace)!;
    expect(v.supplyReady).toBe(true);
    expect(v.status).toBe("eligible_for_pilot_review");
    expect(v.statusLabel).toBe("ELIGIBLE FOR PILOT REVIEW");
  });

  it("does not publish the marketplace by itself", () => {
    const v = parseReadiness(readyMarketplace)!;
    expect(v.pilotState).toBe("internal_activation");
    expect(v.status).not.toBe("controlled_pilot_active");
  });

  it("refuses to print misleading zero-denominator conversion", () => {
    expect(rate(0, 0)).toBe("Not enough data");
    expect(rate(2, 4)).toBe("50%");
  });
});
