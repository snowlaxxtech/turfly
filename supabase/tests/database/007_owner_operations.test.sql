-- Owner operations (20260314): QR check-in, offline collections, daily
-- closing, cash handovers, staff permissions and hardening.
-- Pure SQL (no psql meta-commands) so it also runs through the direct runner.
begin;
select plan(104);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users
  (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
   phone, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-4444-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'ops-owner@test.local', crypt('x', gen_salt('bf')), now(), '+919000000101', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-4444-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'ops-manager@test.local', crypt('x', gen_salt('bf')), now(), '+919000000102', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-4444-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'ops-staff@test.local', crypt('x', gen_salt('bf')), now(), '+919000000103', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-4444-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'ops-staff2@test.local', crypt('x', gen_salt('bf')), now(), '+919000000104', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-4444-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'ops-bookings@test.local', crypt('x', gen_salt('bf')), now(), '+919000000105', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-4444-4000-8000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'ops-bookings2@test.local', crypt('x', gen_salt('bf')), now(), '+919000000106', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-4444-4000-8000-000000000007', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'ops-customer@test.local', crypt('x', gen_salt('bf')), now(), '+919000000107', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-4444-4000-8000-000000000008', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'ops-other-owner@test.local', crypt('x', gen_salt('bf')), now(), '+919000000108', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-4444-4000-8000-000000000009', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'ops-outsider@test.local', crypt('x', gen_salt('bf')), now(), '+919000000109', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-4444-4000-8000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'ops-admin@test.local', crypt('x', gen_salt('bf')), now(), '+919000000110', now(), '{}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name)
values
  ('aaaaaaaa-4444-4000-8000-000000000001', 'Ops Owner'),
  ('aaaaaaaa-4444-4000-8000-000000000002', 'Ops Manager'),
  ('aaaaaaaa-4444-4000-8000-000000000003', 'Ops Staff'),
  ('aaaaaaaa-4444-4000-8000-000000000004', 'Ops Staff Two'),
  ('aaaaaaaa-4444-4000-8000-000000000005', 'Ops Bookings'),
  ('aaaaaaaa-4444-4000-8000-000000000006', 'Ops Bookings Two'),
  ('aaaaaaaa-4444-4000-8000-000000000007', 'Ops Customer'),
  ('aaaaaaaa-4444-4000-8000-000000000008', 'Ops Other Owner'),
  ('aaaaaaaa-4444-4000-8000-000000000009', 'Ops Outsider'),
  ('aaaaaaaa-4444-4000-8000-00000000000a', 'Ops Admin')
on conflict (id) do nothing;

insert into public.platform_roles (user_id, role)
values ('aaaaaaaa-4444-4000-8000-00000000000a', 'platform_admin')
on conflict do nothing;

insert into public.venues
  (id, owner_user_id, name, slug, status, locality, city, state, address,
   starting_price_paise, public_phone, cover_image, sports, timezone)
values
  ('d0000000-4444-4000-8000-000000000001', 'aaaaaaaa-4444-4000-8000-000000000001',
   'Owner Ops Venue', 'owner-ops-venue', 'approved', 'Adyar', 'Chennai', 'TN', '44 Ops Road',
   80000, '+919000000201', 'https://example.com/ops-venue.jpg', array['football-5'], 'Asia/Kolkata'),
  ('d0000000-4444-4000-8000-000000000002', 'aaaaaaaa-4444-4000-8000-000000000008',
   'Other Ops Venue', 'owner-ops-other', 'approved', 'Adyar', 'Chennai', 'TN', '45 Ops Road',
   80000, '+919000000202', 'https://example.com/ops-other.jpg', array['football-5'], 'Asia/Kolkata')
on conflict (id) do nothing;

insert into public.venue_members (venue_id, user_id, role)
values
  ('d0000000-4444-4000-8000-000000000001', 'aaaaaaaa-4444-4000-8000-000000000001', 'owner'),
  ('d0000000-4444-4000-8000-000000000001', 'aaaaaaaa-4444-4000-8000-000000000002', 'manager'),
  ('d0000000-4444-4000-8000-000000000001', 'aaaaaaaa-4444-4000-8000-000000000003', 'staff'),
  ('d0000000-4444-4000-8000-000000000001', 'aaaaaaaa-4444-4000-8000-000000000004', 'staff'),
  ('d0000000-4444-4000-8000-000000000001', 'aaaaaaaa-4444-4000-8000-000000000005', 'bookings_only'),
  ('d0000000-4444-4000-8000-000000000001', 'aaaaaaaa-4444-4000-8000-000000000006', 'bookings_only'),
  ('d0000000-4444-4000-8000-000000000002', 'aaaaaaaa-4444-4000-8000-000000000008', 'owner')
on conflict (venue_id, user_id) do nothing;

