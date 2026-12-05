-- RLS + entitlement tests (run with `supabase test db`).
-- Requires the local Supabase stack with auth schema available.
begin;
select plan(7);

create or replace function tests_make_user(p_email text) returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_id, 'authenticated', 'authenticated', p_email, crypt('password123', gen_salt('bf')), now(), '{}', '{}', now(), now())
  on conflict (email) do update set updated_at = now()
  returning id into v_id;
  return v_id;
end $$;

select tests_make_user('owner-a@test.local') as owner_a \gset
select tests_make_user('owner-b@test.local') as owner_b \gset

insert into public.owner_accounts (user_id, business_name) values (:'owner_a', 'A Turf'), (:'owner_b', 'B Turf') on conflict do nothing;
insert into public.profiles (id, full_name) values (:'owner_a', 'Owner A'), (:'owner_b', 'Owner B') on conflict do nothing;

insert into public.venues (id, owner_user_id, name, slug, status, locality, city, state, address, starting_price_paise, public_phone, cover_image)
values
  ('11111111-1111-1111-1111-111111111111', :'owner_a', 'Draft Arena', 'draft-arena', 'draft', 'Adyar', 'Chennai', 'TN', '1 Test Road', 80000, '+91 9000000001', 'https://example.com/a.jpg'),
  ('22222222-2222-2222-2222-222222222222', :'owner_b', 'Approved Arena', 'approved-arena', 'approved', 'Velachery', 'Chennai', 'TN', '2 Test Road', 80000, '+91 9000000002', 'https://example.com/b.jpg')
on conflict (slug) do nothing;

insert into public.venue_members (venue_id, user_id, role) values
  ('11111111-1111-1111-1111-111111111111', :'owner_a', 'owner'),
  ('22222222-2222-2222-2222-222222222222', :'owner_b', 'owner')
on conflict do nothing;

insert into public.subscriptions (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
values ('22222222-2222-2222-2222-222222222222', 'starter', 'active', 99900, now(), now() + interval '1 month')
on conflict (venue_id) do update set status = 'active';

-- 1. Anonymous sees only the approved+entitled venue.
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select is((select count(*) from public.public_venues), 1::bigint, 'anon sees exactly one public venue');
select is((select count(*) from public.public_venues where slug = 'draft-arena'), 0::bigint, 'draft venue hidden');
reset role;

-- 2. Subscription lapse hides the approved venue immediately.
update public.subscriptions set status = 'expired' where venue_id = '22222222-2222-2222-2222-222222222222';
set local role anon;
select is((select count(*) from public.public_venues), 0::bigint, 'expired subscription hides public venue');
reset role;
update public.subscriptions set status = 'active' where venue_id = '22222222-2222-2222-2222-222222222222';

-- 3. Cross-tenant isolation for owners.
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', :'owner_a', 'role', 'authenticated')::text, true);
select is((select count(*) from public.venues where owner_user_id = :'owner_b'), 0::bigint, 'owner A cannot read owner B venues');
select is((select count(*) from public.bookings where venue_id = '22222222-2222-2222-2222-222222222222'), 0::bigint, 'owner A cannot read owner B bookings');

-- 4. Members cannot self-approve their own venue.
select throws_ok(
  $$ update public.venues set status = 'approved' where slug = 'draft-arena' $$,
  'P0001',
  'status_change_requires_admin',
  'member self-approval is rejected'
);
reset role;

-- 5. Court plan limit only applies to approved venues (drafts unlimited).
insert into public.courts (venue_id, name, supported_sports) values
  ('11111111-1111-1111-1111-111111111111', 'Draft Court 1', array['football-5']),
  ('11111111-1111-1111-1111-111111111111', 'Draft Court 2', array['football-5']),
  ('11111111-1111-1111-1111-111111111111', 'Draft Court 3', array['football-5']),
  ('11111111-1111-1111-1111-111111111111', 'Draft Court 4', array['football-5']);
select is((select count(*) from public.courts where venue_id = '11111111-1111-1111-1111-111111111111'), 4::bigint, 'drafts may exceed court limit');

select * from finish();
rollback;
