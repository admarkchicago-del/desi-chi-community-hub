import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const sql = readFileSync("drizzle/migrations/0040_p5_spend_budget_and_organizer_billing_eligibility.sql", "utf8");
const between = (a: string, b: string) => sql.slice(sql.indexOf(a), sql.indexOf(b, sql.indexOf(a) + a.length));
const budgets = between("CREATE TABLE private.promotion_budget_approvals", ");\n");
const orgBilling = between("CREATE TABLE private.organizer_billing_eligibility_approvals", ");\n");
const entitled = sql.slice(sql.indexOf("CREATE OR REPLACE FUNCTION private.identity_entitled"));

describe("eligibility approval records", () => {
  it("live in the private schema with no grant to any API role and no policy", () => {
    expect(sql).not.toMatch(/CREATE TABLE public\./);
    expect(sql).not.toMatch(/\bGRANT\b/);
    expect(sql).not.toMatch(/CREATE POLICY/);
    expect(sql).not.toMatch(/CREATE (OR REPLACE )?FUNCTION public\./);
    for (const t of ["promotion_budget_approvals", "organizer_billing_eligibility_approvals"]) {
      expect(sql).toContain(`ALTER TABLE private.${t} ENABLE ROW LEVEL SECURITY`);
      expect(sql).toContain(`REVOKE ALL ON TABLE private.${t} FROM PUBLIC, anon, authenticated, service_role`);
    }
  });
  it("seed nothing and default nothing that decides eligibility", () => {
    expect(sql).not.toMatch(/INSERT INTO/i);
    for (const col of ["currency", "amount_cap_minor", "valid_from", "valid_until", "reviewed_at", "approval_reference", "approval_source"]) {
      const line = budgets.split("\n").find((l) => l.trim().startsWith(`${col} `))!;
      expect(line).toMatch(/NOT NULL/);
      expect(line).not.toMatch(/DEFAULT/);
    }
    for (const col of ["valid_from", "valid_until", "reviewed_at"]) {
      const line = orgBilling.split("\n").find((l) => l.trim().startsWith(`${col} `))!;
      expect(line).toMatch(/NOT NULL/);
      expect(line).not.toMatch(/DEFAULT/);
    }
  });
  it("budgets bind exactly one canonical facet, a positive minor-unit cap, an ISO-shaped currency and a bounded window", () => {
    expect(budgets).toContain("REFERENCES public.businesses(id)");
    expect(budgets).toContain("REFERENCES public.event_organizers(id)");
    expect(budgets).toContain("num_nonnulls(business_id, organizer_id) = 1");
    expect(budgets).toContain("amount_cap_minor bigint NOT NULL CHECK (amount_cap_minor > 0)");
    expect(budgets).toContain("currency ~ '^[A-Z]{3}$'");
    expect(budgets).toContain("valid_until > valid_from");
    expect(orgBilling).toContain("organizer_id uuid NOT NULL REFERENCES public.event_organizers(id)");
  });
  it("cannot be written from an API request and can only be revoked once", () => {
    const guard = between("CREATE FUNCTION private.eligibility_approval_write_guard", "$f$;");
    expect(guard).toContain("auth.uid() IS NOT NULL");
    expect(guard).toContain("'anon','authenticated','service_role'");
    expect(guard).toContain("OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL");
    expect(sql.match(/BEFORE INSERT OR UPDATE ON private\./g)).toHaveLength(2);
  });
});

describe("identity_entitled mapping", () => {
  it("keeps the business checkout rule and maps only the three new exact capability/facet pairs", () => {
    expect(entitled).toContain("WHEN _cap='billing.manage' AND _kind='business'");
    expect(entitled).toContain("s.billing_status IN ('trialing','active','past_due','grace')");
    expect(entitled.match(/WHEN _cap=/g)).toHaveLength(4);
    expect(entitled).toContain("WHEN _cap='billing.manage' AND _kind='organizer'");
    expect(entitled).toContain("WHEN _cap='promotions.spend_authorized' AND _kind='business'");
    expect(entitled).toContain("WHEN _cap='promotions.spend_authorized' AND _kind='organizer'");
    expect(entitled).toContain("ELSE false");
    expect(entitled).not.toMatch(/WHEN _cap='(refund\.issue|payout\.manage)'/);
  });
  it("uses the exact facet only, never the linked facet, ownership, roles or business billing", () => {
    const orgSpend = entitled.slice(entitled.indexOf("WHEN _cap='promotions.spend_authorized' AND _kind='organizer'"), entitled.indexOf("ELSE false"));
    expect(orgSpend).toContain("a.organizer_id=_scope AND a.business_id IS NULL");
    const bizSpend = entitled.slice(entitled.indexOf("WHEN _cap='promotions.spend_authorized' AND _kind='business'"), entitled.indexOf("WHEN _cap='promotions.spend_authorized' AND _kind='organizer'"));
    expect(bizSpend).toContain("a.business_id=_scope AND a.organizer_id IS NULL");
    const added = entitled.slice(entitled.indexOf("WHEN _cap='billing.manage' AND _kind='organizer'"), entitled.indexOf("ELSE false"));
    expect(added).not.toMatch(/owner_id|entity_id|identity_holds|role_template|directory_subscriptions|verified|public\.businesses|public\.event_organizers/);
    expect(added.match(/a\.revoked_at IS NULL/g)).toHaveLength(3);
    expect(added.match(/a\.valid_from<=pg_catalog\.now\(\) AND a\.valid_until>pg_catalog\.now\(\)/g)).toHaveLength(3);
    expect(added.match(/a\.currency='USD'/g)).toHaveLength(2);
  });
  it("leaves the decision function, capability manifest and role templates alone", () => {
    expect(sql).not.toMatch(/identity_decide|identity_role_template_caps|identity_capabilities|identity_delegation/);
    expect(sql).toContain("REVOKE ALL ON FUNCTION private.identity_entitled(text,text,uuid) FROM PUBLIC, anon, authenticated, service_role");
  });
});
