-- STAGING-ONLY M0 database authorization harness. Run as one statement on the
-- isolated staging backend only. Creates synthetic fixtures, executes probes under
-- real SET LOCAL ROLE anon/authenticated/service_role with request.jwt.claims,
-- isolates each probe in a subtransaction, then RAISEs the report so the whole
-- transaction (fixtures included) rolls back. No email, payments or HTTP.
DO $harness$
DECLARE
  m uuid := 'a0000000-0000-4000-8000-00000000000a'; -- ordinary member
  o uuid := 'a0000000-0000-4000-8000-00000000000b'; -- organizer owner
  a uuid := 'a0000000-0000-4000-8000-00000000000c'; -- platform admin
  org uuid := 'b0000000-0000-4000-8000-000000000001';
  org_off uuid := 'b0000000-0000-4000-8000-000000000002';
  ev uuid := 'c0000000-0000-4000-8000-000000000001';
  ev_draft uuid := 'c0000000-0000-4000-8000-000000000002';
  tier uuid := 'd0000000-0000-4000-8000-000000000001';
  ord uuid := 'e0000000-0000-4000-8000-000000000001';
  tkt uuid := 'f0000000-0000-4000-8000-000000000001';
  t jsonb; got text; n bigint; report text := ''; pass int := 0; fail int := 0; claims text;
  tests jsonb;
