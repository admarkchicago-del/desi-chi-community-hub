import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";

// The base Jobs schema and session identity are synthetic. The permission engine
// and the applicant-access SQL are the same files used by the application.
const db = new PGlite();
const id = (n: number) => `a6000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [candidate, employer, ownerA, ownerB, delegate, editor] = [1, 2, 3, 4, 5, 6].map(id);
const [businessA, businessB] = [11, 12].map(id);
const [personalJob, jobA, jobB, unresolvedJob, unrelatedJob, historicallyLinkedJob] = [31, 32, 33, 34, 35, 36].map(id);
const [personalApplication, applicationA, applicationB, unresolvedApplication, unrelatedApplication, historicalApplication] =
  [41, 42, 43, 44, 45, 46].map(id);

const legacyJobs = `
  CREATE TYPE public.job_application_status AS ENUM ('applied', 'shortlisted');
  CREATE TABLE public.employers (id uuid PRIMARY KEY, owner_id uuid, business_id uuid);
  CREATE TABLE public.jobs (
    id uuid PRIMARY KEY, title text, employer_id uuid, submitter_id uuid, business_id uuid,
    reposted_from uuid REFERENCES public.jobs(id)
  );
  CREATE TABLE public.resumes (id uuid PRIMARY KEY, user_id uuid, file_url text, file_name text);
  CREATE TABLE public.job_applications (
    id uuid PRIMARY KEY, job_id uuid, candidate_user_id uuid, resume_id uuid,
    applicant_name text, applicant_email text, applicant_phone text, cover_letter text,
    status public.job_application_status DEFAULT 'applied', applied_at timestamptz DEFAULT now()
  );
  ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
  GRANT SELECT, UPDATE ON public.job_applications TO authenticated;
  CREATE POLICY "apps candidate read own" ON public.job_applications FOR SELECT TO authenticated
    USING (candidate_user_id = auth.uid());
  CREATE POLICY "apps employer read" ON public.job_applications FOR SELECT TO authenticated USING (false);
  CREATE POLICY "apps employer update" ON public.job_applications FOR UPDATE TO authenticated USING (false);
  CREATE FUNCTION public.jobs_my_applications() RETURNS SETOF uuid
    LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
      SELECT id FROM public.job_applications WHERE candidate_user_id = auth.uid()
    $$;
  CREATE FUNCTION public.jobs_employer_applications(_job_id uuid DEFAULT NULL)
    RETURNS TABLE (
      id uuid, job_id uuid, job_title text, applicant_name text, applicant_email text,
      applicant_phone text, cover_letter text, resume_url text, resume_name text,
      status public.job_application_status, applied_at timestamptz
    )
    LANGUAGE sql AS $$ SELECT NULL::uuid, NULL::uuid, NULL::text, NULL::text, NULL::text, NULL::text,
      NULL::text, NULL::text, NULL::text, NULL::public.job_application_status, NULL::timestamptz WHERE false $$;
