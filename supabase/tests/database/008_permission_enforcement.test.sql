-- Permission enforcement and ownership/slug integrity (20260315).
-- Pure SQL (no psql meta-commands) so it also runs through the direct runner.
begin;
select plan(94);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users
  (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
   phone, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-5555-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-owner@test.local', crypt('x', gen_salt('bf')), now(), '+919000050001', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-coowner@test.local', crypt('x', gen_salt('bf')), now(), '+919000050002', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-manager@test.local', crypt('x', gen_salt('bf')), now(), '+919000050003', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-staff-view@test.local', crypt('x', gen_salt('bf')), now(), '+919000050004', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-staff-finance@test.local', crypt('x', gen_salt('bf')), now(), '+919000050005', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-staff-none@test.local', crypt('x', gen_salt('bf')), now(), '+919000050006', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-000000000007', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-bookings-only@test.local', crypt('x', gen_salt('bf')), now(), '+919000050007', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-000000000008', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-customer@test.local', crypt('x', gen_salt('bf')), now(), '+919000050008', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-000000000009', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-customer-two@test.local', crypt('x', gen_salt('bf')), now(), '+919000050009', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-outsider@test.local', crypt('x', gen_salt('bf')), now(), '+919000050010', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-admin@test.local', crypt('x', gen_salt('bf')), now(), '+919000050011', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-suspended@test.local', crypt('x', gen_salt('bf')), now(), '+919000050012', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-new-owner@test.local', crypt('x', gen_salt('bf')), now(), '+919000050013', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-00000000000e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-invitee@test.local', crypt('x', gen_salt('bf')), now(), '+919000050014', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-00000000000f', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-export@test.local', crypt('x', gen_salt('bf')), now(), '+919000050015', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-5555-4000-8000-000000000010', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'perm-resources@test.local', crypt('x', gen_salt('bf')), now(), '+919000050016', now(), '{}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name)
values
  ('aaaaaaaa-5555-4000-8000-000000000001', 'Perm Owner'),
  ('aaaaaaaa-5555-4000-8000-000000000002', 'Perm Co-owner'),
  ('aaaaaaaa-5555-4000-8000-000000000003', 'Perm Manager'),
  ('aaaaaaaa-5555-4000-8000-000000000004', 'Perm Staff View'),
  ('aaaaaaaa-5555-4000-8000-000000000005', 'Perm Staff Finance'),
  ('aaaaaaaa-5555-4000-8000-000000000006', 'Perm Staff None'),
  ('aaaaaaaa-5555-4000-8000-000000000007', 'Perm Bookings Only'),
  ('aaaaaaaa-5555-4000-8000-000000000008', 'Perm Customer'),
  ('aaaaaaaa-5555-4000-8000-000000000009', 'Perm Customer Two'),
  ('aaaaaaaa-5555-4000-8000-00000000000a', 'Perm Outsider'),
  ('aaaaaaaa-5555-4000-8000-00000000000b', 'Perm Admin'),
  ('aaaaaaaa-5555-4000-8000-00000000000c', 'Perm Suspended'),
  ('aaaaaaaa-5555-4000-8000-00000000000d', 'Perm New Owner'),
  ('aaaaaaaa-5555-4000-8000-00000000000e', 'Perm Invitee'),
  ('aaaaaaaa-5555-4000-8000-00000000000f', 'Perm Export'),
  ('aaaaaaaa-5555-4000-8000-000000000010', 'Perm Resources')
on conflict (id) do nothing;

insert into public.platform_roles (user_id, role)
values ('aaaaaaaa-5555-4000-8000-00000000000b', 'platform_admin')
on conflict do nothing;

insert into public.owner_accounts (user_id, business_name, status)
values
  ('aaaaaaaa-5555-4000-8000-000000000001', 'Perm Business', 'active'),
  ('aaaaaaaa-5555-4000-8000-00000000000c', 'Perm Suspended Business', 'suspended')
on conflict (user_id) do update set status = excluded.status;

insert into public.venues
  (id, owner_user_id, name, slug, status, locality, city, state, address,
   starting_price_paise, public_phone, cover_image, sports, timezone, created_at)
values
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000001',
   'Perm Venue A', 'perm-venue-a', 'approved', 'Adyar', 'Chennai', 'TN', '1 Perm Road',
   80000, '+919000051001', 'https://example.com/perm-a.jpg', array['football-5'], 'Asia/Kolkata', now() - interval '10 days'),
  ('d0000000-5555-4000-8000-000000000002', 'aaaaaaaa-5555-4000-8000-00000000000a',
   'Perm Venue B', 'perm-venue-b', 'approved', 'Velachery', 'Chennai', 'TN', '2 Perm Road',
   80000, '+919000051002', 'https://example.com/perm-b.jpg', array['football-5'], 'Asia/Kolkata', now() - interval '8 days'),
  ('d0000000-5555-4000-8000-000000000003', 'aaaaaaaa-5555-4000-8000-00000000000c',
   'Perm Suspended Venue', 'perm-suspended-venue', 'approved', 'Adyar', 'Chennai', 'TN', '3 Perm Road',
   80000, '+919000051003', 'https://example.com/perm-s.jpg', array['football-5'], 'Asia/Kolkata', now() - interval '6 days'),
  ('d0000000-5555-4000-8000-000000000004', 'aaaaaaaa-5555-4000-8000-000000000001',
   'Perm Attach Venue', 'perm-attach-venue', 'draft', 'Adyar', 'Chennai', 'TN', '4 Perm Road',
   80000, '+919000051004', 'https://example.com/perm-attach.jpg', array['football-5'], 'Asia/Kolkata', now() - interval '2 days'),
  ('d0000000-5555-4000-8000-000000000005', 'aaaaaaaa-5555-4000-8000-00000000000d',
   'Perm New Owner Venue', 'perm-new-owner-venue', 'draft', 'Adyar', 'Chennai', 'TN', '5 Perm Road',
   80000, '+919000051005', 'https://example.com/perm-new-owner.jpg', array['football-5'], 'Asia/Kolkata', now() - interval '1 day')