BEGIN
  INSERT INTO auth.users (id, email, aud, role, created_at, updated_at)
  VALUES (m,'m0-member@example.invalid','authenticated','authenticated',now(),now()),
         (o,'m0-organizer@example.invalid','authenticated','authenticated',now(),now()),
         (a,'m0-admin@example.invalid','authenticated','authenticated',now(),now());
  INSERT INTO public.user_roles (user_id, role) VALUES (a,'admin');
  INSERT INTO public.event_organizers (id,user_id,slug,name,email,phone,is_active,verification_note,verified_by,invited_by)
  VALUES (org,o,'m0-synthetic-org','M0 Synthetic Org','org@example.invalid','+10000000000',true,'SENTINEL-NOTE-7f3a',a,a),
         (org_off,null,'m0-inactive-org','M0 Inactive Org',null,null,false,'SENTINEL-NOTE-OFF',null,null);
  INSERT INTO public.events (id,title,slug,starts_at,status,moderation_status,is_test,organizer_id,external_url,submitter_id)
  VALUES (ev,'M0 Synthetic Published','m0-synthetic-published',now()+interval '7 days','published','approved',false,org,'https://example.invalid/register',o),
         (ev_draft,'M0 Synthetic Draft','m0-synthetic-draft',now()+interval '7 days','draft','pending',false,org,null,o);
  INSERT INTO public.event_ticket_tiers (id,event_id,name,is_active) VALUES (tier,ev,'GA',true);
  INSERT INTO public.event_orders (id,event_id,buyer_name,buyer_email,buyer_user_id) VALUES (ord,ev,'Buyer','buyer@example.invalid',m);
  INSERT INTO public.event_tickets (id,order_id,event_id,tier_id,ticket_code) VALUES (tkt,ord,ev,tier,'M0CODE');

  tests := jsonb_build_array();
  -- Dormant-table writes for every browser identity, including authenticated with null uid.
  FOR t IN SELECT jsonb_build_object('r',r,'u',u,'lbl',lbl) FROM (VALUES
      ('anon',null,'anon'),('authenticated',null,'auth-null-uid'),('authenticated',m::text,'member'),
      ('authenticated',o::text,'organizer'),('authenticated',a::text,'admin')) v(r,u,lbl) LOOP
    tests := tests || jsonb_build_array(
      t || jsonb_build_object('q',format('INSERT INTO public.event_orders(event_id,buyer_name,buyer_email) VALUES (%L,%L,%L)',ev,'x','x@example.invalid'),'e','deny','k','orders insert'),
      t || jsonb_build_object('q',format('UPDATE public.event_orders SET buyer_name=%L WHERE id=%L','pwn',ord),'e','deny','k','orders update'),
      t || jsonb_build_object('q',format('DELETE FROM public.event_orders WHERE id=%L',ord),'e','deny','k','orders delete'),
      t || jsonb_build_object('q',format('INSERT INTO public.event_orders(id,event_id,buyer_name,buyer_email) VALUES (%L,%L,%L,%L) ON CONFLICT (id) DO UPDATE SET buyer_name=excluded.buyer_name',ord,ev,'x','x@example.invalid'),'e','deny','k','orders upsert'),
      t || jsonb_build_object('q',format('INSERT INTO public.event_tickets(order_id,event_id,tier_id,ticket_code) VALUES (%L,%L,%L,%L)',ord,ev,tier,'FAKE'),'e','deny','k','tickets insert'),
      t || jsonb_build_object('q',format('UPDATE public.event_tickets SET ticket_code=%L WHERE id=%L','PWN',tkt),'e','deny','k','tickets update'),
      t || jsonb_build_object('q',format('DELETE FROM public.event_tickets WHERE id=%L',tkt),'e','deny','k','tickets delete'),
      t || jsonb_build_object('q',format('INSERT INTO public.event_tickets(id,order_id,event_id,tier_id,ticket_code) VALUES (%L,%L,%L,%L,%L) ON CONFLICT (id) DO UPDATE SET ticket_code=excluded.ticket_code',tkt,ord,ev,tier,'PWN'),'e','deny','k','tickets upsert'),
      t || jsonb_build_object('q',format('INSERT INTO public.event_ticket_tiers(event_id,name) VALUES (%L,%L)',ev,'Fake'),'e','deny','k','tiers insert'),
      t || jsonb_build_object('q',format('UPDATE public.event_ticket_tiers SET quantity_sold=999 WHERE id=%L',tier),'e','deny','k','tiers update'),
      t || jsonb_build_object('q',format('DELETE FROM public.event_ticket_tiers WHERE id=%L',tier),'e','deny','k','tiers delete'),
      t || jsonb_build_object('q',format('INSERT INTO public.event_ticket_tiers(id,event_id,name) VALUES (%L,%L,%L) ON CONFLICT (id) DO UPDATE SET name=excluded.name',tier,ev,'Pwn'),'e','deny','k','tiers upsert'),
      t || jsonb_build_object('q',format('SELECT public.increment_tier_sold(%L,5)',tier),'e','deny','k','rpc increment_tier_sold'),
      t || jsonb_build_object('q','SELECT public.lookup_ticket_by_code(''M0CODE'')','e','deny','k','rpc lookup_ticket_by_code'),
      t || jsonb_build_object('q','SELECT verification_note FROM public.event_organizers','e','deny','k','organizer note select'),
      t || jsonb_build_object('q','SELECT * FROM public.event_organizers','e','deny','k','organizer * select'),
      t || jsonb_build_object('q','SELECT email, phone, verified_by, invited_by FROM public.event_organizers','e','deny','k','organizer private cols'),
      t || jsonb_build_object('q',format('UPDATE public.event_organizers SET verified=true, verification_state=%L, verification_note=%L WHERE id=%L','verified','self',org),'e','deny','k','organizer self-verify direct')
    );
  END LOOP;
  tests := tests || jsonb_build_array(
    -- Dormant reads: no data for member/organizer; admin per preserved admin policy; anon denied.
    jsonb_build_object('lbl','anon','r','anon','u',null,'k','orders select','q','SELECT 1 FROM public.event_orders','e','deny'),
    jsonb_build_object('lbl','member','r','authenticated','u',m,'k','orders select (own buyer)','q','SELECT 1 FROM public.event_orders','e','count:0'),
    jsonb_build_object('lbl','member','r','authenticated','u',m,'k','tickets select (own buyer)','q','SELECT 1 FROM public.event_tickets','e','count:0'),
    jsonb_build_object('lbl','organizer','r','authenticated','u',o,'k','orders select','q','SELECT 1 FROM public.event_orders','e','count:0'),
    jsonb_build_object('lbl','organizer','r','authenticated','u',o,'k','tickets select','q','SELECT 1 FROM public.event_tickets','e','count:0'),
    jsonb_build_object('lbl','admin','r','authenticated','u',a,'k','orders select (admin policy)','q','SELECT 1 FROM public.event_orders','e','count:1'),
    jsonb_build_object('lbl','service','r','service_role','u',null,'k','tickets select','q','SELECT 1 FROM public.event_tickets','e','count:1'),
    -- Authorized server workflow.
    jsonb_build_object('lbl','service','r','service_role','u',null,'k','tiers insert','q',format('INSERT INTO public.event_ticket_tiers(event_id,name) VALUES (%L,%L)',ev,'Svc'),'e','ok'),
    jsonb_build_object('lbl','service','r','service_role','u',null,'k','rpc increment_tier_sold','q',format('SELECT public.increment_tier_sold(%L,1)',tier),'e','ok'),
    jsonb_build_object('lbl','service','r','service_role','u',null,'k','rpc lookup_ticket_by_code','q','SELECT 1 FROM public.lookup_ticket_by_code(''M0CODE'')','e','count:1'),
    -- Public discovery.
    jsonb_build_object('lbl','anon','r','anon','u',null,'k','public tier visible','q','SELECT 1 FROM public.event_ticket_tiers','e','count:1'),
    jsonb_build_object('lbl','anon','r','anon','u',null,'k','active organizer safe projection','q',format('SELECT id,name,slug,bio,website,avatar_url,verified FROM public.event_organizers WHERE id=%L',org),'e','count:1'),
    jsonb_build_object('lbl','anon','r','anon','u',null,'k','inactive organizer hidden','q',format('SELECT id FROM public.event_organizers WHERE id=%L',org_off),'e','count:0'),
    jsonb_build_object('lbl','anon','r','anon','u',null,'k','public organizer RPC','q','SELECT 1 FROM public.events_public_organizer(''m0-synthetic-org'')','e','count:1'),
    jsonb_build_object('lbl','anon','r','anon','u',null,'k','published event + external link','q',format('SELECT 1 FROM public.events WHERE id=%L AND external_url=%L',ev,'https://example.invalid/register'),'e','count:1'),
    jsonb_build_object('lbl','anon','r','anon','u',null,'k','draft event hidden','q',format('SELECT 1 FROM public.events WHERE id=%L',ev_draft),'e','count:0'),
    jsonb_build_object('lbl','anon','r','anon','u',null,'k','event join safe organizer cols','q',format('SELECT e.id, o.name, o.slug, o.website, o.avatar_url, o.verified FROM public.events e JOIN public.event_organizers o ON o.id=e.organizer_id WHERE e.id=%L',ev),'e','count:1'),
    -- Owner canonical profile editing; cannot self-verify via RPC.
    jsonb_build_object('lbl','organizer','r','authenticated','u',o,'k','owner RPC profile edit','q',format('SELECT public.events_upsert_organizer(%L,null,%L,%L,null,null,null,null,null)',org,'Renamed Org','new bio'),'e','ok'),
    jsonb_build_object('lbl','organizer','r','authenticated','u',o,'k','owner my_organizers RPC','q','SELECT 1 FROM public.events_my_organizers()','e','count:1'),
    jsonb_build_object('lbl','organizer','r','authenticated','u',o,'k','owner direct profile update (RPC-only)','q',format('UPDATE public.event_organizers SET bio=%L WHERE id=%L','x',org),'e','deny'),
    jsonb_build_object('lbl','organizer','r','authenticated','u',o,'k','owner self-verify RPC','q',format('SELECT public.admin_events_set_organizer_verification(%L,%L,%L)',org,'verified','self'),'e','deny'),
    jsonb_build_object('lbl','member','r','authenticated','u',m,'k','member staff verification RPC','q',format('SELECT public.admin_events_set_organizer_verification(%L,%L,%L)',org,'verified','x'),'e','deny'),
    jsonb_build_object('lbl','anon','r','anon','u',null,'k','anon staff verification RPC','q',format('SELECT public.admin_events_set_organizer_verification(%L,%L,%L)',org,'verified','x'),'e','deny'),
    jsonb_build_object('lbl','admin','r','authenticated','u',a,'k','staff verification RPC','q',format('SELECT public.admin_events_set_organizer_verification(%L,%L,%L)',org,'verified','staff ok'),'e','ok'),
    jsonb_build_object('lbl','admin','r','authenticated','u',a,'k','staff organizer pipeline','q','SELECT 1 FROM public.admin_events_organizer_pipeline()','e','count:2'),
    jsonb_build_object('lbl','member','r','authenticated','u',m,'k','member organizer pipeline','q','SELECT 1 FROM public.admin_events_organizer_pipeline()','e','deny')
  );

  FOR t IN SELECT * FROM jsonb_array_elements(tests) LOOP
    claims := CASE WHEN t->>'u' IS NULL THEN json_build_object('role',t->>'r')::text
                   ELSE json_build_object('sub',t->>'u','role',t->>'r')::text END;
    BEGIN
      PERFORM set_config('request.jwt.claims', claims, true);
      EXECUTE 'SET LOCAL ROLE ' || quote_ident(t->>'r');
      IF (t->>'e') LIKE 'count:%' THEN
        EXECUTE 'SELECT count(*) FROM (' || (t->>'q') || ') s' INTO n; got := 'count:' || n;
      ELSE
        EXECUTE t->>'q'; got := 'ok';
      END IF;
      RAISE EXCEPTION USING ERRCODE = 'XX999', MESSAGE = got;  -- isolate side effects
    EXCEPTION
      WHEN SQLSTATE 'XX999' THEN got := SQLERRM;
      WHEN OTHERS THEN
        -- Only 42501 (ACL/dormant guard) or the staff RPC message 'Not authorized' (P0001) count as denials; syntax, constraint and other errors are recorded as err: and FAIL.
        IF SQLSTATE = '42501' THEN got := 'deny:42501';
        ELSIF SQLSTATE = 'P0001' AND SQLERRM = 'Not authorized' THEN got := 'deny:authz';
        ELSE got := 'err:' || SQLSTATE || ':' || left(SQLERRM, 120); END IF;
    END;
    -- 'deny' accepts only 42501 or the known authorization P0001 messages; 'deny:42501' requires the ACL code.
    IF (t->>'e' = 'deny' AND got IN ('deny:42501','deny:authz')) OR got = t->>'e' THEN pass := pass + 1; report := report || 'PASS ';
    ELSE fail := fail + 1; report := report || 'FAIL '; END IF;
    report := report || (t->>'lbl') || ' | ' || (t->>'k') || ' | expect ' || (t->>'e') || ' got ' || got || E'\n';
  END LOOP;
  RAISE EXCEPTION 'M0_HARNESS pass=% fail=% %', pass, fail, E'\n' || report;
END
$harness$;
