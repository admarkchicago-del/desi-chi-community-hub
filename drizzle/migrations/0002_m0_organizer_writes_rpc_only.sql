-- M0 correction (portable): organizer writes go only through canonical SECURITY DEFINER RPCs
-- (events_upsert_organizer, events_accept_invitation, admin_events_set_organizer_verification).
-- Direct column grants allowed unchecked business_id self-linking and bypassed slug/ownership logic.
REVOKE INSERT, UPDATE, DELETE ON public.event_organizers FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.events_upsert_organizer(uuid, uuid, text, text, text, text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.events_upsert_organizer(uuid, uuid, text, text, text, text, text, text, jsonb) TO authenticated;