on conflict (id) do nothing;

insert into public.venue_members (venue_id, user_id, role)
values
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000001', 'owner'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000002', 'owner'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000003', 'manager'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000004', 'staff'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000005', 'staff'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000006', 'staff'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000007', 'bookings_only'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-00000000000f', 'staff'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000010', 'staff'),
  ('d0000000-5555-4000-8000-000000000002', 'aaaaaaaa-5555-4000-8000-00000000000a', 'owner'),
  ('d0000000-5555-4000-8000-000000000003', 'aaaaaaaa-5555-4000-8000-00000000000c', 'owner')
on conflict (venue_id, user_id) do nothing;

insert into public.subscriptions
  (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
values
  ('d0000000-5555-4000-8000-000000000001', 'starter', 'active', 99900, now(), now() + interval '1 month'),
  ('d0000000-5555-4000-8000-000000000002', 'starter', 'active', 99900, now(), now() + interval '1 month'),
  ('d0000000-5555-4000-8000-000000000003', 'starter', 'active', 99900, now(), now() + interval '1 month')
on conflict (venue_id) do update set status = 'active';

insert into public.courts (id, venue_id, name, supported_sports, default_duration_minutes)
values
  ('e0000000-5555-4000-8000-000000000001', 'd0000000-5555-4000-8000-000000000001', 'Perm Court 1', array['football-5'], 60),
  ('e0000000-5555-4000-8000-000000000002', 'd0000000-5555-4000-8000-000000000001', 'Perm Court 2', array['football-5'], 60),
  ('e0000000-5555-4000-8000-000000000003', 'd0000000-5555-4000-8000-000000000002', 'Perm Court B', array['football-5'], 60),
  ('e0000000-5555-4000-8000-000000000004', 'd0000000-5555-4000-8000-000000000003', 'Perm Court S', array['football-5'], 60),
  ('e0000000-5555-4000-8000-000000000005', 'd0000000-5555-4000-8000-000000000004', 'Perm Court D', array['football-5'], 60)
on conflict (id) do nothing;

insert into public.operating_hours (venue_id, weekday, open_time, close_time)
select 'd0000000-5555-4000-8000-000000000001', g, '06:00', '23:00'
from generate_series(0, 6) g
on conflict do nothing;

insert into public.operating_hours (venue_id, weekday, open_time, close_time)
select 'd0000000-5555-4000-8000-000000000004', g, '06:00', '23:00'
from generate_series(0, 6) g
on conflict do nothing;

insert into public.price_rules (venue_id, name, rule_type, price_per_hour_paise, priority)
values
  ('d0000000-5555-4000-8000-000000000001', 'Perm Base', 'default', 80000, 0),
  ('d0000000-5555-4000-8000-000000000004', 'Perm Attach Base', 'default', 80000, 0);

insert into public.bookings
  (id, public_code, venue_id, court_id, sport_slug, starts_at, ends_at,
   customer_name, customer_phone, amount_paise, total_amount_paise, status,
   payment_status, payment_method, booking_source, user_id)
values
  ('f1000000-5555-4000-8000-000000000001', 'PERM-A1', 'd0000000-5555-4000-8000-000000000001',
   'e0000000-5555-4000-8000-000000000001', 'football-5', now() + interval '2 days', now() + interval '2 days 1 hour',
   'Perm Customer', '+919000052001', 100000, 100000, 'confirmed', 'pay_at_venue', 'pay_at_venue', 'marketplace',
   'aaaaaaaa-5555-4000-8000-000000000008'),
  ('f1000000-5555-4000-8000-000000000002', 'PERM-A2', 'd0000000-5555-4000-8000-000000000001',
   'e0000000-5555-4000-8000-000000000002', 'football-5', now() + interval '3 days', now() + interval '3 days 1 hour',
   'Perm Customer Two', '+919000052002', 80000, 80000, 'confirmed', 'paid', 'upi', 'marketplace',
   'aaaaaaaa-5555-4000-8000-000000000009'),
  ('f1000000-5555-4000-8000-000000000003', 'PERM-B1', 'd0000000-5555-4000-8000-000000000002',
   'e0000000-5555-4000-8000-000000000003', 'football-5', now() + interval '2 days', now() + interval '2 days 1 hour',
   'Other Tenant Customer', '+919000052003', 80000, 80000, 'confirmed', 'pay_at_venue', 'pay_at_venue', 'marketplace',
   'aaaaaaaa-5555-4000-8000-00000000000a')
on conflict (id) do nothing;

insert into public.payments
  (booking_id, provider, provider_order_id, provider_payment_id, amount_paise, currency, status)
values
  ('f1000000-5555-4000-8000-000000000002', 'razorpay', 'perm-a2-order', 'perm-a2-payment', 80000, 'INR', 'captured');

insert into public.refunds (payment_id, amount_paise, status, reason, created_by)
select p.id, 1000, 'initiated', 'perm test refund', 'aaaaaaaa-5555-4000-8000-000000000001'
from public.payments p
where p.provider_payment_id = 'perm-a2-payment';

insert into public.booking_holds
  (venue_id, court_id, sport_slug, starts_at, ends_at, created_by, hold_expires_at)
values
  ('d0000000-5555-4000-8000-000000000001', 'e0000000-5555-4000-8000-000000000001',
   'football-5', now() + interval '5 days', now() + interval '5 days 1 hour',
   'aaaaaaaa-5555-4000-8000-000000000008', now() + interval '10 minutes');

insert into public.staff_invitations
  (venue_id, email, role, token_hash, status, invited_by, expires_at)
values
  ('d0000000-5555-4000-8000-000000000001', 'perm-invitee@test.local', 'staff',
   encode(digest('perm-invite-token', 'sha256'), 'hex'), 'pending',
   'aaaaaaaa-5555-4000-8000-000000000001', now() + interval '7 days');

insert into public.support_tickets (opened_by, venue_id, subject, message)
values
  ('aaaaaaaa-5555-4000-8000-000000000006', 'd0000000-5555-4000-8000-000000000001', 'Perm staff ticket', 'Staff opener'),
  ('aaaaaaaa-5555-4000-8000-00000000000e', 'd0000000-5555-4000-8000-000000000001', 'Perm invitee ticket', 'Invitee opener');

insert into public.venue_permissions (venue_id, user_id, permission, granted, updated_by)
values
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000004', 'view_bookings', true, 'aaaaaaaa-5555-4000-8000-000000000001'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000005', 'view_bookings', true, 'aaaaaaaa-5555-4000-8000-000000000001'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000005', 'view_finance', true, 'aaaaaaaa-5555-4000-8000-000000000001'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000005', 'manage_bookings', true, 'aaaaaaaa-5555-4000-8000-000000000001'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-00000000000f', 'export_data', true, 'aaaaaaaa-5555-4000-8000-000000000001'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000010', 'manage_bookings', true, 'aaaaaaaa-5555-4000-8000-000000000001'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000010', 'manage_pricing', true, 'aaaaaaaa-5555-4000-8000-000000000001'),
  ('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000010', 'manage_resources', true, 'aaaaaaaa-5555-4000-8000-000000000001')
on conflict (venue_id, user_id, permission) do update set granted = excluded.granted;

insert into public.venue_slug_reservations (slug, owner_user_id, venue_id, state, reserved_until)
values ('perm-attach-venue', 'aaaaaaaa-5555-4000-8000-000000000001', null, 'reserved', now() + interval '1 day')
on conflict (slug) do update set venue_id = null, state = 'reserved';

-- ---------------------------------------------------------------------------
-- 1. Schema, grants and index shape
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from pg_indexes
   where schemaname = 'public'
     and indexname in (
       'idx_venue_permissions_user_granted',
       'idx_bookings_venue_status_starts',
       'idx_booking_holds_venue_expiry',
       'idx_payments_booking_status',
       'idx_review_requests_phone_normalized',
       'idx_cash_handovers_venue_approved_decided',
       'idx_audit_logs_created_at',
       'idx_staff_invitations_venue_created'
     )),
  8::bigint,
  'all eight access-path indexes exist'
); -- 1