insert into public.subscriptions
  (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
values
  ('d0000000-4444-4000-8000-000000000001', 'growth', 'active', 129900, now(), now() + interval '1 month')
on conflict (venue_id) do update set status = 'active';

insert into public.courts (id, venue_id, name, supported_sports, default_duration_minutes)
values
  ('e0000000-4444-4000-8000-000000000001', 'd0000000-4444-4000-8000-000000000001', 'Ops Court 1', array['football-5'], 60),
  ('e0000000-4444-4000-8000-000000000002', 'd0000000-4444-4000-8000-000000000001', 'Ops Court 2', array['football-5'], 60),
  ('e0000000-4444-4000-8000-000000000003', 'd0000000-4444-4000-8000-000000000001', 'Ops Court 3', array['football-5'], 60),
  ('e0000000-4444-4000-8000-000000000004', 'd0000000-4444-4000-8000-000000000001', 'Ops Court 4', array['football-5'], 60),
  ('e0000000-4444-4000-8000-000000000005', 'd0000000-4444-4000-8000-000000000001', 'Ops Court 5', array['football-5'], 60)
on conflict (id) do nothing;

insert into public.operating_hours (venue_id, weekday, open_time, close_time)
select 'd0000000-4444-4000-8000-000000000001', g, '06:00', '23:00'
from generate_series(0, 6) g
on conflict do nothing;

insert into public.price_rules (venue_id, name, rule_type, price_per_hour_paise, priority)
values ('d0000000-4444-4000-8000-000000000001', 'Ops Base', 'default', 80000, 0);

insert into public.bookings
  (id, public_code, venue_id, court_id, sport_slug, starts_at, ends_at,
   customer_name, customer_phone, amount_paise, total_amount_paise, status,
   payment_status, payment_method, booking_source, user_id)
values
  ('f1000000-4444-4000-8000-000000000001', 'OPS-B1', 'd0000000-4444-4000-8000-000000000001',
   'e0000000-4444-4000-8000-000000000001', 'football-5', now() + interval '10 minutes', now() + interval '70 minutes',
   'Ops Customer', '+919000000301', 100000, 100000, 'confirmed', 'pay_at_venue', 'pay_at_venue', 'marketplace',
   'aaaaaaaa-4444-4000-8000-000000000007'),
  ('f1000000-4444-4000-8000-000000000002', 'OPS-B2', 'd0000000-4444-4000-8000-000000000001',
   'e0000000-4444-4000-8000-000000000002', 'football-5', now() + interval '180 minutes', now() + interval '240 minutes',
   'Ops Customer', '+919000000301', 80000, 80000, 'confirmed', 'pay_at_venue', 'pay_at_venue', 'marketplace',
   'aaaaaaaa-4444-4000-8000-000000000007'),
  ('f1000000-4444-4000-8000-000000000003', 'OPS-B3', 'd0000000-4444-4000-8000-000000000001',
   'e0000000-4444-4000-8000-000000000003', 'football-5', now() - interval '180 minutes', now() - interval '120 minutes',
   'Ops Customer', '+919000000301', 70000, 70000, 'confirmed', 'pay_at_venue', 'pay_at_venue', 'marketplace',
   'aaaaaaaa-4444-4000-8000-000000000007'),
  ('f1000000-4444-4000-8000-000000000004', 'OPS-B5', 'd0000000-4444-4000-8000-000000000001',
   'e0000000-4444-4000-8000-000000000004', 'football-5', now() + interval '10 minutes', now() + interval '70 minutes',
   'Ops Customer', '+919000000301', 60000, 60000, 'confirmed', 'pay_at_venue', 'pay_at_venue', 'marketplace',
   'aaaaaaaa-4444-4000-8000-000000000007'),
  ('f1000000-4444-4000-8000-000000000005', 'OPS-B6', 'd0000000-4444-4000-8000-000000000001',
   'e0000000-4444-4000-8000-000000000005', 'football-5', now() + interval '10 minutes', now() + interval '70 minutes',
   'Ops Paid', '+919000000302', 50000, 50000, 'confirmed', 'paid', 'upi', 'marketplace',
   'aaaaaaaa-4444-4000-8000-000000000007')
on conflict (id) do nothing;

insert into public.payments
  (booking_id, provider, provider_order_id, provider_payment_id, amount_paise, currency, status)
values
  ('f1000000-4444-4000-8000-000000000005', 'razorpay', 'ops-b6-order', 'ops-b6-payment', 50000, 'INR', 'captured');

insert into public.expenses (venue_id, spent_on, category, description, amount_paise, paid_via, created_by)
values (
  'd0000000-4444-4000-8000-000000000001',
  (now() at time zone 'Asia/Kolkata')::date,
  'maintenance', 'Ops cash expense', 5000, 'cash',
  'aaaaaaaa-4444-4000-8000-000000000001'
);

insert into public.venue_permissions (venue_id, user_id, permission, granted, updated_by)
values
  ('d0000000-4444-4000-8000-000000000001', 'aaaaaaaa-4444-4000-8000-000000000003', 'check_in', true, 'aaaaaaaa-4444-4000-8000-000000000001'),
  ('d0000000-4444-4000-8000-000000000001', 'aaaaaaaa-4444-4000-8000-000000000003', 'mark_collected', true, 'aaaaaaaa-4444-4000-8000-000000000001');

create temporary table ops_state (name text primary key, payload jsonb) on commit drop;

-- ---------------------------------------------------------------------------
-- 1. Schema, RLS and fixed search_path
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from pg_class c
   where c.relnamespace = 'public'::regnamespace
     and c.relname in ('booking_qr_tokens', 'check_ins', 'offline_collections',
                       'daily_closings', 'cash_handovers', 'settlements', 'venue_permissions')
     and c.relrowsecurity),
  7::bigint,
  'all seven new tables have RLS enabled'
); -- 1
select is(
  (select count(*) from information_schema.role_table_grants
   where table_schema = 'public'
     and table_name in ('booking_qr_tokens', 'check_ins', 'offline_collections',
                        'daily_closings', 'cash_handovers', 'settlements')
     and grantee in ('anon', 'authenticated')),
  0::bigint,
  'token/check-in/finance tables have no anon/authenticated grants'
); -- 2
select is(
  (select count(*) from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in (
       'has_venue_permission', 'set_staff_permission', 'list_staff_permissions',
       'issue_booking_qr', 'check_in_booking', 'record_offline_collection',
       'booking_payment_summary', 'close_day', 'approve_daily_closing',
       'request_cash_handover', 'decide_cash_handover', 'venue_operations_summary',
       '_venue_permission_for', '_booking_collected_paise', '_daily_totals',
       'venue_permissions_guard')
     and p.proconfig is null),
  0::bigint,
  'all new definer functions have a fixed search_path'
); -- 3
select is(
  (select count(*) from pg_proc p
   where p.pronamespace = 'public'::regnamespace
     and p.proname in (
       'has_venue_permission', 'set_staff_permission', 'list_staff_permissions',
       'issue_booking_qr', 'check_in_booking', 'record_offline_collection',
       'booking_payment_summary', 'close_day', 'approve_daily_closing',
       'request_cash_handover', 'decide_cash_handover', 'venue_operations_summary'
     )
     and not p.prosecdef),
  0::bigint,
  'all client RPCs are SECURITY DEFINER'
); -- 4
select is(
  (select count(*) from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'venue_permissions'
     and grantee = 'authenticated'
     and privilege_type in ('SELECT', 'INSERT', 'UPDATE', 'DELETE')),
  4::bigint,
  'venue_permissions has explicit authenticated read/write grants'
); -- 5
-- ---------------------------------------------------------------------------
-- 2. Staff permission matrix
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select is(
  public.has_venue_permission('d0000000-4444-4000-8000-000000000001', 'refund'),
  true,
  'owner has every permission'
); -- 6
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select is(
  public.has_venue_permission('d0000000-4444-4000-8000-000000000001', 'refund'),
  true,
  'manager defaults to refund permission'
); -- 7
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select is(
  public.has_venue_permission('d0000000-4444-4000-8000-000000000001', 'check_in'),
  true,
  'staff explicit check_in grant applies'
); -- 8
select is(
  public.has_venue_permission('d0000000-4444-4000-8000-000000000001', 'cancel_bookings'),
  false,
  'staff do not receive un-granted permissions'
); -- 9
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000004', 'role', 'authenticated')::text, true);
select is(
  public.has_venue_permission('d0000000-4444-4000-8000-000000000001', 'view_bookings'),
  false,
  'staff without grants have no view_bookings'
); -- 10
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000005', 'role', 'authenticated')::text, true);
select is(
  public.has_venue_permission('d0000000-4444-4000-8000-000000000001', 'view_bookings'),
  true,
  'bookings_only has the limited view_bookings default'
); -- 11
select is(
  public.has_venue_permission('d0000000-4444-4000-8000-000000000001', 'refund'),
  false,
  'bookings_only does not get refund by default'
); -- 12
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select is(
  (public.set_staff_permission(
    'd0000000-4444-4000-8000-000000000001',
    'aaaaaaaa-4444-4000-8000-000000000004',
    'cancel_bookings', true))->>'effective',
  'true',
  'owner can grant cancel_bookings to staff'
); -- 13
select is(
  (public.set_staff_permission(
    'd0000000-4444-4000-8000-000000000001',
    'aaaaaaaa-4444-4000-8000-000000000002',
    'refund', false))->>'effective',
  'false',
  'explicit revoke overrides a manager default'
); -- 14
select is(
  (public.set_staff_permission(
    'd0000000-4444-4000-8000-000000000001',
    'aaaaaaaa-4444-4000-8000-000000000002',
    'refund', true))->>'effective',
  'true',
  'owner can restore the manager default'
); -- 15
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.set_staff_permission(
       'd0000000-4444-4000-8000-000000000001',
       'aaaaaaaa-4444-4000-8000-000000000006',
       'refund', true) $$,
  'P0001', 'owner_required',
  'manager cannot grant refund to bookings_only'
); -- 16
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select is(
  (public.set_staff_permission(
    'd0000000-4444-4000-8000-000000000001',
    'aaaaaaaa-4444-4000-8000-000000000005',
    'refund', true))->>'effective',
  'true',
  'owner can grant refund to bookings_only'
); -- 17
select throws_ok(
  $$ select public.set_staff_permission(
       'd0000000-4444-4000-8000-000000000001',
       'aaaaaaaa-4444-4000-8000-000000000009',
       'view_bookings', true) $$,
  'P0001', 'target_not_member',
  'cannot set permissions for a non-member'
); -- 18
select throws_ok(
  $$ select public.set_staff_permission(
       'd0000000-4444-4000-8000-000000000001',
       'aaaaaaaa-4444-4000-8000-000000000001',
       'refund', false) $$,
  'P0001', 'owner_permission_immutable',
  'owner permissions are immutable'
); -- 19
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select is(
  (public.list_staff_permissions('d0000000-4444-4000-8000-000000000001')->>'full')::boolean,
  false,
  'staff listing is not the full matrix'
); -- 20
select is(
  jsonb_array_length(public.list_staff_permissions('d0000000-4444-4000-8000-000000000001')->'members'),
  1,
  'staff listing returns only the caller'
); -- 21
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select is(
  (public.list_staff_permissions('d0000000-4444-4000-8000-000000000001')->>'full')::boolean,
  true,
  'owner sees the full permission matrix'
); -- 22
select ok(
  jsonb_array_length(public.list_staff_permissions('d0000000-4444-4000-8000-000000000001')->'members') >= 6,
  'owner sees every venue member'
); -- 23
-- RLS: staff may read only their own grants and cannot write directly.
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  (select count(*) from public.venue_permissions
   where venue_id = 'd0000000-4444-4000-8000-000000000001'),
  2::bigint,
  'staff RLS shows only their own permission rows'
); -- 24
select throws_ok(
  $$ insert into public.venue_permissions (venue_id, user_id, permission, granted)
     values ('d0000000-4444-4000-8000-000000000001',
             'aaaaaaaa-4444-4000-8000-000000000003',
             'manage_staff', true) $$,
  'P0001', 'not_authorized',
  'staff cannot insert permissions directly'
); -- 25
reset role;

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select ok(
  (select count(*) from public.venue_permissions
   where venue_id = 'd0000000-4444-4000-8000-000000000001') >= 4,
  'owner RLS can read the venue permission matrix'
); -- 26
reset role;

