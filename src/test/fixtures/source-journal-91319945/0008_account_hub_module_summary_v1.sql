CREATE INDEX IF NOT EXISTS idx_news_submitted_by ON public.news_articles(submitted_by);
CREATE OR REPLACE FUNCTION public.account_hub_module_summary_v1(_module text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _counts jsonb;
  _capabilities jsonb := '{}'::jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501'; END IF;
  CASE _module
    WHEN 'directory' THEN
      SELECT COALESCE(jsonb_object_agg(s,n),'{}'::jsonb) INTO _counts FROM (SELECT status::text s,count(*) n FROM public.businesses WHERE owner_id=_uid GROUP BY 1) x;
    WHEN 'marketplace' THEN
      SELECT COALESCE(jsonb_object_agg(s,n),'{}'::jsonb) INTO _counts FROM (SELECT status::text s,count(*) n FROM public.classifieds_listings WHERE seller_id=_uid GROUP BY 1) x;
      SELECT jsonb_build_object('unreadInquiries',count(*)) INTO _capabilities FROM public.marketplace_inquiries WHERE seller_user_id=_uid AND seller_read_at IS NULL;
    WHEN 'news' THEN
      SELECT COALESCE(jsonb_object_agg(s,n),'{}'::jsonb) INTO _counts FROM (SELECT status::text s,count(*) n FROM public.news_articles WHERE created_by=_uid OR submitted_by=_uid GROUP BY 1) x;
    WHEN 'news_submissions' THEN
      SELECT COALESCE(jsonb_object_agg(s,n),'{}'::jsonb) INTO _counts FROM (SELECT status::text s,count(*) n FROM public.news_story_submissions WHERE submitter_id=_uid GROUP BY 1) x;
    WHEN 'reels' THEN
      SELECT COALESCE(jsonb_object_agg(s,n),'{}'::jsonb) INTO _counts FROM (SELECT status::text s,count(*) n FROM public.reels WHERE user_id=_uid GROUP BY 1) x;
    WHEN 'tv' THEN
      SELECT COALESCE(jsonb_object_agg(s,n),'{}'::jsonb) INTO _counts FROM (SELECT status::text s,count(*) n FROM public.videos WHERE submitter_id=_uid GROUP BY 1) x;
    WHEN 'events' THEN
      SELECT COALESCE(jsonb_object_agg(s,n),'{}'::jsonb) INTO _counts FROM (SELECT e.status::text s,count(*) n FROM public.events e JOIN public.event_organizers o ON o.id=e.organizer_id WHERE o.user_id=_uid GROUP BY 1) x;
      _capabilities := jsonb_build_object('isOrganizer',EXISTS(SELECT 1 FROM public.event_organizers WHERE user_id=_uid));
    WHEN 'jobs' THEN
      SELECT COALESCE(jsonb_object_agg(s,n),'{}'::jsonb) INTO _counts FROM (SELECT j.status::text s,count(*) n FROM public.jobs j JOIN public.employers em ON em.id=j.employer_id WHERE em.owner_id=_uid GROUP BY 1) x;
      _capabilities := jsonb_build_object('isEmployer',EXISTS(SELECT 1 FROM public.employers WHERE owner_id=_uid),'jobApplications',(SELECT count(*) FROM public.job_applications WHERE candidate_user_id=_uid));
    WHEN 'deals' THEN
      SELECT COALESCE(jsonb_object_agg(s,n),'{}'::jsonb) INTO _counts FROM (SELECT d.status::text s,count(*) n FROM public.deals d JOIN public.businesses b ON b.id=d.business_id WHERE b.owner_id=_uid GROUP BY 1) x;
    ELSE RAISE EXCEPTION 'invalid account module' USING ERRCODE = '22023';
  END CASE;
  RETURN jsonb_build_object('version','account-hub-module-v1','module',_module,'counts',_counts,'capabilities',_capabilities);
END;
$$;
REVOKE ALL ON FUNCTION public.account_hub_module_summary_v1(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.account_hub_module_summary_v1(text) TO authenticated;
REVOKE ALL ON FUNCTION public.account_hub_summary_v1() FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.account_hub_summary_v1() IS 'DEPRECATED: member clients use independent account_hub_module_summary_v1 reads.';