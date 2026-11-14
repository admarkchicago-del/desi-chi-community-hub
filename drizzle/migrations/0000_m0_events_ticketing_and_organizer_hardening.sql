-- M0 (Prompt 2) portable Events hardening. Dormant native ticketing: no browser writes.
DROP POLICY IF EXISTS "orders insert guest" ON public.event_orders;
DROP POLICY IF EXISTS "orders insert authenticated" ON public.event_orders;
DROP POLICY IF EXISTS "orders organizer update" ON public.event_orders;
DROP POLICY IF EXISTS "orders organizer read" ON public.event_orders;
DROP POLICY IF EXISTS "orders buyer read" ON public.event_orders;
DROP POLICY IF EXISTS "tickets insert guest" ON public.event_tickets;
DROP POLICY IF EXISTS "tickets insert authenticated" ON public.event_tickets;
DROP POLICY IF EXISTS "tickets organizer update" ON public.event_tickets;
DROP POLICY IF EXISTS "tickets organizer read" ON public.event_tickets;
DROP POLICY IF EXISTS "tickets buyer read" ON public.event_tickets;
DROP POLICY IF EXISTS "tiers organizer manage" ON public.event_ticket_tiers;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.event_orders, public.event_tickets, public.event_ticket_tiers FROM PUBLIC, anon, authenticated;
REVOKE SELECT ON public.event_orders, public.event_tickets FROM PUBLIC, anon;
GRANT SELECT ON public.event_orders, public.event_tickets TO authenticated; -- admin-only via remaining policy
GRANT SELECT ON public.event_ticket_tiers TO anon, authenticated;           -- public active tiers only
GRANT ALL ON public.event_orders, public.event_tickets, public.event_ticket_tiers TO service_role;

-- Guard no longer depends on auth.uid() being non-null; only server roles may write.
CREATE OR REPLACE FUNCTION public.events_ticketing_dormant_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user NOT IN ('service_role','postgres','supabase_admin') THEN
    RAISE EXCEPTION 'Ticketing is not available yet on DesiHerald Events' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS event_orders_dormant_trg ON public.event_orders;
DROP TRIGGER IF EXISTS event_tickets_dormant_trg ON public.event_tickets;
DROP TRIGGER IF EXISTS event_ticket_tiers_dormant_trg ON public.event_ticket_tiers;
CREATE TRIGGER event_orders_dormant_trg BEFORE INSERT OR UPDATE OR DELETE ON public.event_orders FOR EACH ROW EXECUTE FUNCTION public.events_ticketing_dormant_guard();
CREATE TRIGGER event_tickets_dormant_trg BEFORE INSERT OR UPDATE OR DELETE ON public.event_tickets FOR EACH ROW EXECUTE FUNCTION public.events_ticketing_dormant_guard();
CREATE TRIGGER event_ticket_tiers_dormant_trg BEFORE INSERT OR UPDATE OR DELETE ON public.event_ticket_tiers FOR EACH ROW EXECUTE FUNCTION public.events_ticketing_dormant_guard();
REVOKE EXECUTE ON FUNCTION public.events_ticketing_dormant_guard() FROM PUBLIC, anon, authenticated;

-- RPC bypasses: service-only.
REVOKE EXECUTE ON FUNCTION public.increment_tier_sold(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.lookup_ticket_by_code(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_tier_sold(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.lookup_ticket_by_code(text) TO service_role;
REVOKE EXECUTE ON FUNCTION public.admin_events_set_organizer_verification(uuid, public.organizer_verification_state, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_events_set_organizer_verification(uuid, public.organizer_verification_state, text) TO authenticated;

-- Organizer private review evidence: column-level projection.
REVOKE SELECT, INSERT, UPDATE ON public.event_organizers FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, user_id, slug, name, bio, website, social_links, avatar_url, verified, created_at, updated_at, business_id, is_active, verification_state, activated_at)
  ON public.event_organizers TO anon, authenticated;
-- Owners may edit profile fields only; verification/activation stay with staff RPCs.
GRANT INSERT (user_id, slug, name, bio, email, phone, website, social_links, avatar_url, business_id)
  ON public.event_organizers TO authenticated;
GRANT UPDATE (slug, name, bio, email, phone, website, social_links, avatar_url, business_id, updated_at)
  ON public.event_organizers TO authenticated;
GRANT ALL ON public.event_organizers TO service_role;