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

import { firstPartyDraftUrl } from "@/lib/staging/transportGuard";
describe("hosted draft first-party rewrite", () => {
  const be = `${DRAFT_BACKEND_ORIGIN}/_port_8001/auth/v1/signup`;
  const host = "id-preview-1--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app";
  it("rewrites only on the exact draft preview host", () => {
    expect(firstPartyDraftUrl(be, host, `https://${host}`)).toBe(`https://${host}/_port_8001/auth/v1/signup`);
    expect(firstPartyDraftUrl(be, "localhost:8080", "http://localhost:8080")).toBe(be);
    expect(firstPartyDraftUrl("https://other.example/_port_8001/x", host, `https://${host}`)).toBe("https://other.example/_port_8001/x");
  });
});
