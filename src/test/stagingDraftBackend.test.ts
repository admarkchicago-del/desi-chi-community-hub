import { describe, it, expect } from "vitest";
import { blockedTargetReason, configuredBackendError, DRAFT_BACKEND_ORIGIN } from "@/lib/staging/environment";

describe("isolated draft backend allowlist", () => {
  it("accepts only the exact draft backend URL as configuration", () => {
    expect(configuredBackendError(`${DRAFT_BACKEND_ORIGIN}/_port_8001`, "")).toBeNull();
    expect(configuredBackendError(`${DRAFT_BACKEND_ORIGIN}/other`, "")).not.toBeNull();
    expect(configuredBackendError("https://evil-thr_x.lovableproject.com/_port_8001", "")).not.toBeNull();
  });
  it("allows the draft backend path but blocks other paths and sibling hosts", () => {
    expect(blockedTargetReason(`${DRAFT_BACKEND_ORIGIN}/_port_8001/auth/v1/signup`)).toBeNull();
    expect(blockedTargetReason(`${DRAFT_BACKEND_ORIGIN}/elsewhere`)).not.toBeNull();
    expect(blockedTargetReason("https://other.lovableproject.com/_port_8001/auth/v1/signup")).not.toBeNull();
  });
});
