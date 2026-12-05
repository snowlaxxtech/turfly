-- Security audit regression checks for 2026-11-03.
-- Self-contained and transactional. Run with `supabase test db`.
begin;
select plan(18);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users
  (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
   raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-7777-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'audit-owner-a@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-7777-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'audit-owner-b@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-7777-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'audit-suspended@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-7777-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'audit-admin@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-7777-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'audit-customer@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-7777-4000-8000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'audit-staff@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name) values
  ('aaaaaaaa-7777-4000-8000-000000000001', 'Audit Owner A'),
  ('aaaaaaaa-7777-4000-8000-000000000002', 'Audit Owner B'),
  ('aaaaaaaa-7777-4000-8000-000000000003', 'Audit Suspended'),
  ('aaaaaaaa-7777-4000-8000-000000000004', 'Audit Admin'),
  ('aaaaaaaa-7777-4000-8000-000000000005', 'Audit Customer'),
  ('aaaaaaaa-7777-4000-8000-000000000006', 'Audit Staff')
on conflict (id) do nothing;

insert into public.platform_roles (user_id, role)
values ('aaaaaaaa-7777-4000-8000-000000000004', 'platform_admin')
on conflict do nothing;

insert into public.owner_accounts (user_id, business_name, status) values
  ('aaaaaaaa-7777-4000-8000-000000000001', 'Audit Business A', 'active'),
  ('aaaaaaaa-7777-4000-8000-000000000002', 'Audit Business B', 'active'),
  ('aaaaaaaa-7777-4000-8000-000000000003', 'Audit Suspended Business', 'suspended'),
  ('aaaaaaaa-7777-4000-8000-000000000004', 'Audit Admin Business', 'active')
on conflict (user_id) do update set status = excluded.status;

insert into public.venues
  (id, owner_user_id, name, slug, status, locality, city, state, address,
   starting_price_paise, public_phone, cover_image, sports, timezone, created_at)
values
  ('d0000000-7777-4000-8000-000000000001', 'aaaaaaaa-7777-4000-8000-000000000001',
   'Audit Venue A', 'audit-venue-a', 'approved', 'Adyar', 'Chennai', 'TN', '1 Audit Road',
   80000, '+919000077001', 'https://example.com/audit-a.jpg', array['football-5'], 'Asia/Kolkata', now() - interval '10 days'),
  ('d0000000-7777-4000-8000-000000000002', 'aaaaaaaa-7777-4000-8000-000000000002',
   'Audit Venue B', 'audit-venue-b', 'draft', 'Velachery', 'Chennai', 'TN', '2 Audit Road',
   80000, '+919000077002', 'https://example.com/audit-b.jpg', array['football-5'], 'Asia/Kolkata', now() - interval '8 days'),
  ('d0000000-7777-4000-8000-000000000003', 'aaaaaaaa-7777-4000-8000-000000000003',
   'Audit Venue C', 'audit-venue-c', 'approved', 'Adyar', 'Chennai', 'TN', '3 Audit Road',
   80000, '+919000077003', 'https://example.com/audit-c.jpg', array['football-5'], 'Asia/Kolkata', now() - interval '6 days')
on conflict (id) do nothing;

insert into public.venue_members (venue_id, user_id, role) values
  ('d0000000-7777-4000-8000-000000000001', 'aaaaaaaa-7777-4000-8000-000000000001', 'owner'),
  ('d0000000-7777-4000-8000-000000000002', 'aaaaaaaa-7777-4000-8000-000000000002', 'owner'),
  ('d0000000-7777-4000-8000-000000000003', 'aaaaaaaa-7777-4000-8000-000000000003', 'owner'),
  ('d0000000-7777-4000-8000-000000000003', 'aaaaaaaa-7777-4000-8000-000000000006', 'staff')
on conflict (venue_id, user_id) do nothing;

