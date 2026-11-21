import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Static contract checks on the applied Prompt 5 migrations (staging). Live behavior is proven by the
// hosted rollback harness (scripts/staging/m5_permission_engine_sql.sql) and the local disposable harness.
const engine = readFileSync("drizzle/migrations/0032_p5_permission_engine_invites_actors_bootstrap.sql", "utf8");
const transfer = readFileSync("drizzle/migrations/0031_p5_governed_entity_transfer.sql", "utf8");

const delegation = new Set(
  [...engine.matchAll(/\('(owner|admin)','(business|organizer)','([a-z_]+)'\)/g)].map((m) => `${m[1]}:${m[2]}:${m[3]}`),
);

describe("Prompt 5 delegation ceilings (V3 3.3)", () => {
  it("admin cannot assign owner, admin or billing manager on either facet", () => {
    for (const facet of ["business", "organizer"]) {
      for (const t of ["owner", "admin", "billing_manager"]) expect(delegation.has(`admin:${facet}:${t}`)).toBe(false);
    }
  });
  it("owner can assign admin and billing manager but never owner", () => {
    expect(delegation.has("owner:business:admin")).toBe(true);
    expect(delegation.has("owner:business:billing_manager")).toBe(true);
    expect(delegation.has("owner:business:owner")).toBe(false);
  });
  it("event roles are delegable only on the organizer facet", () => {
    expect(delegation.has("owner:business:door_staff")).toBe(false);
    expect(delegation.has("admin:organizer:door_staff")).toBe(true);
  });
});

describe("Prompt 5 activation and invitation rules", () => {
  it("professional workspaces launch flag is created disabled", () => {
    expect(engine).toContain("VALUES('professional_workspaces',false)");
  });
  it("invitations default to seven-day single-use and store only a 32-byte hash", () => {
    expect(transfer).toContain("expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days'");
    expect(transfer).toContain("token_hash bytea NOT NULL UNIQUE CHECK (length(token_hash)=32)");
  });
  it("governed transfer consumes the exact-action Prompt 3 approval first", () => {
    const body = transfer.slice(transfer.indexOf("CREATE FUNCTION public.entity_transfer_v1"));
    expect(body.indexOf("account_security_consume_v1('entity_transfer_v1'")).toBeLessThan(body.indexOf("private.entity_transfer_core("));
  });
});
