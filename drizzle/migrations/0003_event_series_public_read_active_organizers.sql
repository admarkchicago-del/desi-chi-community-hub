DROP POLICY IF EXISTS "series public read" ON public.event_series;
CREATE POLICY "series public read active organizers" ON public.event_series
FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM public.event_organizers o WHERE o.id = event_series.organizer_id AND o.is_active = true));