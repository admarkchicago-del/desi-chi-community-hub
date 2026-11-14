import { describe, it, expect } from "vitest";
import {
  MARKETPLACE_STATUSES,
  PUBLIC_MARKETPLACE_STATUSES,
  STAFF_ACTION_RESULT,
  canSellerTransition,
  isPublicMarketplaceStatus,
} from "@/lib/marketplace/status";
import { STATUS_TO_ACTION } from "@/lib/marketplace/moderation";

describe("marketplace listing lifecycle model", () => {
  it("only exposes active/sold publicly", () => {
    expect(PUBLIC_MARKETPLACE_STATUSES).toEqual(["active", "sold"]);
    expect(isPublicMarketplaceStatus("active")).toBe(true);
    expect(isPublicMarketplaceStatus("pending")).toBe(false);
    expect(isPublicMarketplaceStatus("suspended")).toBe(false);
    expect(isPublicMarketplaceStatus("spam")).toBe(false);
  });

  it("never lets a seller self-publish or self-restore", () => {
    expect(canSellerTransition("draft", "active")).toBe(false);
    expect(canSellerTransition("pending", "active")).toBe(false);
    expect(canSellerTransition("rejected", "active")).toBe(false);
    expect(canSellerTransition("suspended", "active")).toBe(false);
    expect(canSellerTransition("spam", "draft")).toBe(false);
  });

  it("allows the legitimate seller transitions", () => {
    expect(canSellerTransition("draft", "pending")).toBe(true);
    expect(canSellerTransition("active", "sold")).toBe(true);
    expect(canSellerTransition("rejected", "draft")).toBe(true);
  });

  it("maps every staff-settable status to an authority action", () => {
    for (const [status, action] of Object.entries(STATUS_TO_ACTION)) {
      expect(action).toBeDefined();
      expect(STAFF_ACTION_RESULT[action!]).toBe(status);
    }
    // seller/system-owned statuses have no staff shortcut
    expect(STATUS_TO_ACTION["draft"]).toBeUndefined();
    expect(STATUS_TO_ACTION["pending"]).toBeUndefined();
    expect(STATUS_TO_ACTION["sold"]).toBeUndefined();
  });

  it("keeps commercial state out of the status dimension", () => {
    for (const s of MARKETPLACE_STATUSES) {
      expect(s).not.toMatch(/featured|verified|premium|paid/);
    }
  });
});
