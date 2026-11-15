import { describe, expect, it } from "vitest";
import { bindSensitiveArguments, sensitiveOperations } from "@/lib/account/sensitiveOperations";

describe("reviewed native contract bindings", () => {
  it("claim approval binds every canonical key even when optional notes are undefined", () => {
    expect(bindSensitiveArguments("admin_claim_approve", { _claim_id: "c1", _notes: undefined, _allow_transfer: true }))
      .toEqual({ _claim_id: "c1", _notes: null, _allow_transfer: true });
  });
  it("transfer and batch import are executable mappings with exact keys", () => {
    expect(sensitiveOperations.admin_transfer_business_ownership.unavailable).toBeNull();
    expect(sensitiveOperations.admin_events_import_stage.unavailable).toBeNull();
    expect(() => bindSensitiveArguments("admin_events_import_stage", { _rows: [], _source: "csv", _extra: 1 })).toThrow();
  });
  it("still-unmapped operations stay unavailable with a reason", () => {
    const blocked = Object.values(sensitiveOperations).filter(m => m.unavailable);
    expect(blocked.length).toBe(32);
    blocked.forEach(m => expect(typeof m.unavailable).toBe("string"));
  });
});
