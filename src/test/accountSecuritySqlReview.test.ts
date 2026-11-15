import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";

// Synthetic local branch coverage only, NOT hosted/provider higher-assurance E2E.
const db = new PGlite();
const actor = "b3100000-0000-4000-8000-000000000001";
const session = "b3100000-0000-4000-8000-000000000002";
const factor = "b3100000-0000-4000-8000-000000000003";
let now = 0;
beforeAll(async () => {
  await db.exec(`CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid, banned_until timestamptz);
    CREATE TABLE auth.sessions(id uuid,user_id uuid,not_after timestamptz,factor_id uuid,aal text);
    CREATE TABLE auth.mfa_factors(id uuid,user_id uuid,status text);
    CREATE TABLE auth.mfa_amr_claims(session_id uuid,authentication_method text,updated_at timestamptz);
    CREATE TABLE public.user_roles(user_id uuid,role text);
    CREATE TABLE public.account_step_up_approvals_v1(id uuid DEFAULT gen_random_uuid(),user_id uuid,session_id uuid,action text,target jsonb,expires_at timestamptz,consumed_at timestamptz,consumed_transaction bigint);
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claims',true)::jsonb $$;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT (auth.jwt()->>'sub')::uuid $$;
    INSERT INTO auth.users VALUES ('${actor}',NULL);
    INSERT INTO auth.sessions VALUES ('${session}','${actor}',NULL,'${factor}','aal2');
    INSERT INTO auth.mfa_factors VALUES ('${factor}','${actor}','verified');
    INSERT INTO auth.mfa_amr_claims VALUES ('${session}','totp',now());
    INSERT INTO public.user_roles VALUES ('${actor}','admin');`);
  await db.exec(readFileSync("src/test/fixtures/m3ReviewApplied.sql", "utf8"));
  const r = await db.query<{ epoch: number }>("SELECT floor(extract(epoch FROM now()))::float8 epoch");
  now = r.rows[0]?.epoch ?? 0;
}, 30000);
afterAll(async () => { await db.close(); });
function claims(extra: Record<string, unknown> = {}) {
  return { sub: actor, role: "authenticated", session_id: session, aal: "aal2", amr: [{ method: "totp", timestamp: now }], ...extra };
}
async function setClaims(value: Record<string, unknown>) {
  await db.query("SELECT set_config('request.jwt.claims',$1,false)", [JSON.stringify(value)]);
}
it("synthetic control reaches fresh assurance only with matching factor and session evidence", async () => {
  await setClaims(claims());
  expect((await db.query<{ fresh: boolean }>("SELECT public.account_security_fresh_v1() fresh")).rows[0]?.fresh).toBe(true);
});
it.each([
  ["null aal", { aal: null }], ["malformed aal", { aal: {} }], ["lower aal", { aal: "aal1" }],
  ["null amr", { amr: null }], ["malformed amr", { amr: {} }],
  ["null session", { session_id: null }], ["malformed session", { session_id: "bad" }],
  ["stale timestamp", { amr: "stale" }], ["future timestamp", { amr: "future" }],
  ["malformed timestamp", { amr: [{ method: "totp", timestamp: "bad" }] }],
] as const)("denies %s even with otherwise matching synthetic database evidence", async (_, patch) => {
  const extra = { ...patch } as Record<string, unknown>;
  if (extra.amr === "stale" || extra.amr === "future") extra.amr = [{ method: "totp", timestamp: now + (extra.amr === "stale" ? -601 : 60) }];
  await setClaims(claims(extra));
  expect((await db.query<{ fresh: boolean }>("SELECT public.account_security_fresh_v1() fresh")).rows[0]?.fresh).toBe(false);
  await expect(db.query("SELECT public.account_security_require_v1()")).rejects.toMatchObject({ code: "42501" });
});
it.each(["aal", "amr", "session_id"])("missing %s is boolean false and denied", async (key) => {
  const value: Record<string, unknown> = claims(); delete value[key]; await setClaims(value);
  expect((await db.query<{ fresh: boolean }>("SELECT public.account_security_fresh_v1() fresh")).rows[0]?.fresh).toBe(false);
  await expect(db.query("SELECT public.account_security_require_v1()")).rejects.toMatchObject({ code: "42501" });
});
it("database AMR outside ten minutes or in the future is denied", async () => {
  await setClaims(claims());
  for (const age of ["now()-interval '601 seconds'", "now()+interval '60 seconds'"]) {
    await db.exec(`UPDATE auth.mfa_amr_claims SET updated_at=${age}`);
    expect((await db.query<{ fresh: boolean }>("SELECT public.account_security_fresh_v1() fresh")).rows[0]?.fresh).toBe(false);
  }
  await db.exec("UPDATE auth.mfa_amr_claims SET updated_at=now()");
});
it("exact action/session/target, one-shot consumption and transaction marker are enforced locally", async () => {
  await setClaims(claims());
  await db.exec("DELETE FROM public.account_step_up_approvals_v1");
  await db.query("SELECT public.account_security_approve_v1('admin_review',$1::jsonb)", [JSON.stringify({ id: "one" })]);
  for (const [action, target] of [["admin_wrong", { id: "one" }], ["admin_review", { id: "other" }]]) {
    await expect(db.query("SELECT public.account_security_consume_v1($1,$2::jsonb)", [action, JSON.stringify(target)])).rejects.toMatchObject({ code: "42501" });
  }
  const other = "b3100000-0000-4000-8000-000000000099";
  await db.exec(`INSERT INTO auth.sessions SELECT '${other}',user_id,not_after,factor_id,aal FROM auth.sessions WHERE id='${session}'; INSERT INTO auth.mfa_amr_claims VALUES ('${other}','totp',now());`);
  await setClaims(claims({ session_id: other }));
  expect((await db.query<{ fresh: boolean }>("SELECT public.account_security_fresh_v1() fresh")).rows[0]?.fresh).toBe(true);
  await expect(db.query("SELECT public.account_security_consume_v1('admin_review','{\"id\":\"one\"}')")).rejects.toMatchObject({ code: "42501" });
  await setClaims(claims());
  await db.exec("BEGIN; SELECT public.account_security_consume_v1('admin_review','{\"id\":\"one\"}');");
  expect((await db.query<{ same: boolean }>("SELECT consumed_transaction=txid_current() same FROM public.account_step_up_approvals_v1")).rows[0]?.same).toBe(true);
  await db.exec("COMMIT");
  await expect(db.query("SELECT public.account_security_consume_v1('admin_review','{\"id\":\"one\"}')")).rejects.toMatchObject({ code: "42501" });
});
it.each([[null, {}], ["admin_review", null], ["adminXreview", {}], ["admin_review", []]])("invalid approval arguments are rejected before insertion (%s)", async (action, target) => {
  await setClaims(claims());
  await expect(db.query("SELECT public.account_security_approve_v1($1,$2::jsonb)", [action, target === null ? null : JSON.stringify(target)])).rejects.toMatchObject({ code: "22023" });
});