`;

async function asUser<T>(user: string, sql: string, params: string[] = [], verified = true) {
  return db.transaction(async (tx) => {
    await tx.query("SELECT set_config('request.jwt.claims', $1, true), set_config('test.session_valid', $2, true)",
      [JSON.stringify({ sub: user }), verified ? "on" : "off"]);
    await tx.exec("SET LOCAL ROLE authenticated");
    return (await tx.query<T>(sql, params)).rows;
  });
}

const list = (user: string, job: string, verified = true) => asUser<{
  id: string; personal_job: boolean; resume_url: string | null;
}>(user, "SELECT id, personal_job, resume_url FROM public.jobs_employer_applications_v2($1)", [job], verified);
const direct = (user: string, job: string) => asUser<{ id: string }>(
  user, "SELECT id FROM public.job_applications WHERE job_id = $1", [job],
);

beforeAll(async () => {
  await db.exec(readFileSync("scripts/staging/m5_local/stub.sql", "utf8"));
  for (const migration of [
    "0027_p4_entity_registry_and_owner_sync.sql",
    "0030_p4_closeout_facet_revocation_and_grant_provenance.sql",
    "0031_p5_governed_entity_transfer.sql",
    "0032_p5_permission_engine_invites_actors_bootstrap.sql",
    "0033_p5_suspended_invites_effective_access.sql",
  ]) await db.exec(readFileSync(`drizzle/migrations/${migration}`, "utf8"));

  await db.exec(legacyJobs);
  await db.exec(`
    INSERT INTO auth.users(id, email, email_confirmed_at)
      SELECT u, u::text || '@example.test', now()
      FROM unnest(ARRAY['${candidate}', '${employer}', '${ownerA}', '${ownerB}', '${delegate}', '${editor}']::uuid[]) u;
    INSERT INTO public.profiles(user_id) SELECT id FROM auth.users;
    INSERT INTO public.businesses(id, name, slug, category, owner_id) VALUES
      ('${businessA}', 'Business A', 'business-a', 'test', '${ownerA}'),
      ('${businessB}', 'Business B', 'business-b', 'test', '${ownerB}');
    INSERT INTO public.employers VALUES ('${id(21)}', '${employer}', NULL);
    INSERT INTO public.jobs (id, title, employer_id, submitter_id, business_id) VALUES
      ('${personalJob}', 'Personal job', '${id(21)}', '${employer}', NULL),
      ('${jobA}', 'Business job A', '${id(21)}', '${delegate}', '${businessA}'),
      ('${jobB}', 'Business job B', '${id(21)}', '${employer}', '${businessB}'),
      ('${unresolvedJob}', 'Unresolved job', '${id(21)}', '${employer}', '${businessA}'),
      ('${unrelatedJob}', 'Another job', '${id(21)}', '${employer}', NULL),
      ('${historicallyLinkedJob}', 'Historical business job', '${id(21)}', '${employer}', '${businessA}');
    UPDATE public.jobs SET business_id = NULL WHERE id = '${historicallyLinkedJob}';
    INSERT INTO public.resumes VALUES ('${id(51)}', '${candidate}', 'resume-owner-only', 'Resume');
    INSERT INTO public.job_applications(id, job_id, candidate_user_id, resume_id) VALUES
      ('${personalApplication}', '${personalJob}', '${candidate}', '${id(51)}'),
      ('${applicationA}', '${jobA}', '${candidate}', '${id(51)}'),
      ('${applicationB}', '${jobB}', '${candidate}', NULL),
      ('${unresolvedApplication}', '${unresolvedJob}', '${candidate}', NULL),
      ('${unrelatedApplication}', '${unrelatedJob}', '${ownerB}', NULL),
      ('${historicalApplication}', '${historicallyLinkedJob}', '${candidate}', '${id(51)}');
    -- Fixture writes run as the disposable database owner only.
    SELECT set_config('app.entity_sync', 'on', true);
    INSERT INTO public.entity_members(entity_id, user_id)
      SELECT entity_id, users.user_id FROM public.businesses
      CROSS JOIN unnest(ARRAY['${delegate}', '${editor}']::uuid[]) users(user_id)
      WHERE id = '${businessA}';
    INSERT INTO public.entity_member_grants(member_id, capability, facet_kind, facet_id, source_kind)
      SELECT id, CASE user_id WHEN '${delegate}' THEN 'jobs.applicants.read' ELSE 'jobs.manage' END,
        'business', '${businessA}', 'exception'
      FROM public.entity_members WHERE user_id IN ('${delegate}', '${editor}');
    SELECT set_config('app.entity_sync', '', true);
  `);
  const rollout = readFileSync("scripts/staging/p6_jobs_applicant_read_scope.sql", "utf8");
  await expect(db.exec(rollout)).rejects.toMatchObject({ code: "42704" });
  await db.exec("ROLLBACK");
  expect((await db.query("SELECT to_regclass('private.job_applicant_business_scopes') AS scopes")).rows)
    .toEqual([{ scopes: null }]);
  await db.query("SELECT set_config('app.p6_historical_job_holds', $1, false)", [
    JSON.stringify([{ job_id: id(999), evidence_ref: "synthetic missing job" }]),
  ]);
  await expect(db.exec(rollout)).rejects.toMatchObject({ code: "23503" });
  await db.exec("ROLLBACK");
  await db.query("SELECT set_config('app.p6_historical_job_holds', $1, false)", [
    JSON.stringify([{ job_id: historicallyLinkedJob, evidence_ref: "synthetic reviewed Jobs activity" }]),
  ]);
  await db.exec(rollout);
  await db.exec(`
    UPDATE private.job_applicant_business_scopes SET business_id = '${businessA}' WHERE job_id = '${jobA}';
    UPDATE private.job_applicant_business_scopes SET business_id = '${businessB}' WHERE job_id = '${jobB}';
    UPDATE private.identity_launch_flags SET enabled = true WHERE flag = 'professional_workspaces';
  `);
}, 30_000);

afterAll(() => db.close());

it("preserves candidate access to their own applications", async () => {
  expect(await asUser<{ id: string }>(candidate, "SELECT jobs_my_applications() AS id ORDER BY id"))
    .toEqual([personalApplication, applicationA, applicationB, unresolvedApplication, historicalApplication].map((id) => ({ id })));
  expect(await direct(candidate, unrelatedJob)).toEqual([]);
});

it("preserves personal employer reads and removes the linked-job fallback", async () => {
  expect(await list(employer, personalJob)).toEqual([
    { id: personalApplication, personal_job: true, resume_url: "resume-owner-only" },
  ]);
  expect(await direct(employer, personalJob)).toEqual([{ id: personalApplication }]);
  expect(await asUser(employer, "SELECT id FROM public.jobs_employer_applications($1)", [personalJob]))
    .toEqual([{ id: personalApplication }]);
  expect(await list(employer, jobA)).toEqual([]);
  expect(await direct(employer, jobA)).toEqual([]);
});

it("returns a bounded projection only for a verified, scoped business caller", async () => {
  expect(await list(delegate, jobA)).toEqual([{ id: applicationA, personal_job: false, resume_url: null }]);
  expect(await list(ownerB, jobB)).toEqual([{ id: applicationB, personal_job: false, resume_url: null }]);
  expect(await list(delegate, jobB)).toEqual([]);
  expect(await list(delegate, jobA, false)).toEqual([]);
  expect(await asUser(editor, "SELECT identity_decision_v1('jobs.manage', 'business', $1)->>'allowed' AS allowed", [businessA]))
    .toEqual([{ allowed: "true" }]);
  expect(await list(editor, jobA)).toEqual([]);
  expect(await direct(delegate, jobA)).toEqual([]);
  expect(await asUser(delegate, "SELECT id FROM public.jobs_employer_applications()")).toEqual([]);
});

it("keeps verified scope and unresolved jobs independent of editable legacy links", async () => {
  await db.exec(`UPDATE public.jobs SET business_id = NULL WHERE id = '${unresolvedJob}';
    UPDATE public.jobs SET business_id = '${businessB}' WHERE id = '${jobA}';`);
  expect(await list(employer, unresolvedJob)).toEqual([]);
  expect(await list(ownerA, unresolvedJob)).toEqual([]);
  expect(await list(ownerB, jobA)).toEqual([]);
  expect(await list(ownerA, jobA)).toEqual([{ id: applicationA, personal_job: false, resume_url: null }]);
  await expect(asUser(editor, "UPDATE private.job_applicant_business_scopes SET business_id = $1 WHERE job_id = $2",
    [businessA, unresolvedJob])).rejects.toMatchObject({ code: "42501" });
});

it("denies business reads with professional access off and after revocation", async () => {
  await db.exec("UPDATE private.identity_launch_flags SET enabled = false WHERE flag = 'professional_workspaces'");
  expect(await list(delegate, jobA)).toEqual([]);
  await db.exec(`UPDATE private.identity_launch_flags SET enabled = true WHERE flag = 'professional_workspaces';
    SELECT set_config('app.entity_sync', 'on', true);
    UPDATE public.entity_members SET state = 'revoked', revoked_at = now()
    WHERE user_id = '${delegate}';
    SELECT set_config('app.entity_sync', '', true);`);
  expect(await list(delegate, jobA)).toEqual([]);
  expect(await direct(delegate, jobA)).toEqual([]);
  expect(await list(ownerA, jobA)).toEqual([{ id: applicationA, personal_job: false, resume_url: null }]);
});

it("holds a reviewed historical link cleared before cutover without losing candidate access", async () => {
  expect(await list(employer, historicallyLinkedJob)).toEqual([]);
  expect(await direct(employer, historicallyLinkedJob)).toEqual([]);
  expect(await list(ownerA, historicallyLinkedJob)).toEqual([]);
  expect(await direct(candidate, historicallyLinkedJob)).toEqual([{ id: historicalApplication }]);
});

it("holds a business repost on insert and keeps it closed after legacy links are cleared", async () => {
  const [repost, historicalRepost, personalRepost] = [61, 62, 63].map(id);
  await db.transaction(async (tx) => {
    await tx.query(`INSERT INTO public.jobs (id, title, employer_id, business_id, reposted_from)
      SELECT $1, 'Reposted job', employer_id, business_id, id FROM public.jobs WHERE id = $2`, [repost, jobA]);
    await tx.query(`INSERT INTO public.jobs (id, title, employer_id, reposted_from) VALUES
      ($1, 'Historical repost', $2, $3), ($4, 'Personal repost', $2, $5)`,
      [historicalRepost, id(21), historicallyLinkedJob, personalRepost, personalJob]);
    const holds = await tx.query("SELECT job_id, business_id FROM private.job_applicant_business_scopes WHERE job_id = ANY($1::uuid[]) ORDER BY job_id",
      [[repost, historicalRepost, personalRepost]]);
    expect(holds.rows).toEqual([{ job_id: repost, business_id: null }, { job_id: historicalRepost, business_id: null }]);
    await tx.query("UPDATE public.jobs SET business_id = NULL WHERE id = $1", [repost]);
    await tx.query(`INSERT INTO public.job_applications (id, job_id, candidate_user_id) VALUES
      ($1, $2, $3), ($4, $5, $3)`, [id(71), repost, candidate, id(72), personalRepost]);
  });
  expect(await list(employer, repost)).toEqual([]);
  expect(await list(ownerA, repost)).toEqual([]);
  expect(await direct(employer, repost)).toEqual([]);
  expect(await direct(candidate, repost)).toEqual([{ id: id(71) }]);
  expect(await list(employer, personalRepost)).toEqual([{ id: id(72), personal_job: true, resume_url: null }]);
  expect(await list(ownerA, jobA)).toEqual([{ id: applicationA, personal_job: false, resume_url: null }]);
});

it("grants employer RPC execution only to signed-in clients", async () => {
  await expect(db.transaction(async (tx) => {
    await tx.exec("SET LOCAL ROLE anon");
    await tx.query("SELECT id FROM public.jobs_employer_applications_v2($1)", [jobA]);
  })).rejects.toMatchObject({ code: "42501" });
});