-- ---------------------------------------------------------------------------
-- 3. QR issue, reissue and check-in
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000007', 'role', 'authenticated')::text, true);
insert into ops_state (name, payload)
values ('b1_first', public.issue_booking_qr('f1000000-4444-4000-8000-000000000001'));

select is(
  (select (payload->>'token') ~ '^[0-9a-f]{64}$' from ops_state where name = 'b1_first'),
  true,
  'booking owner receives a 32-byte hex token'
); -- 27
select is(
  (select (payload->>'expires_at')::timestamptz from ops_state where name = 'b1_first'),
  (select ends_at + interval '24 hours' from public.bookings
   where id = 'f1000000-4444-4000-8000-000000000001'),
  'QR credential expires 24h after the slot end'
); -- 28
select is(
  (select token_hash from public.booking_qr_tokens
   where booking_id = 'f1000000-4444-4000-8000-000000000001'),
  (select encode(extensions.digest(payload->>'token', 'sha256'), 'hex')
   from ops_state where name = 'b1_first'),
  'only the SHA-256 hash is stored'
); -- 29
insert into ops_state (name, payload)
values ('b1_second', public.issue_booking_qr('f1000000-4444-4000-8000-000000000001'));
select is(
  (select (payload->>'reissued')::boolean from ops_state where name = 'b1_second'),
  true,
  'reissue is reported to the caller'
); -- 30
select is(
  (select count(*) from public.booking_qr_tokens
   where token_hash = encode(extensions.digest(
     (select payload->>'token' from ops_state where name = 'b1_first'), 'sha256'), 'hex')),
  0::bigint,
  'reissue replaces the old token hash'
); -- 31
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000009', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.issue_booking_qr('f1000000-4444-4000-8000-000000000001') $$,
  'P0001', 'not_authorized',
  'outsider cannot issue a QR pass'
); -- 32
-- B5: expired credential.
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
insert into ops_state (name, payload)
values ('b5', public.issue_booking_qr('f1000000-4444-4000-8000-000000000004'));
update public.booking_qr_tokens
set expires_at = now() - interval '1 minute'
where booking_id = 'f1000000-4444-4000-8000-000000000004';

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select throws_ok(
  format('select public.check_in_booking(%L)',
    (select payload->>'token' from ops_state where name = 'b5')),
  'P0001', 'token_expired',
  'expired QR credential is rejected'
); -- 33
-- B2: too early. B3: window closed.
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
insert into ops_state (name, payload)
values ('b2', public.issue_booking_qr('f1000000-4444-4000-8000-000000000002')),
       ('b3', public.issue_booking_qr('f1000000-4444-4000-8000-000000000003'));

