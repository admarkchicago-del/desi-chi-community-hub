SET LOCAL app.p6_historical_job_holds = '[]';
LOCK TABLE public.jobs, public.employers IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE public.businesses, public.job_moderation_logs, public.admin_audit_log, public.business_ownership_events, public.business_claims IN SHARE MODE;
DO $p6pre$
DECLARE t text; n bigint;
BEGIN
  FOREACH t IN ARRAY ARRAY['jobs','employers','businesses','job_moderation_logs','admin_audit_log','business_ownership_events','business_claims'] LOOP
    IF row_security_active(('public.'||t)::regclass) THEN RAISE EXCEPTION 'P6 precondition: row security filters %', t; END IF;
    EXECUTE format('SELECT count(*) FROM public.%I', t) INTO n;
    IF n <> 0 THEN RAISE EXCEPTION 'P6 precondition: % has % rows', t, n; END IF;
  END LOOP;
END
$p6pre$;

-- Keep the association snapshot and repost trigger installation in one cutover window.
LOCK TABLE public.jobs, public.employers IN SHARE ROW EXCLUSIVE MODE;

-- Verified job scopes are server-owned, separate from the editable legacy Jobs links.
-- A NULL business_id keeps a job out of both employer read paths pending reconciliation.
CREATE TABLE private.job_applicant_business_scopes (
  job_id uuid PRIMARY KEY REFERENCES public.jobs(id) ON DELETE CASCADE,
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL
);
REVOKE ALL ON private.job_applicant_business_scopes FROM PUBLIC, anon, authenticated, service_role;

-- Legacy links identify jobs that need review, but cannot confer business access.
-- Reserve those jobs so clearing an editable link cannot restore personal access.
INSERT INTO private.job_applicant_business_scopes (job_id)
SELECT j.id
FROM public.jobs j
LEFT JOIN public.employers e ON e.id = j.employer_id
WHERE j.business_id IS NOT NULL OR e.business_id IS NOT NULL;

-- The cutover operator supplies the independently reviewed history in this session.
-- Require an explicit empty array when review found nothing; a missing manifest aborts.
CREATE TEMP TABLE p6_historical_job_hold_input (
  job_id uuid PRIMARY KEY,
  evidence_ref text NOT NULL CHECK (btrim(evidence_ref) <> '')
) ON COMMIT DROP;

INSERT INTO pg_temp.p6_historical_job_hold_input (job_id, evidence_ref)
SELECT job_id, evidence_ref
FROM pg_catalog.jsonb_to_recordset(
  pg_catalog.current_setting('app.p6_historical_job_holds')::jsonb
) AS reviewed(job_id uuid, evidence_ref text);

INSERT INTO private.job_applicant_business_scopes (job_id)
SELECT job_id FROM pg_temp.p6_historical_job_hold_input
ON CONFLICT (job_id) DO NOTHING;

-- A repost never inherits the source's approval. Persist its hold before the insert commits.
CREATE FUNCTION private.jobs_hold_reposted_applicants_v1()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.business_id IS NOT NULL OR EXISTS (
    SELECT 1 FROM public.employers e
    WHERE e.id = NEW.employer_id AND e.business_id IS NOT NULL
  ) OR EXISTS (
    SELECT 1
    FROM public.jobs source_job
    LEFT JOIN public.employers source_employer ON source_employer.id = source_job.employer_id
    LEFT JOIN private.job_applicant_business_scopes source_scope ON source_scope.job_id = source_job.id
    WHERE source_job.id = NEW.reposted_from
      AND (source_job.business_id IS NOT NULL OR source_employer.business_id IS NOT NULL
        OR source_scope.job_id IS NOT NULL)
  ) THEN
    INSERT INTO private.job_applicant_business_scopes (job_id) VALUES (NEW.id)
    ON CONFLICT (job_id) DO NOTHING;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION private.jobs_hold_reposted_applicants_v1() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER jobs_hold_reposted_applicants_v1
AFTER INSERT ON public.jobs
FOR EACH ROW WHEN (NEW.reposted_from IS NOT NULL)
EXECUTE FUNCTION private.jobs_hold_reposted_applicants_v1();

