-- Public venue-domain projection tests (20260312).
-- Run with `supabase test db`.
begin;
select plan(13);

-- ---------------------------------------------------------------------------
-- Fixtures: one public venue, one draft, one expired-subscription venue
-- ---------------------------------------------------------------------------
insert into auth.users
  (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
   phone, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-2222-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'domains-owner@test.local', crypt('x', gen_salt('bf')), now(),
   '+919000000031', now(), '{}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name)
values ('aaaaaaaa-2222-4000-8000-000000000001', 'Domains Owner')
on conflict (id) do nothing;

insert into public.venues
  (id, owner_user_id, name, slug, status, locality, city, state, address,
   starting_price_paise, public_phone, cover_image, sports, timezone)
values
  ('d0000000-2222-4000-8000-00000000000a', 'aaaaaaaa-2222-4000-8000-000000000001',
   'Domains Public', 'domains-public', 'approved', 'Adyar', 'Chennai', 'TN', '31 Domain Road',
   80000, '+919000000031', 'https://example.com/domains-a.jpg', array['football-5'], 'Asia/Kolkata'),
  ('d0000000-2222-4000-8000-00000000000b', 'aaaaaaaa-2222-4000-8000-000000000001',
   'Domains Draft', 'domains-draft', 'draft', 'Adyar', 'Chennai', 'TN', '32 Domain Road',
   80000, '+919000000032', 'https://example.com/domains-b.jpg', array['football-5'], 'Asia/Kolkata'),
  ('d0000000-2222-4000-8000-00000000000c', 'aaaaaaaa-2222-4000-8000-000000000001',
   'Domains Expired', 'domains-expired', 'approved', 'Adyar', 'Chennai', 'TN', '33 Domain Road',
   80000, '+919000000033', 'https://example.com/domains-c.jpg', array['football-5'], 'Asia/Kolkata')
on conflict (id) do nothing;

insert into public.venue_members (venue_id, user_id, role) values
  ('d0000000-2222-4000-8000-00000000000a', 'aaaaaaaa-2222-4000-8000-000000000001', 'owner'),
  ('d0000000-2222-4000-8000-00000000000b', 'aaaaaaaa-2222-4000-8000-000000000001', 'owner'),
  ('d0000000-2222-4000-8000-00000000000c', 'aaaaaaaa-2222-4000-8000-000000000001', 'owner')
on conflict do nothing;

insert into public.subscriptions (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
values
  ('d0000000-2222-4000-8000-00000000000a', 'starter', 'active', 99900, now(), now() + interval '1 month'),
  ('d0000000-2222-4000-8000-00000000000c', 'starter', 'expired', 99900, now() - interval '2 months', now() - interval '1 month')
on conflict (venue_id) do update set status = excluded.status;

insert into public.courts (id, venue_id, name, supported_sports, default_duration_minutes)
values ('d0000000-2222-4000-8000-0000000000a1', 'd0000000-2222-4000-8000-00000000000a',
        'Domains Court', array['football-5'], 60)
on conflict (id) do nothing;

insert into public.venue_domains (id, venue_id, domain, verification_token, status, created_by, verified_at)
values
  ('e0000000-2222-4000-8000-000000000001', 'd0000000-2222-4000-8000-00000000000a',
   'public-a.example.com', 'token-public-a', 'verified', 'aaaaaaaa-2222-4000-8000-000000000001', now()),
  ('e0000000-2222-4000-8000-000000000002', 'd0000000-2222-4000-8000-00000000000a',
   'Mixed-Case.Example.COM', 'token-public-mixed', 'verified', 'aaaaaaaa-2222-4000-8000-000000000001', now()),
  ('e0000000-2222-4000-8000-000000000003', 'd0000000-2222-4000-8000-00000000000a',
   'pending-a.example.com', 'token-pending', 'pending', 'aaaaaaaa-2222-4000-8000-000000000001', null),
  ('e0000000-2222-4000-8000-000000000004', 'd0000000-2222-4000-8000-00000000000b',
   'draft-b.example.com', 'token-draft', 'verified', 'aaaaaaaa-2222-4000-8000-000000000001', now()),
  ('e0000000-2222-4000-8000-000000000005', 'd0000000-2222-4000-8000-00000000000c',
   'expired-c.example.com', 'token-expired', 'verified', 'aaaaaaaa-2222-4000-8000-000000000001', now())
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 1. Client execution and public-only projection
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select is(
  (select count(*) from public.public_venue_domains()),
  2::bigint,
  'anon sees only verified domains of public venues'
); -- 1
select is(
  (select count(*) from public.public_venue_domains()
    where venue_id = 'd0000000-2222-4000-8000-00000000000a'
      and domain = 'public-a.example.com'),
  1::bigint,
  'anon sees the verified public-venue domain'
); -- 2
select is(
  (select count(*) from public.public_venue_domains()
    where domain = 'mixed-case.example.com'),
  1::bigint,
  'domain hostnames are lower-cased'
); -- 3
select is(
  (select count(*) from public.public_venue_domains()
    where venue_id = 'd0000000-2222-4000-8000-00000000000b'),
  0::bigint,
  'draft venue verified domains are excluded'
); -- 4
select is(
  (select count(*) from public.public_venue_domains()
    where venue_id = 'd0000000-2222-4000-8000-00000000000c'),
  0::bigint,
  'expired-subscription venue domains are excluded'
); -- 5
select is(
  (select count(*) from public.public_venue_domains()
    where domain = 'pending-a.example.com'),
  0::bigint,
  'pending domains are excluded'
); -- 6
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-2222-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  (select count(*) from public.public_venue_domains()),
  2::bigint,
  'authenticated sees the same verified public projection'
); -- 7
reset role;

-- ---------------------------------------------------------------------------
-- 2. Shape and privacy
-- ---------------------------------------------------------------------------
select is(
  (select pg_get_function_result('public.public_venue_domains()'::regprocedure)),
  'TABLE(venue_id uuid, domain text)',
  'RPC returns only venue_id and domain'
); -- 8
select is(
  (select pg_get_function_result('public.public_venue_domains()'::regprocedure) like '%token%'),
  false,
  'RPC result shape exposes no verification token'
); -- 9
select is(
  (select count(*) from public.public_venue_domains()
    where (venue_id::text || '|' || domain) like '%token-%'),
  0::bigint,
  'RPC rows contain no verification-token values'
); -- 10
select is(
  (select prosecdef from pg_proc where oid = 'public.public_venue_domains()'::regprocedure),
  true,
  'RPC is SECURITY DEFINER'
); -- 11
select is(
  (select 'search_path=public' = any(proconfig)
    from pg_proc where oid = 'public.public_venue_domains()'::regprocedure),
  true,
  'RPC has a fixed search_path'
); -- 12

-- ---------------------------------------------------------------------------
-- 3. The underlying table remains private
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select count(*) from public.venue_domains $$,
  '42501', null,
  'anon cannot read the private venue_domains table'
); -- 13
reset role;

select * from finish();
rollback;