select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select throws_ok(
  format('select public.check_in_booking(%L)',
    (select payload->>'token' from ops_state where name = 'b2')),
  'P0001', 'check_in_not_open',
  'check-in opens only 60 minutes before the start'
); -- 34
select throws_ok(
  format('select public.check_in_booking(%L)',
    (select payload->>'token' from ops_state where name = 'b3')),
  'P0001', 'check_in_window_closed',
  'check-in closes after the start/end window'
); -- 35
-- Staff without check_in permission is denied.
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000004', 'role', 'authenticated')::text, true);
select throws_ok(
  format('select public.check_in_booking(%L)',
    (select payload->>'token' from ops_state where name = 'b2')),
  'P0001', 'permission_denied',
  'staff without check_in permission cannot check in'
); -- 36
-- Wrong venue member is denied.
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000008', 'role', 'authenticated')::text, true);
select throws_ok(
  format('select public.check_in_booking(%L)',
    (select payload->>'token' from ops_state where name = 'b1_second')),
  'P0001', 'not_authorized',
  'other-venue owner cannot check in this booking'
); -- 37
-- Successful check-in.
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
insert into ops_state (name, payload)
values ('b1_checkin', public.check_in_booking(
  (select payload->>'token' from ops_state where name = 'b1_second')));

select is(
  (select (payload->>'ok')::boolean from ops_state where name = 'b1_checkin'),
  true,
  'authorized staff check-in succeeds'
); -- 38
select is(
  (select (payload->>'duplicate')::boolean from ops_state where name = 'b1_checkin'),
  false,
  'first check-in is not a duplicate'
); -- 39
select is(
  (select status from public.bookings where id = 'f1000000-4444-4000-8000-000000000001'),
  'checked_in'::public.booking_status,
  'booking becomes checked_in'
); -- 40
select is(
  (select count(*) from public.check_ins
   where booking_id = 'f1000000-4444-4000-8000-000000000001'),
  1::bigint,
  'exactly one check-in row exists'
); -- 41
select is(
  (select payload->>'customer_phone_masked' from ops_state where name = 'b1_checkin'),
  '******' || right(regexp_replace(
    (select customer_phone from public.bookings
     where id = 'f1000000-4444-4000-8000-000000000001'), '\D', '', 'g'), 4),
  'check-in response masks the customer phone'
); -- 42
select is(
  (select (payload->>'outstanding_paise')::bigint from ops_state where name = 'b1_checkin'),
  100000::bigint,
  'check-in reports the outstanding balance'
); -- 43
select is(
  (select (payload->>'paid')::boolean from ops_state where name = 'b1_checkin'),
  false,
  'check-in reports paid=false while a balance remains'
); -- 44
insert into ops_state (name, payload)
values ('b1_duplicate', public.check_in_booking(
  (select payload->>'token' from ops_state where name = 'b1_second')));
