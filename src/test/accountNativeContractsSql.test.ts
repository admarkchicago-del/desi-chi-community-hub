import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
// LOCAL SYNTHETIC schema + applied staging definitions (after 0021). Higher assurance
// here is simulated with local auth rows/claims; it is NOT provider MFA end-to-end.
const db = new PGlite();
const staff = "b3400000-0000-4000-8000-000000000001";
const sidA = "b3400000-0000-4000-8000-0000000000a1";
const sidB = "b3400000-0000-4000-8000-0000000000b1";
const factor = "b3400000-0000-4000-8000-0000000000f1";
const claimant = "b3400000-0000-4000-8000-000000000002";
const rival = "b3400000-0000-4000-8000-000000000003";
const priorOwner = "b3400000-0000-4000-8000-000000000004";
const biz = "b3400000-0000-4000-8000-000000000010";
const biz2 = "b3400000-0000-4000-8000-000000000011";
const claim = "b3400000-0000-4000-8000-000000000020";
const rivalClaim = "b3400000-0000-4000-8000-000000000021";
const claim2 = "b3400000-0000-4000-8000-000000000022";
const listing = "b3400000-0000-4000-8000-000000000030";
const foreignListing = "b3400000-0000-4000-8000-000000000031";
const employer = "b3400000-0000-4000-8000-000000000040";
const foreignEmployer = "b3400000-0000-4000-8000-000000000041";
const job = "b3400000-0000-4000-8000-000000000050";
const foreignJob = "b3400000-0000-4000-8000-000000000051";
const guarded = ["user_roles","businesses","business_claims","business_ownership_events","admin_audit_log","events","event_organizers","event_imports","classifieds_listings","jobs","job_moderation_logs"];

beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid,banned_until timestamptz);
    CREATE TABLE auth.sessions(id uuid,user_id uuid,not_after timestamptz,factor_id uuid,aal text);
    CREATE TABLE auth.mfa_factors(id uuid,user_id uuid,status text);
    CREATE TABLE auth.mfa_amr_claims(session_id uuid,authentication_method text,updated_at timestamptz);
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT current_setting('request.jwt.claims',true)::jsonb$$;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT (auth.jwt()->>'sub')::uuid$$;
    CREATE TYPE public.app_role AS ENUM ('visitor','business_owner','advertiser','admin','editor','sales_admin','moderator','contributor','super_admin','content_manager','event_organizer','employer');
    CREATE TYPE public.claim_status AS ENUM ('pending','under_review','verification_required','approved','rejected','cancelled','revoked');
    CREATE TYPE public.content_status AS ENUM ('draft','published','archived');
    CREATE TYPE public.event_category AS ENUM ('community','religious','cultural','food');
    CREATE TYPE public.event_source AS ENUM ('organizer_self_service','invited_organizer','business_owner','staff_assisted','approved_import');
    CREATE TYPE public.event_import_source AS ENUM ('csv','gcal','ical','facebook');
    CREATE TYPE public.event_import_status AS ENUM ('pending','completed','failed');
    CREATE TYPE public.classified_status AS ENUM ('draft','pending','active','expired','rejected');
    CREATE TABLE public.user_roles(user_id uuid,role public.app_role,UNIQUE(user_id,role));
    CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role)$$;
    CREATE TABLE public.account_step_up_approvals_v1(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,session_id uuid,action text,target jsonb,expires_at timestamptz,consumed_at timestamptz,consumed_transaction bigint);
    CREATE TABLE public.account_owner_operations_v1(user_id uuid,transaction_id bigint,action text,target jsonb);
    CREATE TABLE public.account_claim_role_scope_v1(actor_id uuid NOT NULL,session_id uuid NOT NULL,transaction_id bigint NOT NULL,action text NOT NULL,business_id uuid NOT NULL,claim_id uuid,new_owner_id uuid NOT NULL,PRIMARY KEY(actor_id,session_id,transaction_id));
    CREATE TABLE public.account_event_import_scope_v1(approval_id uuid PRIMARY KEY,actor_id uuid NOT NULL,session_id uuid NOT NULL,transaction_id bigint NOT NULL,row_index integer NOT NULL,payload jsonb NOT NULL);
    CREATE TABLE public.businesses(id uuid PRIMARY KEY,owner_id uuid,name text);
    CREATE TABLE public.business_claims(id uuid PRIMARY KEY,business_id uuid,user_id uuid,status public.claim_status,reviewed_by uuid,reviewed_at timestamptz,staff_findings text,decision_reason text);
    CREATE TABLE public.business_ownership_events(id uuid DEFAULT gen_random_uuid(),business_id uuid,claim_id uuid,action text,previous_owner_id uuid,new_owner_id uuid,reason text,actor_id uuid,created_at timestamptz DEFAULT now());
    CREATE TABLE public.admin_audit_log(id uuid DEFAULT gen_random_uuid(),actor_id uuid,action text,module text,record_table text,record_id text,diff jsonb,created_at timestamptz DEFAULT now());
    CREATE TABLE public.event_organizers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,name text,slug text,email text,is_active boolean,invited_by uuid);
    CREATE TABLE public.events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),title text,description text,description_long text,starts_at timestamptz,ends_at timestamptz,timezone text,location text,address text,city text,state text,zip text,category public.event_category,cover_image text,external_url text,is_free boolean,is_virtual boolean,price_from_cents int,organizer_id uuid,business_id uuid,status public.content_status,moderation_status text,source public.event_source,created_by_staff uuid,submitter_id uuid,organizer_confirmed_at timestamptz,duplicate_of uuid,duplicate_checked_at timestamptz,is_test boolean,slug text);
    CREATE TABLE public.event_imports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,source public.event_import_source,payload jsonb,status public.event_import_status DEFAULT 'pending',imported_count int DEFAULT 0);
    CREATE FUNCTION public.events_slugify(text) RETURNS text LANGUAGE sql IMMUTABLE AS $$SELECT lower(regexp_replace($1,'[^a-zA-Z0-9]+','-','g'))$$;
    CREATE FUNCTION public.events_duplicate_candidates(text,timestamptz,text) RETURNS TABLE(id uuid) LANGUAGE sql AS $$SELECT e.id FROM public.events e WHERE e.title=$1 AND e.starts_at=$2$$;
    CREATE TABLE public.classifieds_listings(id uuid PRIMARY KEY,seller_id uuid NOT NULL,status public.classified_status,expires_at timestamptz,expired_at timestamptz,renewed_at timestamptz,renewal_count int NOT NULL DEFAULT 0,updated_at timestamptz,published_at timestamptz,title text,description text,search_vector tsvector GENERATED ALWAYS AS (to_tsvector('english',coalesce(title,'')||' '||coalesce(description,''))) STORED);
    CREATE FUNCTION public.marketplace_listing_duration_days(uuid) RETURNS int LANGUAGE sql AS $$SELECT 30$$;
    CREATE TABLE public.employers(id uuid PRIMARY KEY,owner_id uuid);
    CREATE TABLE public.jobs(id uuid PRIMARY KEY,employer_id uuid,status text,moderation_status text,rejection_reason text,expires_at timestamptz,renewed_at timestamptz,renew_count int NOT NULL DEFAULT 0,updated_at timestamptz,title text);
    CREATE TABLE public.jobs_launch_settings(id boolean PRIMARY KEY,default_job_duration_days int); INSERT INTO public.jobs_launch_settings VALUES(true,30);
    CREATE TABLE public.job_moderation_logs(job_id uuid,actor_id uuid,action text,notes text);
    INSERT INTO auth.users VALUES('${staff}',NULL),('${claimant}',NULL),('${rival}',NULL);
    INSERT INTO auth.sessions VALUES('${sidA}','${staff}',NULL,'${factor}','aal2'),('${sidB}','${staff}',NULL,'${factor}','aal2');
    INSERT INTO auth.mfa_factors VALUES('${factor}','${staff}','verified');`);
  const fixture = readFileSync("src/test/fixtures/m3NativeContractsApplied.sql", "utf8");
  await db.exec(fixture);
  for (const t of guarded) await db.exec(`CREATE TRIGGER account_security_write_guard_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.${t} FOR EACH ROW EXECUTE FUNCTION public.account_security_write_guard_v1();`);
}, 60000);
afterAll(async () => { await db.close(); });

async function as(sub: string | null, opts: { fresh?: boolean; session?: string; amrAge?: number } = {}) {
  if (!sub) { await db.query("SELECT set_config('request.jwt.claims','{}',false)"); return; }
  const r = await db.query<{ ts: number }>("SELECT floor(extract(epoch FROM now()))::float8 ts");
  const ts = (r.rows[0]?.ts ?? 0) - (opts.amrAge ?? 0);
  const session = opts.session ?? sidA;
  await db.query("SELECT set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub, role: "authenticated", session_id: session, aal: opts.fresh ? "aal2" : "aal1", amr: [{ method: "totp", timestamp: ts }] })]);
}
const count = async (sql: string) => (await db.query<{ n: number }>(`SELECT (${sql})::int n`)).rows[0]?.n;
const one = async <T,>(sql: string) => (await db.query<T>(sql)).rows[0];
async function approve(action: string, target: Record<string, unknown>) {
  await db.query("SELECT public.account_security_approve_v1($1,$2::jsonb)", [action, JSON.stringify(target)]);
}

beforeEach(async () => {
  await as(null);
  await db.exec(`DELETE FROM public.user_roles; DELETE FROM public.account_step_up_approvals_v1; DELETE FROM public.business_ownership_events; DELETE FROM public.admin_audit_log; DELETE FROM public.business_claims; DELETE FROM public.businesses; DELETE FROM public.events; DELETE FROM public.event_organizers; DELETE FROM public.event_imports; DELETE FROM public.classifieds_listings; DELETE FROM public.jobs; DELETE FROM public.employers; DELETE FROM public.job_moderation_logs;
    DELETE FROM auth.mfa_amr_claims; INSERT INTO auth.mfa_amr_claims VALUES('${sidA}','totp',now()),('${sidB}','totp',now());
    DROP TRIGGER IF EXISTS test_audit_denial ON public.admin_audit_log; DROP FUNCTION IF EXISTS public.test_audit_denial();
    INSERT INTO public.user_roles VALUES('${staff}','moderator');
    INSERT INTO public.businesses VALUES('${biz}',NULL,'Synthetic biz'),('${biz2}','${priorOwner}','Owned biz');
    INSERT INTO public.business_claims VALUES('${claim}','${biz}','${claimant}','pending',NULL,NULL,NULL,NULL),('${rivalClaim}','${biz}','${rival}','under_review',NULL,NULL,NULL,NULL),('${claim2}','${biz2}','${claimant}','pending',NULL,NULL,NULL,NULL);
    INSERT INTO public.classifieds_listings VALUES('${listing}','${staff}','expired',now()-interval '1 day',now()-interval '1 day',NULL,2,now(),now()-interval '40 days','Mine'),('${foreignListing}','${claimant}','expired',now()-interval '1 day',now()-interval '1 day',NULL,0,now(),now()-interval '40 days','Theirs');
    INSERT INTO public.employers VALUES('${employer}','${staff}'),('${foreignEmployer}','${claimant}');
    INSERT INTO public.jobs VALUES('${job}','${employer}','expired','approved',NULL,now()-interval '1 day',NULL,1,now(),'Mine'),('${foreignJob}','${foreignEmployer}','approved','approved',NULL,now()+interval '2 days',NULL,0,now(),'Theirs');
    SELECT set_config('app.bypass_business_guard','prior-b',false), set_config('app.claim_rpc','prior-c',false), set_config('app.events_workflow','prior-e',false), set_config('app.bypass_marketplace_guard','prior-m',false), set_config('app.jobs_privileged','prior-j',false);`);
});

describe("claim approval native role contract (synthetic assurance)", () => {
  const target = { _claim_id: claim, _notes: null, _allow_transfer: false };
  it("approves exactly one claimant, grants only business_owner to that claimant, closes rivals, audits and restores context", async () => {
    await as(staff, { fresh: true });
    await approve("admin_claim_approve", target);
    await db.exec(`SELECT public.admin_claim_approve('${claim}',NULL,false)`);
    await as(null);
    expect(await one<{ owner_id: string }>(`SELECT owner_id FROM public.businesses WHERE id='${biz}'`)).toEqual({ owner_id: claimant });
    expect((await db.query(`SELECT user_id::text, role::text FROM public.user_roles WHERE user_id<>'${staff}'`)).rows).toEqual([{ user_id: claimant, role: "business_owner" }]);
    expect(await count(`SELECT count(*) FROM public.business_claims WHERE id='${rivalClaim}' AND status='rejected'`)).toBe(1);
    expect(await count("SELECT count(*) FROM public.business_ownership_events WHERE action='granted'")).toBe(1);
    expect(await count("SELECT count(*) FROM public.admin_audit_log WHERE action='claim_approved'")).toBe(1);
    expect(await count("SELECT count(*) FROM public.account_claim_role_scope_v1")).toBe(0);
    expect(await one(`SELECT current_setting('app.bypass_business_guard') b, current_setting('app.claim_rpc') c`)).toEqual({ b: "prior-b", c: "prior-c" });
  });
  it("replay, low assurance, stale AMR and wrong session deny without effects", async () => {
    await as(staff, { fresh: true });
    await approve("admin_claim_approve", target);
    await as(staff, { fresh: false });
    await expect(db.exec(`SELECT public.admin_claim_approve('${claim}',NULL,false)`)).rejects.toMatchObject({ code: "42501" });
    await as(staff, { fresh: true, amrAge: 900 });
    await expect(db.exec(`SELECT public.admin_claim_approve('${claim}',NULL,false)`)).rejects.toMatchObject({ code: "42501" });
    await as(staff, { fresh: true, amrAge: -120 });
    await expect(db.exec(`SELECT public.admin_claim_approve('${claim}',NULL,false)`)).rejects.toMatchObject({ code: "42501" });
    await as(staff, { fresh: true, session: sidB });
    await expect(db.exec(`SELECT public.admin_claim_approve('${claim}',NULL,false)`)).rejects.toMatchObject({ code: "42501" });
    await as(staff, { fresh: true });
    await db.exec(`SELECT public.admin_claim_approve('${claim}',NULL,false)`);
    await expect(db.exec(`SELECT public.admin_claim_approve('${claim}',NULL,false)`)).rejects.toMatchObject({ code: "42501" });
    await as(null);
    expect(await count("SELECT count(*) FROM public.user_roles WHERE role='business_owner'")).toBe(1);
  });
  it("NULL or false allow-transfer and missing senior permission never replace an existing owner", async () => {
    await as(staff, { fresh: true });
    await approve("admin_claim_approve", { _claim_id: claim2, _notes: null, _allow_transfer: null });
    await expect(db.exec(`SELECT public.admin_claim_approve('${claim2}',NULL,NULL)`)).rejects.toThrow(/explicit ownership transfer/);
    await approve("admin_claim_approve", { _claim_id: claim2, _notes: null, _allow_transfer: true });
    await expect(db.exec(`SELECT public.admin_claim_approve('${claim2}',NULL,true)`)).rejects.toThrow(/senior administrator/);
    await as(null);
    expect(await one(`SELECT owner_id FROM public.businesses WHERE id='${biz2}'`)).toEqual({ owner_id: priorOwner });
    expect(await count("SELECT count(*) FROM public.user_roles WHERE role='business_owner'")).toBe(0);
  });
  it("role removal after approval and audit failure roll back every effect, leaving the approval unconsumed", async () => {
    await as(staff, { fresh: true });
    await approve("admin_claim_approve", target);
    await as(null); await db.exec(`DELETE FROM public.user_roles; INSERT INTO public.user_roles VALUES('${staff}','editor')`);
    await as(staff, { fresh: true });
    await expect(db.exec(`SELECT public.admin_claim_approve('${claim}',NULL,false)`)).rejects.toThrow(/not authorized/);
    await as(null); await db.exec(`DELETE FROM public.user_roles; INSERT INTO public.user_roles VALUES('${staff}','moderator');
      CREATE FUNCTION public.test_audit_denial() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'Synthetic audit failure'; END$$;
      CREATE TRIGGER test_audit_denial BEFORE INSERT ON public.admin_audit_log FOR EACH ROW EXECUTE FUNCTION public.test_audit_denial();`);
    await as(staff, { fresh: true });
    await expect(db.exec(`SELECT public.admin_claim_approve('${claim}',NULL,false)`)).rejects.toThrow("Synthetic audit failure");
    await as(null);
    expect(await one(`SELECT owner_id FROM public.businesses WHERE id='${biz}'`)).toEqual({ owner_id: null });
    expect(await count("SELECT count(*) FROM public.user_roles WHERE role='business_owner'")).toBe(0);
    expect(await count("SELECT count(*) FROM public.business_ownership_events")).toBe(0);
    expect(await count(`SELECT count(*) FROM public.business_claims WHERE status IN ('approved','rejected')`)).toBe(0);
    expect(await count("SELECT count(*) FROM public.account_step_up_approvals_v1 WHERE action='admin_claim_approve' AND consumed_at IS NULL AND expires_at>now()")).toBe(1);
  });
  it("a second approval for a competing claim on the same business is denied after the first wins", async () => {
    await as(staff, { fresh: true });
    await approve("admin_claim_approve", target);
    await approve("admin_claim_approve", { _claim_id: rivalClaim, _notes: null, _allow_transfer: false });
    await db.exec(`SELECT public.admin_claim_approve('${claim}',NULL,false)`);
    await expect(db.exec(`SELECT public.admin_claim_approve('${rivalClaim}',NULL,false)`)).rejects.toThrow(/no longer open/);
    await as(null);
    expect(await count("SELECT count(*) FROM public.user_roles WHERE role='business_owner'")).toBe(1);
  });
  it("standalone, forged-scope and non-owner role writes deny", async () => {
    await as(staff, { fresh: true });
    await expect(db.exec(`INSERT INTO public.user_roles VALUES('${claimant}','business_owner')`)).rejects.toMatchObject({ code: "42501" });
    await expect(db.exec(`INSERT INTO public.user_roles VALUES('${staff}','admin')`)).rejects.toMatchObject({ code: "42501" });
    await expect(db.exec(`DELETE FROM public.user_roles WHERE user_id='${staff}'`)).rejects.toMatchObject({ code: "42501" });
    await approve("admin_claim_approve", target);
    await db.exec(`BEGIN; SELECT public.account_security_consume_v1('admin_claim_approve','${JSON.stringify(target)}'::jsonb);`);
    await db.exec(`INSERT INTO public.account_claim_role_scope_v1 VALUES('${staff}','${sidA}',txid_current(),'admin_claim_approve','${biz}','${claim}','${claimant}')`);
    await expect(db.exec(`INSERT INTO public.user_roles VALUES('${claimant}','business_owner')`)).rejects.toMatchObject({ code: "42501" });
    await db.exec("ROLLBACK");
  });
});

describe("ownership transfer native role contract (synthetic assurance)", () => {
  it("senior transfer grants only the exact new owner and records attribution", async () => {
    await as(null); await db.exec(`INSERT INTO public.user_roles VALUES('${staff}','admin'),('${priorOwner}','business_owner')`);
    await as(staff, { fresh: true });
    await approve("admin_transfer_business_ownership", { _business_id: biz2, _new_owner_id: claimant, _reason: "Synthetic verified transfer", _claim_id: claim2 });
    await db.exec(`SELECT public.admin_transfer_business_ownership('${biz2}','${claimant}','Synthetic verified transfer','${claim2}')`);
    await as(null);
    expect(await one(`SELECT owner_id FROM public.businesses WHERE id='${biz2}'`)).toEqual({ owner_id: claimant });
    expect((await db.query("SELECT user_id::text FROM public.user_roles WHERE role='business_owner' ORDER BY 1")).rows).toEqual([{ user_id: claimant }, { user_id: priorOwner }]);
    expect(await one("SELECT previous_owner_id::text p, new_owner_id::text n, actor_id::text a FROM public.business_ownership_events")).toEqual({ p: priorOwner, n: claimant, a: staff });
    expect(await one(`SELECT current_setting('app.bypass_business_guard') b`)).toEqual({ b: "prior-b" });
  });
  it("mismatched claim/new owner and moderator-only authority deny with no effects", async () => {
    await as(null); await db.exec(`INSERT INTO public.user_roles VALUES('${staff}','admin')`);
    await as(staff, { fresh: true });
    await approve("admin_transfer_business_ownership", { _business_id: biz2, _new_owner_id: rival, _reason: "Synthetic mismatch", _claim_id: claim2 });
    await expect(db.exec(`SELECT public.admin_transfer_business_ownership('${biz2}','${rival}','Synthetic mismatch','${claim2}')`)).rejects.toMatchObject({ code: "42501" });
    await approve("admin_transfer_business_ownership", { _business_id: biz2, _new_owner_id: claimant, _reason: "Synthetic other", _claim_id: null });
    await expect(db.exec(`SELECT public.admin_transfer_business_ownership('${biz2}','${rival}','Synthetic other',NULL)`)).rejects.toMatchObject({ code: "42501" });
    await as(null); await db.exec(`DELETE FROM public.user_roles WHERE role='admin'`);
    await as(staff, { fresh: true });
    await approve("admin_transfer_business_ownership", { _business_id: biz2, _new_owner_id: claimant, _reason: "Synthetic moderator", _claim_id: null });
    await expect(db.exec(`SELECT public.admin_transfer_business_ownership('${biz2}','${claimant}','Synthetic moderator',NULL)`)).rejects.toThrow(/not authorized/);
    await as(null);
    expect(await one(`SELECT owner_id FROM public.businesses WHERE id='${biz2}'`)).toEqual({ owner_id: priorOwner });
    expect(await count("SELECT count(*) FROM public.user_roles WHERE role='business_owner'")).toBe(0);
  });
});

describe("events batch partial import (explicit user decision, synthetic assurance)", () => {
  const rows = [
    { title: "Synthetic A", starts_at: "2027-01-01T18:00:00Z", organizer_name: "Synthetic Org A" },
    { title: "", starts_at: "2027-01-02T18:00:00Z", organizer_name: "Orphan Org" },
    { title: "Audit fail", starts_at: "2027-01-03T18:00:00Z", organizer_name: "Audit Org" },
    { title: "Synthetic C", starts_at: "2027-01-04T18:00:00Z" },
  ];
  const target = { _rows: rows, _source: "csv" };
  it("imports valid rows independently; failed rows leave no event/organizer/audit and get minimal results", async () => {
    await as(null); await db.exec(`CREATE FUNCTION public.test_audit_denial() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN IF NEW.diff->>'title'='Audit fail' THEN RAISE EXCEPTION 'Synthetic audit failure'; END IF; RETURN NEW; END$$;
      CREATE TRIGGER test_audit_denial BEFORE INSERT ON public.admin_audit_log FOR EACH ROW EXECUTE FUNCTION public.test_audit_denial();`);
    await as(staff, { fresh: true });
    await approve("admin_events_import_stage", target);
    const r = await one<{ r: { created: number; skipped: number; results: Array<Record<string, unknown>> } }>(`SELECT public.admin_events_import_stage('${JSON.stringify(rows)}'::jsonb,'csv') r`);
    expect(r?.r.created).toBe(2); expect(r?.r.skipped).toBe(2);
    expect(r?.r.results.map(x => [x.index, x.ok])).toEqual([[0, true], [1, false], [2, false], [3, true]]);
    expect(JSON.stringify(r?.r.results)).not.toMatch(/Synthetic audit failure|Title is required/);
    await as(null);
    expect((await db.query("SELECT title, source::text, status::text FROM public.events ORDER BY title")).rows).toEqual([{ title: "Synthetic A", source: "approved_import", status: "draft" }, { title: "Synthetic C", source: "approved_import", status: "draft" }]);
    expect((await db.query("SELECT name FROM public.event_organizers")).rows).toEqual([{ name: "Synthetic Org A" }]);
    expect(await count("SELECT count(*) FROM public.admin_audit_log WHERE action='events.staff_created'")).toBe(2);
    expect(await count("SELECT count(*) FROM public.event_imports WHERE imported_count=2 AND status='completed'")).toBe(1);
    expect(await count("SELECT count(*) FROM public.account_event_import_scope_v1")).toBe(0);
    expect(await one(`SELECT current_setting('app.events_workflow') e`)).toEqual({ e: "prior-e" });
  });
  it("whole-batch replay, modified batch, standalone child and forged row scope deny", async () => {
    await as(staff, { fresh: true });
    await approve("admin_events_import_stage", target);
    await db.exec(`SELECT public.admin_events_import_stage('${JSON.stringify(rows)}'::jsonb,'csv')`);
    await expect(db.exec(`SELECT public.admin_events_import_stage('${JSON.stringify(rows)}'::jsonb,'csv')`)).rejects.toMatchObject({ code: "42501" });
    await approve("admin_events_import_stage", target);
    await expect(db.exec(`SELECT public.admin_events_import_stage('${JSON.stringify([...rows, { title: "Extra", starts_at: "2027-02-01T00:00:00Z" }])}'::jsonb,'csv')`)).rejects.toMatchObject({ code: "42501" });
    const payload = JSON.stringify({ ...rows[0], source: "approved_import" });
    await expect(db.exec(`SELECT public.account_events_import_row_v1('${payload}'::jsonb)`)).rejects.toMatchObject({ code: "42501" });
    await db.exec(`BEGIN; SELECT public.account_security_consume_v1('admin_events_import_stage','${JSON.stringify(target)}'::jsonb);
      INSERT INTO public.account_event_import_scope_v1 SELECT id,'${staff}','${sidA}',txid_current(),0,'${payload}'::jsonb FROM public.account_step_up_approvals_v1 WHERE consumed_transaction=txid_current();`);
    await expect(db.exec(`SELECT public.account_events_import_row_v1('${payload}'::jsonb)`)).rejects.toMatchObject({ code: "42501" });
    await db.exec("ROLLBACK");
    await as(null);
    expect(await count("SELECT count(*) FROM public.event_imports")).toBe(1);
  });
  it("an unrecognised import source rejects the whole batch and keeps the approval unconsumed", async () => {
    await as(staff, { fresh: true });
    await approve("admin_events_import_stage", { _rows: rows, _source: "manual" });
    await expect(db.exec(`SELECT public.admin_events_import_stage('${JSON.stringify(rows)}'::jsonb,'manual')`)).rejects.toMatchObject({ code: "22023" });
    await as(null);
    expect(await count("SELECT count(*) FROM public.events")).toBe(0);
    expect(await count("SELECT count(*) FROM public.account_step_up_approvals_v1 WHERE consumed_at IS NULL")).toBe(1);
  });
  it("native staff removal after approval rolls back the whole batch", async () => {
    await as(staff, { fresh: true });
    await approve("admin_events_import_stage", target);
    await as(null); await db.exec(`DELETE FROM public.user_roles; INSERT INTO public.user_roles VALUES('${staff}','sales_admin')`);
    await as(staff, { fresh: true });
    await expect(db.exec(`SELECT public.admin_events_import_stage('${JSON.stringify(rows)}'::jsonb,'csv')`)).rejects.toMatchObject({ code: "42501" });
    await as(null);
    expect(await count("SELECT count(*) FROM public.events")).toBe(0);
    expect(await count("SELECT count(*) FROM public.event_imports")).toBe(0);
  });
});

describe("native renewal owner/staff parity (synthetic assurance only for staff path)", () => {
  it("a staff member renews their own listing and job at low assurance with exact fields and restored context", async () => {
    await as(staff, { fresh: false });
    const m = await one<{ r: { ok: boolean } }>(`SELECT public.marketplace_renew_listing('${listing}') r`);
    expect(m?.r.ok).toBe(true);
    await db.exec(`SELECT public.jobs_renew('${job}',NULL)`);
    await as(null);
    expect(await one(`SELECT status::text s, renewal_count c, expired_at e FROM public.classifieds_listings WHERE id='${listing}'`)).toEqual({ s: "active", c: 3, e: null });
    expect(await one(`SELECT status s, renew_count c FROM public.jobs WHERE id='${job}'`)).toEqual({ s: "approved", c: 2 });
    expect(await count("SELECT count(*) FROM public.admin_audit_log WHERE action='marketplace_renew'")).toBe(1);
    expect(await count("SELECT count(*) FROM public.job_moderation_logs WHERE action='renew'")).toBe(1);
    expect(await one(`SELECT current_setting('app.bypass_marketplace_guard') m, current_setting('app.jobs_privileged') j`)).toEqual({ m: "prior-m", j: "prior-j" });
  });
  it("foreign renewal needs exact fresh approval once; direct protected edits and removed ownership deny", async () => {
    await as(staff, { fresh: false });
    await expect(db.exec(`SELECT public.marketplace_renew_listing('${foreignListing}')`)).rejects.toMatchObject({ code: "42501" });
    await expect(db.exec(`SELECT public.jobs_renew('${foreignJob}',NULL)`)).rejects.toMatchObject({ code: "42501" });
    await as(staff, { fresh: true });
    await approve("marketplace_renew_listing", { _listing_id: foreignListing });
    await db.exec(`SELECT public.marketplace_renew_listing('${foreignListing}')`);
    await expect(db.exec(`SELECT public.marketplace_renew_listing('${foreignListing}')`)).rejects.toMatchObject({ code: "42501" });
    await approve("jobs_renew", { _job_id: foreignJob, _days: null });
    await db.exec(`SELECT public.jobs_renew('${foreignJob}',NULL)`);
    await as(staff, { fresh: false });
    await expect(db.exec(`UPDATE public.classifieds_listings SET expires_at=now()+interval '1 year' WHERE id='${listing}'`)).rejects.toMatchObject({ code: "42501" });
    await expect(db.exec(`UPDATE public.jobs SET status='approved', expires_at=now()+interval '1 year' WHERE id='${job}'`)).rejects.toMatchObject({ code: "42501" });
    await as(null); await db.exec(`UPDATE public.employers SET owner_id='${rival}' WHERE id='${employer}'`);
    await as(staff, { fresh: false });
    await expect(db.exec(`SELECT public.jobs_renew('${job}',NULL)`)).rejects.toMatchObject({ code: "42501" });
    await as(null); await db.exec("DELETE FROM public.user_roles");
    await as(staff, { fresh: false });
    await expect(db.exec(`SELECT public.jobs_renew('${job}',NULL)`)).rejects.toThrow(/Not authorized/);
    await expect(db.exec(`SELECT public.marketplace_renew_listing('${foreignListing}')`)).rejects.toThrow(/Not authorized/);
  });
});
