import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";

// LOCAL synthetic base/Auth/assurance only. This fixture MUST NEVER be submitted to hosted Cloud.
// Real 0027/0030/0031/0032/0033 function bodies are used; Prompt 3 provider proof is not reproduced.
const db = new PGlite();
const a = "a5500000-0000-4000-8000-000000000001";
const b = "a5500000-0000-4000-8000-000000000002";
const harness = readFileSync("scripts/staging/m5_correction_sql.sql", "utf8")
  .split("4d9375f8-35de-45cd-acc0-137868397de4").join(b);
const ruleNames = [...harness.matchAll(/jsonb_build_object\('(C\d+ [^']+)'/g)].map((m) => m[1]);
let decisions: Record<string, boolean> = {};
let preCorrection = "";

async function rollbackMarker(sql = harness) {
  try {
    await db.exec(sql);
    throw new Error("Harness unexpectedly committed instead of rolling back");
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("M5_CORRECTION_ROLLBACK:")) throw error;
    return error.message;
  }
}

beforeAll(async () => {
  await db.exec(readFileSync("scripts/staging/m5_local/stub.sql", "utf8"));
  await db.exec(`INSERT INTO auth.users(id,email,email_confirmed_at) VALUES
    ('${a}','issuer@example.test',now()),('${b}','recipient@example.test',now());
    INSERT INTO public.profiles(user_id) VALUES('${a}'),('${b}');`);
  for (const path of [
    "0027_p4_entity_registry_and_owner_sync.sql",
    "0030_p4_closeout_facet_revocation_and_grant_provenance.sql",
    "0031_p5_governed_entity_transfer.sql",
    "0032_p5_permission_engine_invites_actors_bootstrap.sql",
  ]) {
    await db.exec(readFileSync(`drizzle/migrations/${path}`, "utf8"));
  }
  const preHarness = harness.slice(0, harness.indexOf("-- Separate synthetic reinstatement"))
    + "RAISE EXCEPTION 'M5_CORRECTION_ROLLBACK: pre checks=%',checks; END $probe$;";
  preCorrection = await rollbackMarker(preHarness);
  await db.exec(readFileSync("drizzle/migrations/0033_p5_suspended_invites_effective_access.sql", "utf8"));
  const marker = await rollbackMarker();
  const json = marker.split("; checks=")[1];
  if (!json) throw new Error("Missing individual rollback results");
  decisions = JSON.parse(json);
}, 30000);

afterAll(async () => { await db.close(); });

it("the pre-correction implementation fails concrete suspended/access regression checks", () => {
  expect(preCorrection).toContain('"C01 suspended facet invite denied 42501": false');
  expect(preCorrection).toContain('"C03 suspended event invite denied 42501": false');
});

it.each(ruleNames)("%s (LOCAL synthetic SQL)", (name) => {
  expect(decisions[name]).toBe(true);
});

it("rollback leaves no entity/invitation/assignment fixture and launch stays off", async () => {
  const result = await db.query<{ entities: number; invites: number; assignments: number; enabled: boolean }>(`
    SELECT (SELECT count(*)::int FROM public.entities) entities,
      (SELECT count(*)::int FROM public.entity_invitations) invites,
      (SELECT count(*)::int FROM public.event_assignments) assignments,
      private.identity_flag('professional_workspaces') enabled`);
  expect(result.rows[0]).toEqual({ entities: 0, invites: 0, assignments: 0, enabled: false });
});