CREATE FUNCTION public.jobs_can_read_personal_applicants_v1(_job_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.jobs j
    JOIN public.employers e ON e.id = j.employer_id
    WHERE j.id = _job_id
      AND e.owner_id = auth.uid()
      AND j.business_id IS NULL
      AND e.business_id IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM private.job_applicant_business_scopes s WHERE s.job_id = j.id
      )
  );
$$;
REVOKE ALL ON FUNCTION public.jobs_can_read_personal_applicants_v1(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.jobs_can_read_personal_applicants_v1(uuid) TO authenticated;

-- Preserve candidate-own and platform-admin policies. Business team reads
-- go through the bounded RPC projection instead of direct table access.
ALTER POLICY "apps employer read" ON public.job_applications
  USING (public.jobs_can_read_personal_applicants_v1(job_id));
ALTER POLICY "apps employer update" ON public.job_applications
  USING (public.jobs_can_read_personal_applicants_v1(job_id))
  WITH CHECK (public.jobs_can_read_personal_applicants_v1(job_id));

CREATE FUNCTION public.jobs_employer_applications_v2(_job_id uuid)
RETURNS TABLE (
  id uuid, job_id uuid, job_title text, applicant_name text, applicant_email text,
  applicant_phone text, cover_letter text, resume_url text, resume_name text,
  status public.job_application_status, applied_at timestamptz, personal_job boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH caller AS MATERIALIZED (
    SELECT auth.uid() AS uid,
      public.account_security_session_valid_v1() IS TRUE
        AND public.account_security_actor_active_v1() IS TRUE AS verified
  ), scoped_jobs AS MATERIALIZED (
    SELECT j.id, j.title, public.jobs_can_read_personal_applicants_v1(j.id) AS personal_job,
      CASE WHEN s.business_id IS NOT NULL AND c.verified THEN
        private.identity_decide(c.uid, 'jobs.applicants.read', 'business', s.business_id) = 'allow'
      ELSE false END AS business_read
    FROM public.jobs j
    CROSS JOIN caller c
    LEFT JOIN private.job_applicant_business_scopes s ON s.job_id = j.id
    WHERE c.uid IS NOT NULL AND j.id = _job_id
  )
  SELECT a.id, a.job_id, j.title, a.applicant_name, a.applicant_email, a.applicant_phone,
    a.cover_letter, r.file_url, r.file_name, a.status, a.applied_at, j.personal_job
  FROM scoped_jobs j
  JOIN public.job_applications a ON a.job_id = j.id
  LEFT JOIN public.resumes r
    ON j.personal_job AND r.id = a.resume_id AND r.user_id = a.candidate_user_id
  WHERE j.personal_job OR j.business_read
  ORDER BY a.applied_at DESC, a.id DESC;
$$;
REVOKE ALL ON FUNCTION public.jobs_employer_applications_v2(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.jobs_employer_applications_v2(uuid) TO authenticated;

-- Cached clients keep the original result shape and use the same authorization.
CREATE OR REPLACE FUNCTION public.jobs_employer_applications(_job_id uuid DEFAULT NULL)
RETURNS TABLE (
  id uuid, job_id uuid, job_title text, applicant_name text, applicant_email text,
  applicant_phone text, cover_letter text, resume_url text, resume_name text,
  status public.job_application_status, applied_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.id, a.job_id, j.title, a.applicant_name, a.applicant_email, a.applicant_phone,
    a.cover_letter, r.file_url, r.file_name, a.status, a.applied_at
  FROM public.job_applications a
  JOIN public.jobs j ON j.id = a.job_id
  LEFT JOIN public.resumes r ON r.id = a.resume_id AND r.user_id = a.candidate_user_id
  WHERE (_job_id IS NULL OR j.id = _job_id)
    AND public.jobs_can_read_personal_applicants_v1(j.id)
  ORDER BY a.applied_at DESC, a.id DESC;
$$;
REVOKE ALL ON FUNCTION public.jobs_employer_applications(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.jobs_employer_applications(uuid) TO authenticated;