select is(
  (select count(*) from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in (
       'owner_account_active', 'has_booking_permission', 'has_payment_permission',
       'has_venue_membership', 'venue_is_public', 'attach_slug_reservation',
       'export_venue_bookings'
     )
     and (not p.prosecdef or p.proconfig is null)),
  0::bigint,
  'new definer helpers/functions are SECURITY DEFINER with a fixed search_path'
); -- 2

select is(
  (select 'security_invoker=true' = any(c.reloptions)
   from pg_class c where c.oid = 'public.pending_online_payments'::regclass),
  true,
  'pending_online_payments runs with security_invoker'
); -- 3

select is(
  (select count(*) from information_schema.role_table_grants
   where table_schema = 'public'
     and table_name in ('pending_online_payments', 'business_members')
     and grantee in ('anon', 'authenticated')),
  0::bigint,
  'pending_online_payments and business_members have no anon/authenticated grants'
); -- 4

select ok(
  not has_column_privilege('anon', 'public.availability_blocks', 'created_by', 'SELECT')
  and not has_column_privilege('authenticated', 'public.availability_blocks', 'created_by', 'SELECT')
  and has_column_privilege('anon', 'public.availability_blocks', 'venue_id', 'SELECT'),
  'availability_blocks exposes public columns but not created_by'
); -- 5

