import { describe, expect, it } from "vitest";
import { classifyTarget, lastAuthTransport, recordAuthTransport, resetAuthTransport, isAuthEndpoint } from "@/lib/staging/transportDiag";
import { DRAFT_BACKEND_ORIGIN, STAGING_BACKEND_ORIGIN } from "@/lib/staging/environment";

const page = "https://id-preview-1--cd5a7799-fecc-4d0a-94b6-c8f89a73e6a0.lovable.app";
describe("staging auth transport labels", () => {
  it("classifies only the exact backends", () => {
    expect(classifyTarget(`${page}/_port_8001/auth/v1/signup`, page)).toBe("first_party");
    expect(classifyTarget(`${DRAFT_BACKEND_ORIGIN}/_port_8001/auth/v1/signup`, page)).toBe("draft_direct");
    expect(classifyTarget(`${STAGING_BACKEND_ORIGIN}/auth/v1/signup`, page)).toBe("staging");
    expect(classifyTarget("https://evil.example/_port_8001/auth/v1/signup", page)).toBe("other");
    expect(classifyTarget(`${page}/auth`, page)).toBe("other");
  });
  it("records fixed labels and resets", () => {
    recordAuthTransport("fetch_rejected", "first_party");
    expect(lastAuthTransport()).toEqual({ stage: "fetch_rejected", target: "first_party" });
    resetAuthTransport();
    expect(lastAuthTransport()).toEqual({ stage: "none", target: "other" });
    expect(isAuthEndpoint(`${page}/_port_8001/auth/v1/token?grant_type=password`)).toBe(true);
    expect(isAuthEndpoint(`${page}/_port_8001/rest/v1/profiles`)).toBe(false);
  });
});
