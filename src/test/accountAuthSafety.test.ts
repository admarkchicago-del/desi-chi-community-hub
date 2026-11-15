import { describe, expect, it } from "vitest";
import { safeReturnPath, recentMfa, callbackOrigin, recentRecovery } from "@/lib/account/authSafety";

describe("account security rules", () => {
  it.each(["//evil.test", "https://evil.test", "/\\evil", "/%2f%2fevil", "/dashboard\n", "/auth?redirect=/admin", "/reset-password", "/unknown"])("rejects unsafe return %s", (value) => expect(safeReturnPath(value)).toBe("/dashboard"));
  it("preserves a permitted internal destination", () => expect(safeReturnPath("/events/test?x=1")).toBe("/events/test?x=1"));
  it("requires MFA within exactly ten minutes", () => {
    expect(recentMfa([{method:"totp",timestamp:400}],1000)).toBe(true);
    expect(recentMfa([{method:"totp",timestamp:399}],1000)).toBe(false);
  });
  it("refresh or future timestamps never confer freshness", () => {
    expect(recentMfa([{method:"token_refresh",timestamp:1000}],1000)).toBe(false);
    expect(recentMfa([{method:"totp",timestamp:1001}],1000)).toBe(false);
  });
  it("rejects another callback origin", () => expect(() => callbackOrigin("https://evil.test")).toThrow());
  it("a recovery hash cannot turn a normal sign-in into recovery",()=>{
    expect(recentRecovery([{method:"password"}])).toBe(false);
    expect(recentRecovery([{method:"recovery"}])).toBe(false);
    expect(recentRecovery([{method:"recovery",timestamp:400}],1000)).toBe(true);
    expect(recentRecovery([{method:"recovery",timestamp:399}],1000)).toBe(false);
    expect(recentRecovery([{method:"recovery",timestamp:1001}],1000)).toBe(false);
    expect(recentRecovery([{method:"recovery",timestamp:"1000"}],1000)).toBe(false);
  });
});