select ok(
  not has_function_privilege('anon', 'public.venue_is_entitled(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.venue_max_courts(uuid)', 'EXECUTE')
  and has_function_privilege('anon', 'public.venue_is_public(uuid)', 'EXECUTE'),
  'business helpers are not anon-executable; venue_is_public remains anon-safe'
); -- 6

select ok(
  has_function_privilege('anon', 'public.has_venue_membership(uuid,uuid)', 'EXECUTE'),
  'has_venue_membership stays callable by anon for RLS'
); -- 7

select ok(
  has_function_privilege('authenticated', 'public.attach_slug_reservation(text,uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.attach_slug_reservation(text,uuid)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.export_venue_bookings(uuid,date,date)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.export_venue_bookings(uuid,date,date)', 'EXECUTE'),
  'slug attachment and export RPCs are authenticated-only'
); -- 8

-- ---------------------------------------------------------------------------
-- 2. Anonymous boundary
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select is(
  (select count(*) from public.bookings),
  0::bigint,
  'anon sees no bookings through the table'
); -- 9
select is(
  (select count(*) from public.booking_holds),
  0::bigint,
  'anon sees no holds'
); -- 10
select is(
  (select count(*) from public.payments),
  0::bigint,
  'anon sees no payments'
); -- 11
select throws_ok('select count(*) from public.pending_online_payments', '42501', null,
  'anon cannot read pending_online_payments'); -- 12
select throws_ok('select count(*) from public.business_members', '42501', null,
  'anon cannot read business_members'); -- 13
select throws_ok('select created_by from public.availability_blocks limit 1', '42501', null,
  'anon cannot select availability_blocks.created_by'); -- 14
select lives_ok('select id, venue_id, court_id, starts_at, ends_at, reason, created_at from public.availability_blocks limit 1',
  'anon can read the public availability projection'); -- 15
select throws_ok('select public.venue_is_entitled(''d0000000-5555-4000-8000-000000000001'')', '42501', null,
  'anon cannot execute venue_is_entitled'); -- 16
