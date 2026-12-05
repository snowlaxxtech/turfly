-- Active-venue entitlement limit tests (20260313).
-- Run with `supabase test db`.
begin;
select plan(12);

-- ---------------------------------------------------------------------------
-- Fixtures: one owner, max_active_venues = 1
-- ---------------------------------------------------------------------------
insert into auth.users
  (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
   phone, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-3333-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'active-limit-owner@test.local', crypt('x', gen_salt('bf')), now(),
   '+919000000041', now(), '{}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name)
values ('aaaaaaaa-3333-4000-8000-000000000001', 'Active Limit Owner')
on conflict (id) do nothing;

insert into public.venues
  (id, owner_user_id, name, slug, status, locality, city, state, address,
   starting_price_paise, public_phone, cover_image, sports, timezone, created_at)
values
  ('f0000000-3333-4000-8000-000000000001', 'aaaaaaaa-3333-4000-8000-000000000001',
   'Oldest Public', 'active-limit-oldest', 'approved', 'Adyar', 'Chennai', 'TN', '41 Limit Road',
   80000, '+919000000041', 'https://example.com/limit-old.jpg', array['football-5'], 'Asia/Kolkata',
   now() - interval '10 days'),
  ('f0000000-3333-4000-8000-000000000002', 'aaaaaaaa-3333-4000-8000-000000000001',
   'Second Venue', 'active-limit-second', 'approved', 'Adyar', 'Chennai', 'TN', '42 Limit Road',
   80000, '+919000000042', 'https://example.com/limit-second.jpg', array['football-5'], 'Asia/Kolkata',
   now() - interval '5 days'),
  ('f0000000-3333-4000-8000-000000000003', 'aaaaaaaa-3333-4000-8000-000000000001',
   'Expired Venue', 'active-limit-expired', 'approved', 'Adyar', 'Chennai', 'TN', '43 Limit Road',
   80000, '+919000000043', 'https://example.com/limit-expired.jpg', array['football-5'], 'Asia/Kolkata',
   now() - interval '20 days'),
  ('f0000000-3333-4000-8000-000000000004', 'aaaaaaaa-3333-4000-8000-000000000001',
   'Unentitled Venue', 'active-limit-unentitled', 'approved', 'Adyar', 'Chennai', 'TN', '44 Limit Road',
   80000, '+919000000044', 'https://example.com/limit-unentitled.jpg', array['football-5'], 'Asia/Kolkata',
   now() - interval '15 days'),
  ('f0000000-3333-4000-8000-000000000005', 'aaaaaaaa-3333-4000-8000-000000000001',
   'Draft Venue', 'active-limit-draft', 'draft', 'Adyar', 'Chennai', 'TN', '45 Limit Road',
   80000, '+919000000045', 'https://example.com/limit-draft.jpg', array['football-5'], 'Asia/Kolkata',
   now() - interval '30 days')
on conflict (id) do nothing;

insert into public.venue_members (venue_id, user_id, role)
select id, 'aaaaaaaa-3333-4000-8000-000000000001', 'owner'
from public.venues
where id in (
  'f0000000-3333-4000-8000-000000000001',
  'f0000000-3333-4000-8000-000000000002',
  'f0000000-3333-4000-8000-000000000003',
  'f0000000-3333-4000-8000-000000000004',
  'f0000000-3333-4000-8000-000000000005'
)
on conflict do nothing;

insert into public.subscriptions (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
values
  ('f0000000-3333-4000-8000-000000000001', 'starter', 'active', 99900, now(), now() + interval '1 month'),
  ('f0000000-3333-4000-8000-000000000002', 'starter', 'active', 99900, now(), now() + interval '1 month'),
  ('f0000000-3333-4000-8000-000000000003', 'starter', 'expired', 99900, now() - interval '2 months', now() - interval '1 month')
on conflict (venue_id) do update set status = excluded.status;

insert into public.courts (id, venue_id, name, supported_sports, default_duration_minutes)
values
  ('f0000000-3333-4000-8000-0000000000a1', 'f0000000-3333-4000-8000-000000000001', 'Court Old', array['football-5'], 60),
  ('f0000000-3333-4000-8000-0000000000a2', 'f0000000-3333-4000-8000-000000000002', 'Court Second', array['football-5'], 60)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 1. Function gating
-- ---------------------------------------------------------------------------
select is(
  public.venue_is_public('f0000000-3333-4000-8000-000000000001'),
  true,
  'oldest approved + entitled venue is public'
); -- 1
select is(
  public.venue_is_public('f0000000-3333-4000-8000-000000000002'),
  false,
  'second approved + entitled venue above max_active_venues is not public'
); -- 2
select is(
  public.venue_is_public('f0000000-3333-4000-8000-000000000003'),
  false,
  'expired-subscription venue remains hidden'
); -- 3
select is(
  public.venue_is_public('f0000000-3333-4000-8000-000000000004'),
  false,
  'approved but unentitled venue remains hidden'
); -- 4
select is(
  public.venue_is_public('f0000000-3333-4000-8000-000000000005'),
  false,
  'draft venue remains hidden'
); -- 5

-- ---------------------------------------------------------------------------
-- 2. Public view / anon behavior
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select is(
  public.venue_is_public('f0000000-3333-4000-8000-000000000001'),
  true,
  'anon can evaluate venue_is_public for the oldest venue'
); -- 6
select is(
  (select count(*) from public.public_venues
    where id in ('f0000000-3333-4000-8000-000000000001',
                 'f0000000-3333-4000-8000-000000000002',
                 'f0000000-3333-4000-8000-000000000003',
                 'f0000000-3333-4000-8000-000000000004',
                 'f0000000-3333-4000-8000-000000000005')),
  1::bigint,
  'anon sees exactly one public venue for this owner'
); -- 7
select is(
  (select count(*) from public.public_venues
    where id = 'f0000000-3333-4000-8000-000000000001'),
  1::bigint,
  'anon sees the oldest venue'
); -- 8
select is(
  (select count(*) from public.public_venues
    where id = 'f0000000-3333-4000-8000-000000000002'),
  0::bigint,
  'anon cannot see the over-limit second venue'
); -- 9
select is(
  (select count(*) from public.public_venues
    where id in ('f0000000-3333-4000-8000-000000000003',
                 'f0000000-3333-4000-8000-000000000004',
                 'f0000000-3333-4000-8000-000000000005')),
  0::bigint,
  'expired, unentitled and draft venues stay hidden from anon'
); -- 10
reset role;

-- ---------------------------------------------------------------------------
-- 3. Function hardening
-- ---------------------------------------------------------------------------
select is(
  (select prosecdef from pg_proc where oid = 'public.venue_is_public(uuid)'::regprocedure),
  true,
  'venue_is_public is SECURITY DEFINER'
); -- 11
select is(
  (select 'search_path=public' = any(proconfig)
    from pg_proc where oid = 'public.venue_is_public(uuid)'::regprocedure),
  true,
  'venue_is_public has a fixed search_path'
); -- 12

select * from finish();
rollback;
