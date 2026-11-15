import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
// Static pin of the applied 0025 ACL (hosted grants verified by scripts/staging/m3_account_table_acl_sql.sql).
const sql = readFileSync("drizzle/migrations/0025_m3_account_owner_table_privileges.sql", "utf8");
describe("Prompt 3 account table privileges", () => {
  it("revokes every direct privilege from PUBLIC, anon and authenticated first", () => {
    expect(sql).toMatch(/REVOKE ALL ON public\.account_preferences_v1, public\.account_privacy_requests_v1 FROM PUBLIC, anon, authenticated;/);
    expect(sql.indexOf("REVOKE ALL")).toBeLessThan(sql.indexOf("GRANT"));
  });
  it("grants only owner preference reads/writes and privacy reads", () => {
    expect(sql).toContain("GRANT SELECT, INSERT, UPDATE ON public.account_preferences_v1 TO authenticated;");
    expect(sql).toContain("GRANT SELECT ON public.account_privacy_requests_v1 TO authenticated;");
    expect(sql).not.toMatch(/TO anon/);
    expect(sql).not.toMatch(/(DELETE|TRUNCATE|TRIGGER|REFERENCES)[^;]*TO authenticated/);
  });
  it("every later Prompt 3 table creation carries an explicit revoke", () => {
    for (const f of readdirSync("drizzle/migrations").filter(f => /^00(2[5-9]|[3-9]\d)_m3_/.test(f))) {
      const body = readFileSync(`drizzle/migrations/${f}`, "utf8");
      if (/CREATE TABLE/i.test(body)) expect(body, f).toMatch(/REVOKE ALL ON/i);
    }
  });
});