select throws_ok('select public.venue_max_courts(''d0000000-5555-4000-8000-000000000001'')', '42501', null,
  'anon cannot execute venue_max_courts'); -- 17
select is(
  public.has_venue_membership('d0000000-5555-4000-8000-000000000001', 'aaaaaaaa-5555-4000-8000-000000000001'),
  false,
  'anon cannot use has_venue_membership as a membership oracle'
); -- 18
reset role;

-- ---------------------------------------------------------------------------
-- 3. Customer boundary
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000008', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  (select count(*) from public.bookings),
  1::bigint,
  'customer sees only their own booking'
); -- 19
select is(
  (select count(*) from public.bookings where id = 'f1000000-5555-4000-8000-000000000002'),
  0::bigint,
  'customer cannot read another customer booking'
); -- 20
select is(
  (select count(*) from public.payments),
  0::bigint,
  'customer sees no payments'
); -- 21
select is(
  (select count(*) from public.booking_holds),
  0::bigint,
  'customer sees no venue holds'
); -- 22
select is(
  (select count(*) from public.booking_events),
  0::bigint,
  'customer sees no booking events without view_bookings'
); -- 23
reset role;

-- ---------------------------------------------------------------------------
-- 4. Staff / manager / owner permission matrix
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000006', 'role', 'authenticated')::text, true);
set local role authenticated;
select is((select count(*) from public.bookings), 0::bigint,
  'staff without grants sees no bookings'); -- 24
select is((select count(*) from public.booking_holds), 0::bigint,
  'staff without grants sees no holds'); -- 25
select is((select count(*) from public.payments), 0::bigint,
  'staff without grants sees no payments'); -- 26
select is((select count(*) from public.booking_events), 0::bigint,
  'staff without grants sees no booking events'); -- 27
select is(
  (select count(*) from public.support_tickets),
  1::bigint,
  'staff sees only the support ticket they opened'
); -- 28
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000004', 'role', 'authenticated')::text, true);
set local role authenticated;
select is((select count(*) from public.bookings), 2::bigint,
  'staff with view_bookings sees venue bookings'); -- 29
select is((select count(*) from public.booking_holds), 1::bigint,
  'staff with view_bookings sees active holds'); -- 30
select ok((select count(*) from public.booking_events) > 0,
  'staff with view_bookings sees booking events'); -- 31
select is((select count(*) from public.payments), 0::bigint,
  'staff without view_finance still sees no payments'); -- 32
select is((select count(*) from public.refunds), 0::bigint,
  'staff without view_finance still sees no refunds'); -- 33
select is((select count(*) from public.subscriptions), 0::bigint,
  'staff without view_finance sees no subscription'); -- 34
select is((select count(*) from public.staff_invitations), 0::bigint,
  'staff without manage_staff sees no invitations'); -- 35
select is((select count(*) from public.venue_members), 1::bigint,
  'staff sees only their own membership row'); -- 36
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000005', 'role', 'authenticated')::text, true);
set local role authenticated;
select is((select count(*) from public.payments), 1::bigint,
  'staff with view_finance sees payments'); -- 37
select is((select count(*) from public.refunds), 1::bigint,
  'staff with view_finance sees refunds'); -- 38
select is((select count(*) from public.subscriptions), 1::bigint,
  'staff with view_finance sees subscriptions'); -- 39
select is((select count(*) from public.support_tickets), 0::bigint,
  'staff with finance but no owner/manager scope sees no venue tickets'); -- 40
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000007', 'role', 'authenticated')::text, true);
set local role authenticated;
select is((select count(*) from public.bookings), 2::bigint,
  'bookings_only keeps its operational view_bookings default'); -- 41
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000003', 'role', 'authenticated')::text, true);
set local role authenticated;
select ok((select count(*) from public.venue_members) >= 8,
  'manager sees the venue member list'); -- 42
select is((select count(*) from public.staff_invitations), 1::bigint,
  'manager sees staff invitations'); -- 43
select is((select count(*) from public.support_tickets), 2::bigint,
  'manager sees venue support tickets'); -- 44
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select is((select count(*) from public.support_tickets), 2::bigint,
  'owner sees venue support tickets'); -- 45
select is((select count(*) from public.staff_invitations), 1::bigint,
  'owner sees staff invitations'); -- 46