insert into public.subscriptions
  (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
values
  ('d0000000-7777-4000-8000-000000000001', 'starter', 'active', 99900, now(), now() + interval '1 month'),
  ('d0000000-7777-4000-8000-000000000002', 'starter', 'active', 99900, now(), now() + interval '1 month'),
  ('d0000000-7777-4000-8000-000000000003', 'starter', 'active', 99900, now(), now() + interval '1 month')
on conflict (venue_id) do update set status = 'active', current_period_end = now() + interval '1 month';

insert into public.courts (id, venue_id, name, supported_sports, default_duration_minutes)
values
  ('e0000000-7777-4000-8000-000000000001', 'd0000000-7777-4000-8000-000000000001', 'Audit Court A', array['football-5'], 60),
  ('e0000000-7777-4000-8000-000000000002', 'd0000000-7777-4000-8000-000000000002', 'Audit Court B', array['football-5'], 60),
  ('e0000000-7777-4000-8000-000000000003', 'd0000000-7777-4000-8000-000000000003', 'Audit Court C', array['football-5'], 60)
on conflict (id) do nothing;

insert into public.operating_hours (venue_id, weekday, open_time, close_time)
select 'd0000000-7777-4000-8000-000000000001', g, '06:00', '23:00' from generate_series(0, 6) g
on conflict do nothing;

insert into public.price_rules (venue_id, name, rule_type, price_per_hour_paise, priority)
values
  ('d0000000-7777-4000-8000-000000000001', 'Audit Base A', 'default', 80000, 0),
  ('d0000000-7777-4000-8000-000000000002', 'Audit Base B', 'default', 80000, 0),
  ('d0000000-7777-4000-8000-000000000003', 'Audit Base C', 'default', 80000, 0);

insert into public.bookings
  (id, public_code, venue_id, court_id, sport_slug, starts_at, ends_at,
   customer_name, customer_phone, amount_paise, total_amount_paise, status,
   payment_status, payment_method, booking_source, user_id)
values
  ('f0000000-7777-4000-8000-000000000001', 'AUD-A1', 'd0000000-7777-4000-8000-000000000001',
   'e0000000-7777-4000-8000-000000000001', 'football-5', now() + interval '2 days', now() + interval '2 days 1 hour',
   'Audit Customer', '+919000077005', 100000, 100000, 'confirmed', 'pay_at_venue', 'pay_at_venue', 'marketplace',
   'aaaaaaaa-7777-4000-8000-000000000005'),
  ('f0000000-7777-4000-8000-000000000002', 'AUD-B1', 'd0000000-7777-4000-8000-000000000002',
   'e0000000-7777-4000-8000-000000000002', 'football-5', now() + interval '3 days', now() + interval '3 days 1 hour',
   'Audit Customer', '+919000077005', 80000, 80000, 'confirmed', 'pay_at_venue', 'pay_at_venue', 'marketplace',
   'aaaaaaaa-7777-4000-8000-000000000005'),
  ('f0000000-7777-4000-8000-000000000003', 'AUD-C1', 'd0000000-7777-4000-8000-000000000003',
   'e0000000-7777-4000-8000-000000000003', 'football-5', now() - interval '2 days', now() - interval '2 days' + interval '1 hour',
   'Audit Customer', '+919000077005', 80000, 80000, 'completed', 'paid', 'upi', 'marketplace',
   'aaaaaaaa-7777-4000-8000-000000000005')
on conflict (id) do nothing;

insert into public.payments
  (booking_id, provider, provider_order_id, provider_payment_id, amount_paise, currency, status)
values
  ('f0000000-7777-4000-8000-000000000001', 'razorpay', 'audit-a-order', 'audit-a-payment', 100000, 'INR', 'captured'),
  ('f0000000-7777-4000-8000-000000000002', 'razorpay', 'audit-b-order', 'audit-b-payment', 80000, 'INR', 'captured');

insert into public.staff_invitations
  (venue_id, email, role, token_hash, status, invited_by, expires_at)
values
  ('d0000000-7777-4000-8000-000000000001', 'audit-invite-a@test.local', 'staff',
   encode(digest('audit-invite-a', 'sha256'), 'hex'), 'pending',
   'aaaaaaaa-7777-4000-8000-000000000001', now() + interval '7 days'),
  ('d0000000-7777-4000-8000-000000000002', 'audit-invite-b@test.local', 'staff',
   encode(digest('audit-invite-b', 'sha256'), 'hex'), 'pending',
   'aaaaaaaa-7777-4000-8000-000000000002', now() + interval '7 days');

insert into public.venue_domains (venue_id, domain, verification_token, status, created_by)
values
  ('d0000000-7777-4000-8000-000000000001', 'audit-a.example', 'audit-token-a', 'pending', 'aaaaaaaa-7777-4000-8000-000000000001'),
  ('d0000000-7777-4000-8000-000000000002', 'audit-b.example', 'audit-token-b', 'pending', 'aaaaaaaa-7777-4000-8000-000000000002');

insert into public.support_tickets (opened_by, venue_id, subject, message)
values
  ('aaaaaaaa-7777-4000-8000-000000000005', 'd0000000-7777-4000-8000-000000000001', 'Audit A ticket', 'Audit A message'),
  ('aaaaaaaa-7777-4000-8000-000000000005', 'd0000000-7777-4000-8000-000000000002', 'Audit B ticket', 'Audit B message');

insert into public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
values ('aaaaaaaa-7777-4000-8000-000000000001', 'audit_fixture', 'venues',
        'd0000000-7777-4000-8000-000000000001', 'd0000000-7777-4000-8000-000000000001', '{}'::jsonb);

insert into public.venue_closures (venue_id, starts_at, ends_at, reason, created_by)
values ('d0000000-7777-4000-8000-000000000001', now() + interval '5 days', now() + interval '5 days 1 hour',
        'audit closure', 'aaaaaaaa-7777-4000-8000-000000000001');

insert into public.review_settings
  (venue_id, enabled, google_review_url, delay_hours, window_days, cooldown_days, default_language)
values ('d0000000-7777-4000-8000-000000000003', true, 'https://g.page/r/audit', 0, 14, 0, 'en')
on conflict (venue_id) do update set enabled = true, google_review_url = excluded.google_review_url;

-- ---------------------------------------------------------------------------
-- Catalog checks
-- ---------------------------------------------------------------------------
select is(
  (select count(*)
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind = 'r'
     and c.relname <> '_turfly_migrations'
     and not c.relrowsecurity),
  0::bigint,
  'every application table in public has RLS enabled'
); -- 1

select is(
  (select count(*)
   from information_schema.role_table_grants
   where table_schema = 'public'
     and table_name in (
       'background_jobs', 'job_audit_log', 'job_queues',
       'job_backend_state', 'dead_letter_jobs'
     )
     and grantee in ('anon', 'authenticated')),
  0::bigint,
  'job tables have no anon or authenticated grants'
); -- 2

select ok(
  not has_table_privilege('anon', 'public.payment_provider_capabilities', 'SELECT'),
  'anon cannot read payment provider capabilities'
); -- 3

-- ---------------------------------------------------------------------------
-- Cross-tenant negatives
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-7777-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;

select is(
  (select count(*) from public.bookings where venue_id = 'd0000000-7777-4000-8000-000000000002'),
  0::bigint,
  'owner A cannot read owner B bookings'
); -- 4
select is(
  (select count(*) from public.payments where booking_id = 'f0000000-7777-4000-8000-000000000002'),
  0::bigint,
  'owner A cannot read owner B payments'
); -- 5
select is(
  (select count(*) from public.venue_members where venue_id = 'd0000000-7777-4000-8000-000000000002'),
  0::bigint,
  'owner A cannot read owner B memberships'
); -- 6
select is(
  (select count(*) from public.staff_invitations where venue_id = 'd0000000-7777-4000-8000-000000000002'),
  0::bigint,
  'owner A cannot read owner B staff invitations'
); -- 7
select is(
  (select count(*) from public.venue_domains where venue_id = 'd0000000-7777-4000-8000-000000000002'),
  0::bigint,
  'owner A cannot read owner B custom domains'
); -- 8
select is(
  (select count(*) from public.support_tickets where venue_id = 'd0000000-7777-4000-8000-000000000002'),
  0::bigint,
  'owner A cannot read owner B support tickets'
); -- 9
select is(
  (select count(*) from public.audit_logs),
  0::bigint,
  'non-admin owner cannot read audit logs'
); -- 10
select ok(
  (select count(*) from public.bookings where venue_id = 'd0000000-7777-4000-8000-000000000001') >= 1,
  'owner A can still read their own venue bookings'
); -- 11
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-7777-4000-8000-000000000004', 'role', 'authenticated')::text, true);
set local role authenticated;
select ok(
  (select count(*) from public.bookings where venue_id = 'd0000000-7777-4000-8000-000000000002') >= 1,
  'platform admin can read cross-tenant bookings'
); -- 12
reset role;

-- ---------------------------------------------------------------------------
-- Known gaps (TODO so a database run records them without failing the suite)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-7777-4000-8000-000000000003', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  public.has_venue_permission('d0000000-7777-4000-8000-000000000003', 'view_finance'),
  false,
  'suspended owner has no effective venue permission'
); -- 13

