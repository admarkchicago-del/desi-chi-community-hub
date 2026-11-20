CREATE OR REPLACE FUNCTION public.account_hub_summary_v1()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'version', 'account-hub-v1',
    'directory', (SELECT COALESCE(jsonb_object_agg(s, n), '{}'::jsonb) FROM (SELECT status::text s, count(*) n FROM businesses WHERE owner_id = _uid GROUP BY 1) x),
    'marketplace', (SELECT COALESCE(jsonb_object_agg(s, n), '{}'::jsonb) FROM (SELECT status::text s, count(*) n FROM classifieds_listings WHERE seller_id = _uid GROUP BY 1) x),
    'news', (SELECT COALESCE(jsonb_object_agg(s, n), '{}'::jsonb) FROM (SELECT status::text s, count(*) n FROM news_articles WHERE created_by = _uid OR submitted_by = _uid GROUP BY 1) x),
    'news_submissions', (SELECT COALESCE(jsonb_object_agg(s, n), '{}'::jsonb) FROM (SELECT status::text s, count(*) n FROM news_story_submissions WHERE submitter_id = _uid GROUP BY 1) x),
    'reels', (SELECT COALESCE(jsonb_object_agg(s, n), '{}'::jsonb) FROM (SELECT status::text s, count(*) n FROM reels WHERE user_id = _uid GROUP BY 1) x),
    'tv', (SELECT COALESCE(jsonb_object_agg(s, n), '{}'::jsonb) FROM (SELECT status::text s, count(*) n FROM videos WHERE submitter_id = _uid GROUP BY 1) x),
    'events', (SELECT COALESCE(jsonb_object_agg(s, n), '{}'::jsonb) FROM (SELECT e.status::text s, count(*) n FROM events e JOIN event_organizers o ON o.id = e.organizer_id WHERE o.user_id = _uid GROUP BY 1) x),
    'jobs', (SELECT COALESCE(jsonb_object_agg(s, n), '{}'::jsonb) FROM (SELECT j.status::text s, count(*) n FROM jobs j JOIN employers em ON em.id = j.employer_id WHERE em.owner_id = _uid GROUP BY 1) x),
    'deals', (SELECT COALESCE(jsonb_object_agg(s, n), '{}'::jsonb) FROM (SELECT d.status::text s, count(*) n FROM deals d JOIN businesses b ON b.id = d.business_id WHERE b.owner_id = _uid GROUP BY 1) x),
    'is_organizer', EXISTS (SELECT 1 FROM event_organizers WHERE user_id = _uid),
    'is_employer', EXISTS (SELECT 1 FROM employers WHERE owner_id = _uid),
    'job_applications', (SELECT count(*) FROM job_applications WHERE candidate_user_id = _uid),
    'unread_inquiries', (SELECT count(*) FROM marketplace_inquiries WHERE seller_user_id = _uid AND seller_read_at IS NULL)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.account_hub_summary_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.account_hub_summary_v1() TO authenticated;