select is((select count(*) from public.payments), 1::bigint,
  'owner sees payments through the permission matrix'); -- 47
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-00000000000a', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  (select count(*) from public.bookings
   where venue_id = 'd0000000-5555-4000-8000-000000000001'),
  0::bigint,
  'another tenant owner sees no venue A bookings'
); -- 48
select is((select count(*) from public.payments), 0::bigint,
  'another tenant owner sees no venue A payments'); -- 49
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-00000000000b', 'role', 'authenticated')::text, true);
set local role authenticated;
select ok((select count(*) from public.bookings) >= 2,
  'platform admin sees bookings'); -- 50
select is((select count(*) from public.payments), 1::bigint,
  'platform admin sees payments'); -- 51
select ok((select count(*) from public.venue_members) >= 8,
  'platform admin sees memberships'); -- 52
reset role;

-- ---------------------------------------------------------------------------
-- 5. Co-owner and first-owner membership
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select is(
  (select bool_and(public.has_venue_permission(
     'd0000000-5555-4000-8000-000000000001', permission))
   from unnest(array[
     'view_bookings', 'manage_bookings', 'cancel_bookings', 'mark_collected',
     'refund', 'view_finance', 'manage_pricing', 'manage_resources',
     'manage_website', 'manage_staff', 'export_data', 'send_reviews',
     'manage_notifications', 'check_in'
   ]) permission),
  true,
  'co-owner receives every permission'
); -- 53
set local role authenticated;
select is((select count(*) from public.bookings), 2::bigint,
  'co-owner sees venue bookings'); -- 54
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-00000000000d', 'role', 'authenticated')::text, true);
set local role authenticated;
insert into public.venue_members (venue_id, user_id, role)
values ('d0000000-5555-4000-8000-000000000005', 'aaaaaaaa-5555-4000-8000-00000000000d', 'owner');
select is(
  (select count(*) from public.venue_members
   where venue_id = 'd0000000-5555-4000-8000-000000000005'
     and user_id = 'aaaaaaaa-5555-4000-8000-00000000000d'
     and role = 'owner'),
  1::bigint,
  'venue creator can insert the first owner membership'
); -- 55
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000003', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ insert into public.venue_members (venue_id, user_id, role)
     values ('d0000000-5555-4000-8000-000000000001',
             'aaaaaaaa-5555-4000-8000-000000000008', 'owner') $$,
  'P0001', 'owner_grant_forbidden',
  'manager cannot grant owner'
); -- 56
reset role;

-- ---------------------------------------------------------------------------
-- 6. Slug attachment and submission
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ update public.venue_slug_reservations
     set venue_id = 'd0000000-5555-4000-8000-000000000004'
     where slug = 'perm-attach-venue' $$,
  '42501', null,
  'direct slug-reservation updates are revoked'
); -- 57
select is(
  (public.attach_slug_reservation('perm-attach-venue', 'd0000000-5555-4000-8000-000000000004'))->>'ok',
  'true',
  'owner can attach a held slug reservation'
); -- 58
reset role;

select is(
  (select venue_id from public.venue_slug_reservations where slug = 'perm-attach-venue'),
  'd0000000-5555-4000-8000-000000000004'::uuid,
  'attached reservation points at the venue'
); -- 59

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-00000000000a', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ select public.attach_slug_reservation('perm-attach-venue', 'd0000000-5555-4000-8000-000000000004') $$,
  'P0001', 'not_authorized',
  'another owner cannot attach the reservation'
); -- 60
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  (public.submit_venue_for_review('d0000000-5555-4000-8000-000000000004'))->>'ok',
  'true',
  'submission sees the attached slug reservation'
); -- 61
reset role;

select is(
  (select state from public.venue_slug_reservations where slug = 'perm-attach-venue'),
  'pending_approval',
  'submission moves the attached reservation to pending approval'
); -- 62