select is(
  (select (payload->>'duplicate')::boolean from ops_state where name = 'b1_duplicate'),
  true,
  'duplicate scan is idempotent'
); -- 45
select is(
  (select count(*) from public.check_ins
   where booking_id = 'f1000000-4444-4000-8000-000000000001'),
  1::bigint,
  'duplicate scan does not create a second check-in'
); -- 46
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select throws_ok(
  format('select public.check_in_booking(%L)',
    (select payload->>'token' from ops_state where name = 'b1_first')),
  'P0001', 'invalid_token',
  'old token is invalid after reissue'
); -- 47
-- Raw token/check-in rows are not client-readable.
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok('select count(*) from public.booking_qr_tokens', '42501', null,
  'authenticated cannot read raw QR tokens'); -- 48
select throws_ok('select count(*) from public.check_ins', '42501', null,
  'authenticated cannot read raw check-ins'); -- 49
reset role;

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok('select count(*) from public.booking_qr_tokens', '42501', null,
  'anon cannot read raw QR tokens'); -- 50
reset role;

-- ---------------------------------------------------------------------------
-- 4. Offline collections and price snapshot
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select is(
  (public.record_offline_collection(
    'f1000000-4444-4000-8000-000000000001', 40000, 'cash', 'cash desk', 'B1-cash'))->>'outstanding_paise',
  '60000',
  'partial cash collection reduces the balance'
); -- 51
select is(
  (select payment_status from public.bookings
   where id = 'f1000000-4444-4000-8000-000000000001')::text,
  'pay_at_venue',
  'partial collection keeps a balance-due payment status'
); -- 52
select is(
  (public.record_offline_collection(
    'f1000000-4444-4000-8000-000000000001', 40000, 'cash', 'cash desk', 'B1-cash'))->>'duplicate',
  'true',
  'idempotent replay returns the existing collection'
); -- 53
select is(
  (select count(*) from public.offline_collections
   where booking_id = 'f1000000-4444-4000-8000-000000000001'),
  1::bigint,
  'idempotent replay does not double count'
); -- 54
select throws_ok(
  $$ select public.record_offline_collection(
       'f1000000-4444-4000-8000-000000000001', 50000, 'cash', null, 'B1-cash') $$,
  'P0001', 'idempotency_conflict',
  'same idempotency key with different amount is rejected'
); -- 55
select is(
  (public.record_offline_collection(
    'f1000000-4444-4000-8000-000000000001', 60000, 'upi', 'upi balance', 'B1-upi'))->>'outstanding_paise',
  '0',
  'full collection clears the balance'
); -- 56
select is(
  (select total_amount_paise from public.bookings
   where id = 'f1000000-4444-4000-8000-000000000001'),
  100000::bigint,
  'collection never changes the total price snapshot'
); -- 57
select is(
  (select payment_status from public.bookings
   where id = 'f1000000-4444-4000-8000-000000000001')::text,
  'paid',
  'fully collected booking is marked paid'
); -- 58
select throws_ok(
  $$ select public.record_offline_collection(
       'f1000000-4444-4000-8000-000000000001', 1, 'cash', null, 'B1-extra') $$,
  'P0001', 'booking_already_paid',
  'cannot collect after the booking is fully paid'
); -- 59
select throws_ok(
  $$ select public.record_offline_collection(
       'f1000000-4444-4000-8000-000000000002', 90000, 'cash', null, 'B2-over') $$,
  'P0001', 'amount_exceeds_outstanding',
  'collection cannot exceed the outstanding balance'
); -- 60
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000004', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.record_offline_collection(
       'f1000000-4444-4000-8000-000000000002', 1000, 'cash', null, 'S2-denied') $$,
  'P0001', 'permission_denied',
  'staff without collection permission is denied'
); -- 61
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000009', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.record_offline_collection(
       'f1000000-4444-4000-8000-000000000002', 1000, 'cash', null, 'OUT-denied') $$,
  'P0001', 'permission_denied',
  'outsider cannot record a collection'
); -- 62
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.record_offline_collection(
       'f1000000-4444-4000-8000-000000000002', 0, 'cash', null, 'zero') $$,
  'P0001', 'invalid_amount',
  'zero collection is rejected'
); -- 63
select throws_ok(
  $$ select public.record_offline_collection(
       'f1000000-4444-4000-8000-000000000002', 1000, 'bitcoin', null, 'bad-method') $$,
  'P0001', 'invalid_method',
  'unknown collection method is rejected'
); -- 64
-- Booking owner can read a safe balance summary.
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000007', 'role', 'authenticated')::text, true);
select is(
  (public.booking_payment_summary('f1000000-4444-4000-8000-000000000001')->>'collected_paise')::bigint,
  100000::bigint,
  'booking owner sees the collected total'
); -- 65
select is(
  (public.booking_payment_summary('f1000000-4444-4000-8000-000000000001')->>'outstanding_paise')::bigint,
  0::bigint,
  'booking owner sees a zero balance'
); -- 66
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000004', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.booking_payment_summary('f1000000-4444-4000-8000-000000000001') $$,
  'P0001', 'not_authorized',
  'staff without view_bookings cannot read a balance summary'
); -- 67
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
update public.price_rules
set price_per_hour_paise = 120000
where venue_id = 'd0000000-4444-4000-8000-000000000001' and name = 'Ops Base';
select is(
  (select total_amount_paise from public.bookings
   where id = 'f1000000-4444-4000-8000-000000000001'),
  100000::bigint,
  'price rule changes cannot rewrite a historic booking total'
); -- 68
set local role authenticated;
select throws_ok('select count(*) from public.offline_collections', '42501', null,
  'authenticated cannot read raw offline collections'); -- 69
