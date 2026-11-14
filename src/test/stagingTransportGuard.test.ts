import { describe, expect, it } from "vitest";
import { blockedTargetReason, configuredBackendError, STAGING_BACKEND_ORIGIN, STAGING_BACKEND_REF } from "@/lib/staging/environment";

describe("staging transport guard (staging-only)", () => {
  it("accepts only the approved origin and ref", () => {
    expect(configuredBackendError(STAGING_BACKEND_ORIGIN, STAGING_BACKEND_REF)).toBeNull();
    expect(configuredBackendError("https://bcimdzwqgpkrfexutmoo.supabase.co", STAGING_BACKEND_REF)).not.toBeNull();
    expect(configuredBackendError(STAGING_BACKEND_ORIGIN, "bcimdzwqgpkrfexutmoo")).not.toBeNull();
    expect(configuredBackendError("https://x@c--8f2a917d-75e1-4e3a-83e8-94e6d14a45c0-prod.lovable.cloud", STAGING_BACKEND_REF)).not.toBeNull();
  });
  it("blocks source and other backend/telemetry hosts", () => {
    expect(blockedTargetReason(`${STAGING_BACKEND_ORIGIN}/rest/v1/events`)).toBeNull();
    expect(blockedTargetReason("https://bcimdzwqgpkrfexutmoo.supabase.co/rest/v1/")).not.toBeNull();
    expect(blockedTargetReason("https://abc.supabase.co/")).not.toBeNull();
    expect(blockedTargetReason("https://c--other-prod.lovable.cloud/")).not.toBeNull();
    expect(blockedTargetReason("https://www.google-analytics.com/g/collect")).not.toBeNull();
    expect(blockedTargetReason("/assets/app.js")).toBeNull();
  });
});