-- ---------------------------------------------------------------------------
-- 7. Write permission gates
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000006', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.price_rules set price_per_hour_paise = 120000
where venue_id = 'd0000000-5555-4000-8000-000000000001' and name = 'Perm Base';
select is(
  (select price_per_hour_paise from public.price_rules
   where venue_id = 'd0000000-5555-4000-8000-000000000001' and name = 'Perm Base'),
  80000::bigint,
  'staff without manage_pricing cannot change prices'
); -- 63
select throws_ok(
  $$ insert into public.price_rules (venue_id, name, rule_type, price_per_hour_paise)
     values ('d0000000-5555-4000-8000-000000000001', 'Denied Rule', 'default', 90000) $$,
  '42501', null,
  'staff without manage_pricing cannot insert price rules'
); -- 64
select throws_ok(
  $$ insert into public.operating_hours (venue_id, weekday, open_time, close_time)
     values ('d0000000-5555-4000-8000-000000000001', 0, '06:00', '23:00') $$,
  '42501', null,
  'staff without manage_resources cannot write operating hours'
); -- 65
select throws_ok(
  $$ insert into public.special_hours (venue_id, date, is_closed)
     values ('d0000000-5555-4000-8000-000000000001', (now() at time zone 'Asia/Kolkata')::date + 20, true) $$,
  '42501', null,
  'staff without manage_resources cannot write special hours'
); -- 66
select throws_ok(
  $$ insert into public.venue_closures (venue_id, starts_at, ends_at, reason, created_by)
     values ('d0000000-5555-4000-8000-000000000001', now() + interval '6 days',
             now() + interval '6 days 1 hour', 'denied', 'aaaaaaaa-5555-4000-8000-000000000006') $$,
  '42501', null,
  'staff without manage_resources cannot write closures'
); -- 67
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000010', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.price_rules set price_per_hour_paise = 90000
where venue_id = 'd0000000-5555-4000-8000-000000000001' and name = 'Perm Base';
select is(
  (select price_per_hour_paise from public.price_rules
   where venue_id = 'd0000000-5555-4000-8000-000000000001' and name = 'Perm Base'),
  90000::bigint,
  'staff with manage_pricing can change prices'
); -- 68
select lives_ok(
  $$ insert into public.special_hours (venue_id, date, is_closed)
     values ('d0000000-5555-4000-8000-000000000001', (now() at time zone 'Asia/Kolkata')::date + 21, true) $$,
  'staff with manage_resources can write special hours'
); -- 69
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000006', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  format($$ select public.create_manual_booking(
    'd0000000-5555-4000-8000-000000000001', 'e0000000-5555-4000-8000-000000000001',
    'football-5', %L::date, '10:00', 60, 'Denied Guest', '+919000052099', null, 'manual_phone') $$,
    (now() + interval '10 days')::date),
  'P0001', 'permission_denied',
  'staff without manage_bookings cannot create a manual booking'
); -- 70
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000005', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  (public.create_manual_booking(
    'd0000000-5555-4000-8000-000000000001', 'e0000000-5555-4000-8000-000000000001',
    'football-5', (now() + interval '10 days')::date, '10:00', 60,
    'Allowed Guest', '+919000052098', null, 'manual_phone'))->>'booking_id' is not null,
  true,
  'staff with manage_bookings can create a manual booking'
); -- 71
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000006', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  format($$ select public.reschedule_booking(
    'f1000000-5555-4000-8000-000000000001', %L::date, '10:00', 60) $$,
    (now() + interval '11 days')::date),
  'P0001', 'permission_denied',
  'staff without manage_bookings cannot reschedule'
); -- 72
reset role;

-- Keep the paid booking's snapshot aligned with the current rule so the
-- permission test exercises authorization rather than the price guard.
update public.price_rules set price_per_hour_paise = 80000
where venue_id = 'd0000000-5555-4000-8000-000000000001' and name = 'Perm Base';

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000005', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  (public.reschedule_booking(
    'f1000000-5555-4000-8000-000000000002', (now() + interval '12 days')::date, '10:00', 60))->>'booking_id',
  'f1000000-5555-4000-8000-000000000002',
  'staff with manage_bookings can reschedule'
); -- 73
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000006', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ select public.create_closure(
       'd0000000-5555-4000-8000-000000000001', null,
       now() + interval '13 days', now() + interval '13 days 1 hour', 'denied') $$,
  'P0001', 'permission_denied',
  'staff without booking/resource permissions cannot create a closure'
); -- 74
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000005', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ select public.create_closure(
       'd0000000-5555-4000-8000-000000000001', null,
       now() + interval '14 days', now() + interval '14 days 1 hour', 'no resources') $$,
  'P0001', 'permission_denied',
  'manage_bookings alone cannot write a closure without manage_resources'
); -- 75
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000010', 'role', 'authenticated')::text, true);
set local role authenticated;
select ok(
  public.create_closure(
    'd0000000-5555-4000-8000-000000000001', null,
    now() + interval '15 days', now() + interval '15 days 1 hour', 'allowed') is not null,
  'staff with manage_bookings and manage_resources can create a closure'
); -- 76
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000004', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  format($$ select public.export_venue_bookings(
    'd0000000-5555-4000-8000-000000000001', %L::date, %L::date) $$,
    (now() at time zone 'Asia/Kolkata')::date,
    (now() at time zone 'Asia/Kolkata')::date + 20),
  'P0001', 'permission_denied',
  'export requires export_data, not just view_bookings'
); -- 77
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-00000000000f', 'role', 'authenticated')::text, true);
set local role authenticated;
select ok(
  jsonb_array_length(
    public.export_venue_bookings(
      'd0000000-5555-4000-8000-000000000001',
      (now() at time zone 'Asia/Kolkata')::date,
      (now() at time zone 'Asia/Kolkata')::date + 20
    )->'rows'
  ) >= 2,
  'staff with export_data can export venue bookings'
); -- 78
reset role;

