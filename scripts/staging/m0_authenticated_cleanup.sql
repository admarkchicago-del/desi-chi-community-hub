-- STAGING ONLY; remove only this run's exact fixture identities.
DELETE FROM public.user_roles WHERE id='a1000000-0000-4000-8000-000000000021' AND role='admin';
DELETE FROM public.event_notifications WHERE organizer_id='b1000000-0000-4000-8000-000000000001';
DELETE FROM public.admin_audit_log WHERE record_id='b1000000-0000-4000-8000-000000000001' AND action='events.organizer_verification';
DELETE FROM public.event_tickets WHERE id='f1000000-0000-4000-8000-000000000001';
DELETE FROM public.event_orders WHERE id='e1000000-0000-4000-8000-000000000001';
DELETE FROM public.event_ticket_tiers WHERE id='d1000000-0000-4000-8000-000000000001';
DELETE FROM public.events WHERE id IN ('c1000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000002');
DELETE FROM public.event_series WHERE id IN ('a1000000-0000-4000-8000-000000000011','a1000000-0000-4000-8000-000000000012');
DELETE FROM public.event_organizers WHERE id IN ('b1000000-0000-4000-8000-000000000001','b1000000-0000-4000-8000-000000000002');
DELETE FROM public.businesses WHERE id='a1000000-0000-4000-8000-000000000001' AND slug='m0-session-unowned-business';
-- UI-created organizer: operator must record its returned id and delete only
-- that id plus slug='m0-session-ui-created'. Never delete Auth rows/sessions.
-- Verify baseline counts, no temporary roles, getUser/current session afterwards.