reset role;

-- ---------------------------------------------------------------------------
-- 5. Daily closing
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
insert into ops_state (name, payload)
values ('closing', public.close_day(
  'd0000000-4444-4000-8000-000000000001',
  (now() at time zone 'Asia/Kolkata')::date,
  35500,
  'ops closing'));

select is(
  (select (payload->>'expected_cash_paise')::bigint from ops_state where name = 'closing'),
  35000::bigint,
  'expected cash = cash collections minus cash expenses'
); -- 70
select is(
  (select (payload->>'variance_paise')::bigint from ops_state where name = 'closing'),
  500::bigint,
  'closing reports the cash variance'
); -- 71
select is(
  (select payload->>'status' from ops_state where name = 'closing'),
  'submitted',
  'close_day submits the closing'
); -- 72
select is(
  (select (payload->'totals'->>'cash_collections_paise')::bigint from ops_state where name = 'closing'),
  40000::bigint,
  'totals include cash collections'
); -- 73
select is(
  (select (payload->'totals'->>'online_captured_paise')::bigint from ops_state where name = 'closing'),
  50000::bigint,
  'totals include captured online payments without inventing settlements'
); -- 74
select is(
  (public.close_day(
    'd0000000-4444-4000-8000-000000000001',
    (now() at time zone 'Asia/Kolkata')::date,
    35000,
    'reconciled'))->>'expected_cash_paise',
  '35000',
  'close_day upserts the same business date'
); -- 75
select is(
  (select count(*) from public.daily_closings
   where venue_id = 'd0000000-4444-4000-8000-000000000001'
     and business_date = (now() at time zone 'Asia/Kolkata')::date),
  1::bigint,
  'only one closing row exists per venue/date'
); -- 76
select throws_ok(
  format($$ select public.close_day(
    'd0000000-4444-4000-8000-000000000001', %L::date, 0, null) $$,
    (now() at time zone 'Asia/Kolkata')::date + 1),
  'P0001', 'future_date',
  'future business dates are rejected'
); -- 77
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000004', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.close_day(
       'd0000000-4444-4000-8000-000000000001',
       (now() at time zone 'Asia/Kolkata')::date, 0, null) $$,
  'P0001', 'permission_denied',
  'staff without view_finance cannot close the day'
); -- 78
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select is(
  (public.venue_operations_summary(
    'd0000000-4444-4000-8000-000000000001')->'totals'->>'expected_cash_paise')::bigint,
  35000::bigint,
  'safe operations summary returns expected cash'
); -- 79
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select is(
  (public.approve_daily_closing(
    (select (payload->>'closing_id')::uuid from ops_state where name = 'closing')))->>'status',
  'approved',
  'manager can approve a submitted closing'
); -- 80
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.close_day(
       'd0000000-4444-4000-8000-000000000001',
       (now() at time zone 'Asia/Kolkata')::date, 0, null) $$,
  'P0001', 'closing_already_approved',
  'approved closings cannot be overwritten'
); -- 81
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.approve_daily_closing(
       (select id from public.daily_closings
        where venue_id = 'd0000000-4444-4000-8000-000000000001'
        limit 1)) $$,
  'P0001', 'not_authorized',
  'staff cannot approve a closing'
); -- 82
select throws_ok(
  $$ select public.venue_operations_summary('d0000000-4444-4000-8000-000000000001') $$,
  'P0001', 'permission_denied',
  'staff without view_finance cannot read the finance summary'
); -- 83
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok('select count(*) from public.daily_closings', '42501', null,
  'authenticated cannot read raw daily closings'); -- 84
