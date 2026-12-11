-- Prompt 6 staging-only candidate. Apply on a verified isolated database.
BEGIN;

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

COMMIT;
