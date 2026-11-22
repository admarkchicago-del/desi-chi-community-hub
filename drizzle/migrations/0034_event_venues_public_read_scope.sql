DROP POLICY IF EXISTS "venues public read" ON public.event_venues;
CREATE POLICY "venues public read" ON public.event_venues
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.venue_id = event_venues.id
      AND e.status = 'published'::content_status
      AND e.moderation_status = 'approved'
      AND COALESCE(e.is_test, false) = false
      AND (e.publish_at IS NULL OR e.publish_at <= now())
  ));