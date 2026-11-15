import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";
// Local synthetic assurance/ownership branch tests. Never changes managed Auth.
const db = new PGlite();
const actor = "b3200000-0000-4000-8000-000000000001";
const sid = "b3200000-0000-4000-8000-000000000002";
const factor = "b3200000-0000-4000-8000-000000000003";
beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid,banned_until timestamptz);
    CREATE TABLE auth.sessions(id uuid,user_id uuid,not_after timestamptz,factor_id uuid,aal text);
    CREATE TABLE auth.mfa_factors(id uuid,user_id uuid,status text);
    CREATE TABLE auth.mfa_amr_claims(session_id uuid,authentication_method text,updated_at timestamptz);
    CREATE TABLE public.user_roles(user_id uuid,role text);
    CREATE TABLE public.account_step_up_approvals_v1(id uuid DEFAULT gen_random_uuid(),user_id uuid,session_id uuid,action text,target jsonb,expires_at timestamptz,consumed_at timestamptz,consumed_transaction bigint);
    CREATE TABLE public.account_owner_operations_v1(user_id uuid,transaction_id bigint,action text,target jsonb);
    CREATE TABLE public.businesses(id uuid,owner_id uuid);
    CREATE TABLE public.candidate_profiles(user_id uuid,headline text,updated_at timestamptz);
    CREATE TABLE public.seller_profiles(user_id uuid,display_name text,identity_verified boolean);
    CREATE TABLE public.event_organizers(id uuid,user_id uuid,name text,verified boolean);
    CREATE TABLE public.admin_audit_log(id int);
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT current_setting('request.jwt.claims',true)::jsonb$$;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT (auth.jwt()->>'sub')::uuid$$;
    INSERT INTO auth.users VALUES ('${actor}',NULL);
    INSERT INTO auth.sessions VALUES ('${sid}','${actor}',NULL,'${factor}','aal2');
    INSERT INTO auth.mfa_factors VALUES ('${factor}','${actor}','verified');
    INSERT INTO auth.mfa_amr_claims VALUES ('${sid}','totp',now());
    INSERT INTO public.candidate_profiles VALUES ('${actor}','Before',now());
    INSERT INTO public.seller_profiles VALUES ('${actor}','Before',false);
    INSERT INTO public.event_organizers VALUES ('${sid}','${actor}','Before',false);`);
  await db.exec(readFileSync("src/test/fixtures/m3IntegrationApplied.sql", "utf8"));
  await db.exec(`CREATE TRIGGER account_security_write_guard_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.candidate_profiles FOR EACH ROW EXECUTE FUNCTION public.account_security_write_guard_v1();
    CREATE TRIGGER account_security_write_guard_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.seller_profiles FOR EACH ROW EXECUTE FUNCTION public.account_security_write_guard_v1();
    CREATE TRIGGER account_security_write_guard_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.event_organizers FOR EACH ROW EXECUTE FUNCTION public.account_security_write_guard_v1();
    CREATE TRIGGER account_security_write_guard_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.admin_audit_log FOR EACH ROW EXECUTE FUNCTION public.account_security_write_guard_v1();
    CREATE FUNCTION public.admin_claim_begin_review(_claim_id uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN PERFORM public.account_security_consume_v1('admin_claim_begin_review',jsonb_build_object('_claim_id',_claim_id)); INSERT INTO public.admin_audit_log VALUES(1); END$$;`);
}, 30000);
afterAll(async () => { await db.close(); });
async function claims(fresh = false) {
  const r = await db.query<{ ts: number }>("SELECT floor(extract(epoch FROM now()))::float8 ts");
  await db.query("SELECT set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: actor, role: "authenticated", session_id: sid, aal: fresh ? "aal2" : "aal1", amr: [{ method: "totp", timestamp: r.rows[0]?.ts }] })]);
}
it.each([false, true])("ordinary personal profile writes work with staff membership %s", async (staff) => {
  await claims();
  await db.exec("DELETE FROM public.user_roles");
  if (staff) await db.exec(`INSERT INTO public.user_roles VALUES('${actor}','admin')`);
  await db.exec("UPDATE public.candidate_profiles SET headline='Owner edit'");
  expect((await db.query<{ headline: string }>("SELECT headline FROM public.candidate_profiles")).rows[0]?.headline).toBe("Owner edit");
});
it("staff membership never permits protected seller verification fields or another owner's profile", async () => {
  await claims();
  await expect(db.exec("UPDATE public.seller_profiles SET identity_verified=true")).rejects.toMatchObject({ code: "42501" });
  await expect(db.exec("UPDATE public.candidate_profiles SET user_id='b3200000-0000-4000-8000-000000000099'")).rejects.toMatchObject({ code: "42501" });
});
it("organizer context permits only owner profile fields and cannot self-verify", async () => {
  await claims();
  await db.exec(`BEGIN; INSERT INTO public.account_owner_operations_v1 VALUES('${actor}',txid_current(),'events_upsert_organizer','{"_organizer_id":"${sid}"}'); UPDATE public.event_organizers SET name='Owner edit'; COMMIT;`);
  await expect(db.exec("UPDATE public.event_organizers SET verified=true")).rejects.toMatchObject({ code: "42501" });
});
it("fresh approval standalone consumption cannot unlock direct table writes", async () => {
  await claims(true);
  await db.exec(`BEGIN; SELECT public.account_security_approve_v1('admin_claim_begin_review','{"_claim_id":"${sid}"}'); SELECT public.account_security_consume_v1('admin_claim_begin_review','{"_claim_id":"${sid}"}');`);
  await expect(db.exec("INSERT INTO public.admin_audit_log VALUES(2)")).rejects.toMatchObject({ code: "42501" });
  await db.exec("ROLLBACK");
});
it("canonical exact action executes once; stale and replay deny", async () => {
  await claims(true);
  await db.exec(`SELECT public.account_security_approve_v1('admin_claim_begin_review','{"_claim_id":"${sid}"}'); SELECT public.admin_claim_begin_review('${sid}');`);
  expect((await db.query<{ count: number }>("SELECT count(*)::int count FROM public.admin_audit_log")).rows[0]?.count).toBe(1);
  await expect(db.exec(`SELECT public.admin_claim_begin_review('${sid}')`)).rejects.toMatchObject({ code: "42501" });
  await claims(false);
  await expect(db.exec(`SELECT public.admin_claim_begin_review('${sid}')`)).rejects.toMatchObject({ code: "42501" });
});
it("canonical target binding rejects extra fields and normalizes actual argument types", async () => {
  await expect(db.query("SELECT public.account_security_target_v1('admin_claim_begin_review',$1::jsonb)", [JSON.stringify({ _claim_id: sid, extra: true })])).rejects.toMatchObject({ code: "22023" });
  const r = await db.query<{ target: { _claim_id: string } }>("SELECT public.account_security_target_v1('admin_claim_begin_review',$1::jsonb) target", [JSON.stringify({ _claim_id: sid })]);
  expect(r.rows[0]?.target._claim_id).toBe(sid);
});