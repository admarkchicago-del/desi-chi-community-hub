// STAGING-ONLY tests. Strip from any portable patch.
import { describe, expect, it } from "vitest";
import { blockedTargetReason, configuredBackendError, stagingCsp, STAGING_BACKEND_ORIGIN, STAGING_BACKEND_REF } from "@/lib/staging/environment";

const PAGE = "https://id-preview--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app/events";

describe("staging transport guard (staging-only)", () => {
  it("accepts only the approved origin and ref", () => {
    expect(configuredBackendError(STAGING_BACKEND_ORIGIN, STAGING_BACKEND_REF)).toBeNull();
    expect(configuredBackendError("https://bcimdzwqgpkrfexutmoo.supabase.co", STAGING_BACKEND_REF)).not.toBeNull();
    expect(configuredBackendError(STAGING_BACKEND_ORIGIN, "bcimdzwqgpkrfexutmoo")).not.toBeNull();
    expect(configuredBackendError("https://x@c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud", STAGING_BACKEND_REF)).not.toBeNull();
  });
  it("allows only the page origin and staging backend", () => {
    expect(blockedTargetReason(`${STAGING_BACKEND_ORIGIN}/rest/v1/events`, PAGE)).toBeNull();
    expect(blockedTargetReason("/assets/app.js", PAGE)).toBeNull();
    expect(blockedTargetReason(STAGING_BACKEND_ORIGIN.replace("https", "wss") + "/realtime/v1", PAGE)).toBeNull();
  });
  it("blocks every other origin, including providers not on any denylist", () => {
    for (const u of [
      "https://bcimdzwqgpkrfexutmoo.supabase.co/rest/v1/",
      "https://abc.supabase.co/",
      "https://c--other-prod.lovable.cloud/",
      "https://maps.googleapis.com/maps/api/js",
      "https://fonts.googleapis.com/css2",
      "https://fonts.gstatic.com/s/x.woff2",
      "https://js.stripe.com/v3",
      "https://api.resend.com/emails",
      "https://www.youtube.com/embed/x",
      "https://unknown-new-provider.example/collect",
      `https://u:p@${new URL(PAGE).host}/x`,
    ]) expect(blockedTargetReason(u, PAGE)).not.toBeNull();
  });
  it("CSP denies frames and limits connect/font/img to self and backend", () => {
    const csp = stagingCsp(new URL(PAGE).origin);
    expect(csp).toContain("frame-src 'none'");
    expect(csp).toContain("font-src 'self' data:");
    expect(csp).not.toMatch(/googleapis|gstatic|stripe/);
  });
});
