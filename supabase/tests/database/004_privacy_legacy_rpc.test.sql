-- Privacy and legacy-RPC hardening tests (20260311).
-- Run with `supabase test db`.
begin;
select plan(13);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users
  (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
   raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-1111-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'privacy-owner@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-1111-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'privacy-manager@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-1111-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'privacy-coowner@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-1111-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'privacy-admin@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-1111-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'privacy-staff@test.local', crypt('x', gen_salt('bf')), now(), '{}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name) values
  ('aaaaaaaa-1111-4000-8000-000000000001', 'Privacy Owner'),
  ('aaaaaaaa-1111-4000-8000-000000000002', 'Privacy Manager'),
  ('aaaaaaaa-1111-4000-8000-000000000003', 'Privacy Co-owner'),
  ('aaaaaaaa-1111-4000-8000-000000000004', 'Privacy Admin'),
  ('aaaaaaaa-1111-4000-8000-000000000005', 'Privacy Staff')
on conflict (id) do nothing;

insert into public.platform_roles (user_id, role)
values ('aaaaaaaa-1111-4000-8000-000000000004', 'platform_admin')
on conflict do nothing;

insert into public.venues
  (id, owner_user_id, name, slug, status, locality, city, state, address,
   starting_price_paise, public_phone, cover_image, sports, timezone)
values
  ('11111111-1111-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000001',
   'Privacy Arena', 'privacy-arena', 'draft', 'Adyar', 'Chennai', 'TN', '11 Privacy Road',
   80000, '+919000000021', 'https://example.com/privacy.jpg', array['football-5'], 'Asia/Kolkata')
on conflict (id) do nothing;

insert into public.venue_members (venue_id, user_id, role) values
  ('11111111-1111-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000001', 'owner'),
  ('11111111-1111-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000002', 'manager'),
  ('11111111-1111-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000003', 'owner'),
  ('11111111-1111-4000-8000-000000000001', 'aaaaaaaa-1111-4000-8000-000000000005', 'staff')
on conflict do nothing;

insert into public.owner_accounts (user_id, business_name, status)
values ('aaaaaaaa-1111-4000-8000-000000000001', 'Privacy Business', 'active')
on conflict (user_id) do update set status = 'active';

-- ---------------------------------------------------------------------------
-- 1. business_members_public is not exposed to clients
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select count(*) from public.business_members_public $$,
  '42501', null,
  'anon cannot select business_members_public'
); -- 1
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-1111-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ select count(*) from public.business_members_public $$,
  '42501', null,
  'authenticated cannot select business_members_public'
); -- 2
reset role;

select is(
  has_table_privilege('service_role', 'public.business_members_public', 'SELECT'),
  true,
  'service_role can still select business_members_public'
); -- 3

-- ---------------------------------------------------------------------------
-- 2. Legacy booking RPCs are not client-callable
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select public.reserve_slot(
       '11111111-1111-4000-8000-000000000001'::uuid,
       '22222222-1111-4000-8000-000000000001'::uuid,
       'football-5', now(), now() + interval '1 hour',
       'Guest', '+919000000099', 80000, 'pay_at_venue'::public.payment_method) $$,
  '42501', null,
  'anon cannot execute reserve_slot'
); -- 4
select throws_ok(
  $$ select public.check_booking_status('TRF-TEST') $$,
  '42501', null,
  'anon cannot execute check_booking_status'
); -- 5
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-1111-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ select public.reserve_slot(
       '11111111-1111-4000-8000-000000000001'::uuid,
       '22222222-1111-4000-8000-000000000001'::uuid,
       'football-5', now(), now() + interval '1 hour',
       'Guest', '+919000000099', 80000, 'pay_at_venue'::public.payment_method) $$,
  '42501', null,
  'authenticated cannot execute reserve_slot'
); -- 6
select throws_ok(
  $$ select public.check_booking_status('TRF-TEST') $$,
  '42501', null,
  'authenticated cannot execute check_booking_status'
); -- 7
reset role;

select is(
  has_function_privilege('service_role', 'public.check_booking_status(text)', 'EXECUTE'),
  true,
  'service_role can still execute check_booking_status'
); -- 8

-- ---------------------------------------------------------------------------
-- 3. Owner account status self-change
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-1111-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ update public.owner_accounts set status = 'suspended'
     where user_id = 'aaaaaaaa-1111-4000-8000-000000000001' $$,
  'P0001', 'owner_status_requires_admin',
  'owner cannot change their own account status'
); -- 9
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-1111-4000-8000-000000000004', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.owner_accounts set status = 'suspended'
where user_id = 'aaaaaaaa-1111-4000-8000-000000000001';
select is(
  (select status from public.owner_accounts
    where user_id = 'aaaaaaaa-1111-4000-8000-000000000001'),
  'suspended',
  'platform admin can change owner account status'
); -- 10
reset role;

-- ---------------------------------------------------------------------------
-- 4. Venue member deletion scoping
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-1111-4000-8000-000000000002', 'role', 'authenticated')::text, true);
set local role authenticated;
delete from public.venue_members
where venue_id = '11111111-1111-4000-8000-000000000001'
  and user_id = 'aaaaaaaa-1111-4000-8000-000000000003';
select is(
  (select count(*) from public.venue_members
    where venue_id = '11111111-1111-4000-8000-000000000001'
      and user_id = 'aaaaaaaa-1111-4000-8000-000000000003'),
  1::bigint,
  'manager cannot delete a co-owner'
); -- 11

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-1111-4000-8000-000000000001', 'role', 'authenticated')::text, true);
delete from public.venue_members
where venue_id = '11111111-1111-4000-8000-000000000001'
  and user_id = 'aaaaaaaa-1111-4000-8000-000000000003';
select is(
  (select count(*) from public.venue_members
    where venue_id = '11111111-1111-4000-8000-000000000001'
      and user_id = 'aaaaaaaa-1111-4000-8000-000000000003'),
  0::bigint,
  'owner can delete a co-owner'
); -- 12

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-1111-4000-8000-000000000002', 'role', 'authenticated')::text, true);
delete from public.venue_members
where venue_id = '11111111-1111-4000-8000-000000000001'
  and user_id = 'aaaaaaaa-1111-4000-8000-000000000005';
select is(
  (select count(*) from public.venue_members
    where venue_id = '11111111-1111-4000-8000-000000000001'
      and user_id = 'aaaaaaaa-1111-4000-8000-000000000005'),
  0::bigint,
  'manager can still delete operational staff'
); -- 13
reset role;

select * from finish();
rollback;