reset role;

-- ---------------------------------------------------------------------------
-- 6. Cash handovers
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
insert into ops_state (name, payload)
values ('handover_staff', public.request_cash_handover(
  'd0000000-4444-4000-8000-000000000001', 10000,
  'aaaaaaaa-4444-4000-8000-000000000001', 'staff cash'));

select is(
  (select payload->>'status' from ops_state where name = 'handover_staff'),
  'requested',
  'staff can request a cash handover to the owner'
); -- 85
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
insert into ops_state (name, payload)
values ('handover_owner', public.request_cash_handover(
  'd0000000-4444-4000-8000-000000000001', 5000,
  'aaaaaaaa-4444-4000-8000-000000000002', 'owner cash'));

select throws_ok(
  format('select public.decide_cash_handover(%L::uuid, true, null)',
    (select payload->>'handover_id' from ops_state where name = 'handover_owner')),
  'P0001', 'cannot_decide_own_handover',
  'nobody can decide their own handover request'
); -- 86
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select is(
  (public.decide_cash_handover(
    (select (payload->>'handover_id')::uuid from ops_state where name = 'handover_staff'),
    true, 'approved'))->>'status',
  'approved',
  'manager approves a staff handover'
); -- 87
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select throws_ok(
  format('select public.decide_cash_handover(%L::uuid, true, null)',
    (select payload->>'handover_id' from ops_state where name = 'handover_staff')),
  'P0001', 'not_authorized',
  'staff cannot decide handovers'
); -- 88
select throws_ok(
  $$ select public.request_cash_handover(
       'd0000000-4444-4000-8000-000000000001', 1000,
       'aaaaaaaa-4444-4000-8000-000000000004', null) $$,
  'P0001', 'invalid_target',
  'handover target must be an owner/manager'
); -- 89
select throws_ok(
  $$ select public.request_cash_handover(
       'd0000000-4444-4000-8000-000000000001', 1000,
       'aaaaaaaa-4444-4000-8000-000000000003', null) $$,
  'P0001', 'invalid_target',
  'self handover is rejected'
); -- 90
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select is(
  (public.venue_operations_summary(
    'd0000000-4444-4000-8000-000000000001')->>'pending_handovers_count')::int,
  1,
  'summary counts the remaining pending handover'
); -- 91
set local role authenticated;
select throws_ok('select count(*) from public.cash_handovers', '42501', null,
  'authenticated cannot read raw cash handovers'); -- 92