-- ---------------------------------------------------------------------------
-- 8. Publication, suspension, hold expiry and price snapshots
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select is(public.venue_is_public('d0000000-5555-4000-8000-000000000001'), true,
  'approved + entitled venue is public'); -- 79
select is(
  (select count(*) from public.public_venues where id = 'd0000000-5555-4000-8000-000000000001'),
  1::bigint,
  'public_venues exposes the public venue'
); -- 80
reset role;

update public.subscriptions set status = 'expired'
where venue_id = 'd0000000-5555-4000-8000-000000000001';
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select is(public.venue_is_public('d0000000-5555-4000-8000-000000000001'), false,
  'publication gating closes when the subscription lapses'); -- 81
select is(
  (select count(*) from public.public_venues where id = 'd0000000-5555-4000-8000-000000000001'),
  0::bigint,
  'lapsed subscription removes the venue from public reads'
); -- 82
reset role;
update public.subscriptions set status = 'active'
where venue_id = 'd0000000-5555-4000-8000-000000000001';

select is(public.owner_account_active('aaaaaaaa-5555-4000-8000-000000000001'), true,
  'active owner account is active'); -- 83
select is(public.owner_account_active('aaaaaaaa-5555-4000-8000-00000000000c'), false,
  'suspended owner account is inactive'); -- 84

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-00000000000c', 'role', 'authenticated')::text, true);
select is(
  public.has_venue_membership('d0000000-5555-4000-8000-000000000003', 'aaaaaaaa-5555-4000-8000-00000000000c'),
  false,
  'suspended owner loses membership access'
); -- 85
select is(public.has_venue_permission('d0000000-5555-4000-8000-000000000003', 'view_finance'), false,
  'suspended owner has no effective permissions'); -- 86

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select is(public.venue_is_public('d0000000-5555-4000-8000-000000000003'), false,
  'suspended owner venue is not public'); -- 87
select is(
  (select count(*) from public.public_venues where id = 'd0000000-5555-4000-8000-000000000003'),
  0::bigint,
  'suspended owner venue is absent from public_venues'
); -- 88
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  (select count(*) from public.booking_holds
   where venue_id = 'd0000000-5555-4000-8000-000000000001'
     and hold_expires_at > now()),
  1::bigint,
  'owner sees the active hold on the calendar'
); -- 89
reset role;

update public.booking_holds set hold_expires_at = now() - interval '5 minutes'
where venue_id = 'd0000000-5555-4000-8000-000000000001';
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select lives_ok('select public.expire_stale_holds()', 'owner can expire stale holds'); -- 90
reset role;
select is(
  (select count(*) from public.booking_holds
   where venue_id = 'd0000000-5555-4000-8000-000000000001'),
  0::bigint,
  'expired hold is deleted'
); -- 91

select is(
  (select total_amount_paise from public.bookings
   where id = 'f1000000-5555-4000-8000-000000000001'),
  100000::bigint,
  'price rule change does not rewrite the historic booking snapshot'
); -- 92

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-5555-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.bookings set total_amount_paise = 1
where id = 'f1000000-5555-4000-8000-000000000001';
reset role;
select is(
  (select total_amount_paise from public.bookings
   where id = 'f1000000-5555-4000-8000-000000000001'),
  100000::bigint,
  'owner cannot rewrite the booking price snapshot directly'
); -- 93

select is(
  (public.has_venue_membership('d0000000-5555-4000-8000-000000000001',
    'aaaaaaaa-5555-4000-8000-000000000001')),
  true,
  'owner membership still answers for self'
); -- 94

select * from finish();
rollback;
