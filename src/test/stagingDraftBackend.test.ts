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

import { DRAFT_PREVIEW_HOST, DRAFT_PUBLISHABLE_KEY, isDraftSurface, resolveBackend, stagingCsp, STAGING_BACKEND_ORIGIN, STAGING_BACKEND_REF } from "@/lib/staging/environment";

describe("hosted draft preview backend lock", () => {
  const page = `https://${DRAFT_PREVIEW_HOST}/auth`;
  it("resolves the draft's isolated backend on the draft preview host even when the build carries existing-staging values", () => {
    const b = resolveBackend(DRAFT_PREVIEW_HOST);
    expect(b).toEqual({ url: `${DRAFT_BACKEND_ORIGIN}/_port_8001`, key: DRAFT_PUBLISHABLE_KEY, ref: "" });
    expect(configuredBackendError(b.url, b.ref, DRAFT_PREVIEW_HOST, b.key)).toBeNull();
  });
  it("blocks start-up on the draft preview host when the backend is anything else", () => {
    expect(configuredBackendError(STAGING_BACKEND_ORIGIN, STAGING_BACKEND_REF, DRAFT_PREVIEW_HOST, "k")).not.toBeNull();
    expect(configuredBackendError(`${DRAFT_BACKEND_ORIGIN}/_port_8001`, STAGING_BACKEND_REF, DRAFT_PREVIEW_HOST, DRAFT_PUBLISHABLE_KEY)).not.toBeNull();
    expect(configuredBackendError(`${DRAFT_BACKEND_ORIGIN}/_port_8001`, "", DRAFT_PREVIEW_HOST, "other-key")).not.toBeNull();
    expect(configuredBackendError(`${DRAFT_BACKEND_ORIGIN}/_port_8001`, "", "evil.lovable.app", DRAFT_PUBLISHABLE_KEY)).toBeNull(); // off-draft hosts keep the prior rules
  });
  it("blocks auth and data requests to existing staging from the draft preview host only", () => {
    for (const path of ["/auth/v1/signup", "/rest/v1/events", "/functions/v1/x", "/storage/v1/object/x"]) {
      expect(blockedTargetReason(STAGING_BACKEND_ORIGIN + path, page)).not.toBeNull();
      expect(blockedTargetReason(STAGING_BACKEND_ORIGIN + path, "http://localhost:8080/")).toBeNull();
    }
    expect(blockedTargetReason(STAGING_BACKEND_ORIGIN.replace("https", "wss") + "/realtime/v1", page)).not.toBeNull();
    expect(blockedTargetReason(`https://${DRAFT_PREVIEW_HOST}/_port_8001/auth/v1/signup`, page)).toBeNull();
    expect(stagingCsp(`https://${DRAFT_PREVIEW_HOST}`)).not.toContain(STAGING_BACKEND_ORIGIN);
  });
  it("recognises only the exact draft hosts", () => {
    expect(isDraftSurface(DRAFT_PREVIEW_HOST)).toBe(true);
    expect(isDraftSurface("id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app")).toBe(false);
    expect(isDraftSurface(`x.${DRAFT_PREVIEW_HOST}`)).toBe(false);
  });
});
