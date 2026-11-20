DROP POLICY IF EXISTS "Public can view media" ON public.media_assets;

DROP POLICY IF EXISTS "venues authenticated create" ON public.event_venues;
CREATE POLICY "venues authenticated create" ON public.event_venues FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "organizers public read" ON public.event_organizers;
CREATE POLICY "organizers public read" ON public.event_organizers FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "tiers public read" ON public.event_ticket_tiers;
CREATE POLICY "tiers public read" ON public.event_ticket_tiers FOR SELECT USING (
  is_active = true AND EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_ticket_tiers.event_id AND e.status::text IN ('published','featured','sponsored')));

DROP POLICY IF EXISTS "sections public read" ON public.venue_sections;
CREATE POLICY "sections public read" ON public.venue_sections FOR SELECT USING (EXISTS (SELECT 1 FROM public.event_venues v WHERE v.id = venue_sections.venue_id));
DROP POLICY IF EXISTS "rows public read" ON public.venue_rows;
CREATE POLICY "rows public read" ON public.venue_rows FOR SELECT USING (EXISTS (SELECT 1 FROM public.venue_sections s WHERE s.id = venue_rows.section_id));
DROP POLICY IF EXISTS "seats public read" ON public.venue_seats;
CREATE POLICY "seats public read" ON public.venue_seats FOR SELECT USING (EXISTS (SELECT 1 FROM public.venue_rows r WHERE r.id = venue_seats.row_id));

DROP POLICY IF EXISTS "screener public read" ON public.screener_questions;
CREATE POLICY "screener public read" ON public.screener_questions FOR SELECT USING (EXISTS (SELECT 1 FROM public.jobs j WHERE j.id = screener_questions.job_id AND j.status::text = 'approved'));

DROP POLICY IF EXISTS "search public read" ON public.search_index;
DROP POLICY IF EXISTS "news redirects are public" ON public.news_url_redirects;

DROP POLICY IF EXISTS "Featured campaigns readable" ON public.featured_campaigns;
CREATE POLICY "Featured campaigns owner or admin read" ON public.featured_campaigns FOR SELECT TO authenticated USING (
  public.has_role(auth.uid(), 'admin') OR EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = featured_campaigns.business_id AND b.owner_id = auth.uid()));

DROP POLICY IF EXISTS "Founding programme is public" ON public.founding_program;
CREATE POLICY "Founding programme admin read" ON public.founding_program FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Launch settings readable" ON public.marketplace_launch_settings;
CREATE POLICY "Launch settings admin read" ON public.marketplace_launch_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Placement inventory readable" ON public.marketplace_placement_inventory;
CREATE POLICY "Placement inventory admin read" ON public.marketplace_placement_inventory FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));