select todo('P1-2: suspended owner must not read review PII', 1);
select throws_ok(
  $$ select * from public.review_eligible_players('d0000000-7777-4000-8000-000000000003') $$,
  'P0001', 'not_authorized',
  'suspended owner is denied review eligibility PII'
); -- 14

select todo('P1-2: suspended owner must not change staff permissions', 1);
select throws_ok(
  $$ select public.set_staff_permission(
       'd0000000-7777-4000-8000-000000000003'::uuid,
       'aaaaaaaa-7777-4000-8000-000000000006'::uuid,
       'view_bookings', true) $$,
  'P0001', 'not_authorized',
  'suspended owner is denied staff permission changes'
); -- 15
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-7777-4000-8000-000000000004', 'role', 'authenticated', 'aal', 'aal1')::text, true);
set local role authenticated;
select todo('P1-1: admin mutations must require AAL2 at the RPC boundary', 1);
select throws_ok(
  $$ select public.admin_set_venue_status(
       'd0000000-7777-4000-8000-000000000002'::uuid,
       'pending_review'::public.venue_status) $$,
  'P0001', 'not_authorized',
  'AAL1 platform admin is denied a mutation RPC'
); -- 16
reset role;

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select todo('P2-3: anon must not read venue_closures.created_by', 1);
select throws_ok(
  $$ select created_by from public.venue_closures
     where venue_id = 'd0000000-7777-4000-8000-000000000001' $$,
  '42501', null,
  'anon cannot select the internal closure creator column'
); -- 17
select is(
  (select count(*) from public.public_venues where id = 'd0000000-7777-4000-8000-000000000003'),
  0::bigint,
  'suspended owner venue is absent from public_venues'
); -- 18
reset role;

select * from finish();
rollback;
