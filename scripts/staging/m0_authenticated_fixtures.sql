-- STAGING ONLY: operator supplies the verified current actor as :actor.
-- Apply through the staging data tool only after exact-origin preflight.
-- Never run against source. Does not create/alter Auth users or sessions.
-- Record baseline counts/roles first; schema 0000–0003 must already be applied.
INSERT INTO public.event_organizers(id,slug,name,email,phone,is_active,verification_note) VALUES
('b1000000-0000-4000-8000-000000000001','m0-session-owner','M0 Session Owner','owner@example.invalid','+10000000000',true,'M0-SESSION-PRIVATE-SENTINEL'),
('b1000000-0000-4000-8000-000000000002','m0-session-inactive','M0 Session Inactive','inactive@example.invalid',null,false,'M0-SESSION-INACTIVE-SENTINEL');
INSERT INTO public.events(id,title,slug,starts_at,status,moderation_status,is_test,organizer_id,external_url) VALUES
('c1000000-0000-4000-8000-000000000001','M0 Session Published','m0-session-published',now()+interval '7 days','published','approved',false,'b1000000-0000-4000-8000-000000000001','https://example.invalid/register'),
('c1000000-0000-4000-8000-000000000002','M0 Session Draft','m0-session-draft',now()+interval '7 days','draft','pending',false,'b1000000-0000-4000-8000-000000000001',null);
INSERT INTO public.event_ticket_tiers(id,event_id,name,is_active) VALUES ('d1000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','M0 Session GA',true);
INSERT INTO public.event_orders(id,event_id,buyer_name,buyer_email,buyer_user_id) VALUES ('e1000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','M0 Session Buyer','buyer@example.invalid',:actor);
INSERT INTO public.event_tickets(id,order_id,event_id,tier_id,ticket_code) VALUES ('f1000000-0000-4000-8000-000000000001','e1000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001','M0SESSION');
INSERT INTO public.event_series(id,organizer_id,name) VALUES
('a1000000-0000-4000-8000-000000000011','b1000000-0000-4000-8000-000000000001','M0 Session Active Series'),
('a1000000-0000-4000-8000-000000000012','b1000000-0000-4000-8000-000000000002','M0 Session Inactive Series');
INSERT INTO public.businesses(id,name,slug,category,status) VALUES ('a1000000-0000-4000-8000-000000000001','M0 Session Unowned Business','m0-session-unowned-business','Other','pending');
-- Run member API and UI. Record/remove only the UI-created organizer fixture
-- before assigning the populated personal organizer (canonical uniqueness).
-- Owner phase:
-- UPDATE public.event_organizers SET user_id=:actor WHERE id='b1000000-0000-4000-8000-000000000001';
-- Admin phase (only if original actor roles were empty):
-- INSERT INTO public.user_roles(id,user_id,role) VALUES ('a1000000-0000-4000-8000-000000000021',:actor,'admin');
-- Remove role BEFORE removed-phase probes; cleanup uses companion SQL.