select throws_ok('select count(*) from public.settlements', '42501', null,
  'authenticated cannot read provider settlements'); -- 93
reset role;

-- ---------------------------------------------------------------------------
-- 7. Platform admin, publication gating and hold expiry
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-00000000000a', 'role', 'authenticated')::text, true);
select is(
  (public.list_staff_permissions('d0000000-4444-4000-8000-000000000001')->>'full')::boolean,
  true,
  'platform admin sees the full matrix without venue membership'
); -- 94
set local role authenticated;
select throws_ok('select count(*) from public.booking_qr_tokens', '42501', null,
  'platform admin still cannot read raw QR tokens through the table API'); -- 95
reset role;

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select is(
  public.venue_is_public('d0000000-4444-4000-8000-000000000001'),
  true,
  'approved + entitled venue is public'
); -- 96
set local role anon;
select ok(
  (public.create_booking_hold(
    'owner-ops-venue', 'e0000000-4444-4000-8000-000000000005',
    'football-5', (now() + interval '5 days')::date, '10:00', 60)->>'hold_id') is not null,
  'anon can hold a public venue slot'
); -- 97
reset role;

update public.booking_holds
set hold_expires_at = now() - interval '5 minutes'
where venue_id = 'd0000000-4444-4000-8000-000000000001'
  and court_id = 'e0000000-4444-4000-8000-000000000005'
  and starts_at > now() + interval '4 days';
select public.expire_stale_holds();

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select ok(
  (public.create_booking_hold(
    'owner-ops-venue', 'e0000000-4444-4000-8000-000000000005',
    'football-5', (now() + interval '5 days')::date, '10:00', 60)->>'hold_id') is not null,
  'expired hold releases inventory'
); -- 98
reset role;

update public.subscriptions
set status = 'expired'
where venue_id = 'd0000000-4444-4000-8000-000000000001';
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select is(
  public.venue_is_public('d0000000-4444-4000-8000-000000000001'),
  false,
  'publication gating closes when the subscription lapses'
); -- 99
update public.subscriptions
set status = 'active'
where venue_id = 'd0000000-4444-4000-8000-000000000001';
select is(
  public.venue_is_public('d0000000-4444-4000-8000-000000000001'),
  true,
  'publication gating reopens when entitlement is restored'
); -- 100
-- ---------------------------------------------------------------------------
-- 8. Hardened booking transitions (permission matrix)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000005', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.owner_set_booking_status(
       'f1000000-4444-4000-8000-000000000004', 'cancelled_by_venue') $$,
  'P0001', 'permission_denied',
  'bookings_only cannot cancel without cancel_bookings'
); -- 101
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000004', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.owner_set_booking_status(
       'f1000000-4444-4000-8000-000000000005', 'cancelled_by_venue') $$,
  'P0001', 'permission_denied',
  'staff with cancel_bookings but not refund cannot cancel a paid booking'
); -- 102
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.owner_set_booking_status(
       'f1000000-4444-4000-8000-000000000005', 'cancelled_by_venue') $$,
  'P0001', 'permission_denied',
  'staff without cancel_bookings cannot cancel a paid booking'
); -- 103
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-4444-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select is(
  (public.owner_set_booking_status(
    'f1000000-4444-4000-8000-000000000005',
    'cancelled_by_venue', 'ops refund test')->>'refund_paise')::bigint,
  50000::bigint,
  'owner cancellation records the refund amount'
); -- 104
select * from finish();
rollback;
