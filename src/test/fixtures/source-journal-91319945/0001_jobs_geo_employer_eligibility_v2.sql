CREATE OR REPLACE FUNCTION public.jobs_search_geo(_q text DEFAULT NULL, _location text DEFAULT NULL, _category text DEFAULT NULL, _type text DEFAULT NULL, _work_mode text DEFAULT NULL, _experience text DEFAULT NULL, _urgent boolean DEFAULT NULL, _visa boolean DEFAULT NULL, _halal boolean DEFAULT NULL, _min_salary_cents integer DEFAULT NULL, _language text DEFAULT NULL, _limit integer DEFAULT 24, _offset integer DEFAULT 0, _city text DEFAULT NULL, _state text DEFAULT NULL)
RETURNS TABLE(id uuid, slug text, title text, employer_id uuid, employer_name text, employer_logo text, category_slug text, type public.job_type, work_mode public.job_work_mode, experience_level public.job_experience, salary_min_cents integer, salary_max_cents integer, salary_period text, currency text, location text, city text, state text, languages text[], visa_friendly boolean, halal_employer boolean, urgent boolean, is_featured boolean, is_sponsored boolean, description text, posted_at timestamptz, expires_at timestamptz, total_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
WITH base AS (
 SELECT j.*, e.name AS e_name, e.logo AS e_logo, public.jobs_featured_active(j.is_featured,j.featured_start_at,j.featured_end_at) AS feat_active
 FROM public.jobs j INNER JOIN public.employers e ON e.id=j.employer_id
 WHERE j.status='approved' AND (j.expires_at IS NULL OR j.expires_at>now())
 AND j.is_test=false AND e.is_test=false
 AND (nullif(btrim(_city),'') IS NULL OR lower(btrim(j.city))=lower(btrim(_city)))
 AND (nullif(btrim(_state),'') IS NULL OR upper(btrim(j.state))=upper(btrim(_state)))
 AND (_q IS NULL OR _q='' OR (j.title || ' ' || coalesce(e.name,'') || ' ' || coalesce(j.description,'')) ILIKE '%' || _q || '%')
 AND (_location IS NULL OR _location='' OR (coalesce(j.location,'') || ' ' || coalesce(j.city,'') || ' ' || coalesce(j.state,'') || ' ' || coalesce(j.zip,'')) ILIKE '%' || _location || '%')
 AND (_category IS NULL OR _category='' OR j.category_slug=_category)
 AND (_type IS NULL OR _type='' OR j.type=_type::public.job_type)
 AND (_work_mode IS NULL OR _work_mode='' OR j.work_mode=_work_mode::public.job_work_mode)
 AND (_experience IS NULL OR _experience='' OR j.experience_level=_experience::public.job_experience)
 AND (_urgent IS NOT TRUE OR j.urgent) AND (_visa IS NOT TRUE OR j.visa_friendly) AND (_halal IS NOT TRUE OR j.halal_employer)
 AND (_min_salary_cents IS NULL OR coalesce(j.salary_max_cents,j.salary_min_cents,0)>=_min_salary_cents)
 AND (_language IS NULL OR _language='' OR EXISTS (SELECT 1 FROM unnest(coalesce(j.languages,'{}')) l WHERE l ILIKE '%' || _language || '%'))
)
SELECT b.id,b.slug,b.title,b.employer_id,b.e_name,b.e_logo,b.category_slug,b.type,b.work_mode,b.experience_level,b.salary_min_cents,b.salary_max_cents,b.salary_period,b.currency,b.location,b.city,b.state,b.languages,b.visa_friendly,b.halal_employer,b.urgent,b.feat_active,b.is_sponsored,b.description,b.posted_at,b.expires_at,(SELECT count(*) FROM base)
FROM base b ORDER BY b.feat_active::int DESC,b.is_sponsored::int DESC,b.urgent::int DESC,coalesce(b.posted_at,b.created_at) DESC,b.id ASC
LIMIT greatest(1,least(coalesce(_limit,24),100)) OFFSET greatest(0,coalesce(_offset,0));
$$;
REVOKE ALL ON FUNCTION public.jobs_search_geo(text,text,text,text,text,text,boolean,boolean,boolean,integer,text,integer,integer,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.jobs_search_geo(text,text,text,text,text,text,boolean,boolean,boolean,integer,text,integer,integer,text,text) TO anon,authenticated,service_role;
COMMENT ON FUNCTION public.jobs_search_geo(text,text,text,text,text,text,boolean,boolean,boolean,integer,text,integer,integer,text,text) IS 'v2: canonical approved/unexpired non-test jobs AND existing non-test employers; exact geography before count/pagination; stable id tie-breaker. Legacy jobs_search unchanged.';