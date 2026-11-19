import { describe, expect, it } from "vitest";
import { safeReturnPath, recentMfa, callbackOrigin, recentRecovery, recoveryIdentity } from "@/lib/account/authSafety";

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
  it("only fresh signed recovery AMR is recovery; generic otp never is",()=>{
    expect(recentRecovery([{method:"password",timestamp:1000}],1000)).toBeNull();
    expect(recentRecovery([{method:"otp",timestamp:1000}],1000)).toBeNull();
    expect(recentRecovery([{method:"recovery"}])).toBeNull();
    expect(recentRecovery([{method:"recovery",timestamp:400}],1000)).toBe(400);
    expect(recentRecovery([{method:"recovery",timestamp:399}],1000)).toBeNull();
    expect(recentRecovery([{method:"recovery",timestamp:1001}],1000)).toBeNull();
    expect(recentRecovery([{method:"recovery",timestamp:"1000"}],1000)).toBeNull();
    const c = {sub:"u1",session_id:"00000000-0000-4000-8000-000000000001",amr:[{method:"recovery",timestamp:900}]};
    expect(recoveryIdentity(c,"u1",1000)).toBe("u1:"+c.session_id);
    expect(recoveryIdentity({...c,amr:[{method:"otp",timestamp:900}]},"u1",1000)).toBeNull();
    expect(recoveryIdentity(c,"u2",1000)).toBeNull();
    expect(recoveryIdentity({...c,session_id:"x"},"u1",1000)).toBeNull();
  });

});