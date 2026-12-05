-- Booking integrity tests (run with `supabase test db`).
begin;
select plan(6);

create or replace function tests_make_user(p_email text) returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (v_id, 'authenticated', 'authenticated', p_email, crypt('password123', gen_salt('bf')), now(), '{}', '{}', now(), now())
  on conflict (email) do update set updated_at = now()
  returning id into v_id;
  return v_id;
end $$;

select tests_make_user('booking-owner@test.local') as owner \gset

insert into public.profiles (id, full_name) values (:'owner', 'Booking Owner') on conflict do nothing;
insert into public.venues (id, owner_user_id, name, slug, status, locality, city, state, address, starting_price_paise, public_phone, cover_image, timezone)
values ('33333333-3333-3333-3333-333333333333', :'owner', 'Bookable Arena', 'bookable-arena', 'approved', 'Adyar', 'Chennai', 'TN', '3 Test Road', 80000, '+91 9000000003', 'https://example.com/c.jpg', 'Asia/Kolkata')
on conflict (slug) do nothing;
insert into public.venue_members (venue_id, user_id, role) values ('33333333-3333-3333-3333-333333333333', :'owner', 'owner') on conflict do nothing;
insert into public.subscriptions (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
values ('33333333-3333-3333-3333-333333333333', 'starter', 'active', 99900, now(), now() + interval '1 month')
on conflict (venue_id) do update set status = 'active';
insert into public.courts (id, venue_id, name, supported_sports, default_duration_minutes)
values ('44444444-4444-4444-4444-444444444444', '33333333-3333-3333-3333-333333333333', 'Court 1', array['football-5'], 60)
on conflict do nothing;
insert into public.operating_hours (venue_id, weekday, open_time, close_time)
select '33333333-3333-3333-3333-333333333333', g, '06:00', '23:00' from generate_series(0, 6) g;
insert into public.price_rules (venue_id, name, rule_type, price_per_hour_paise, priority)
values ('33333333-3333-3333-3333-333333333333', 'Base', 'default', 80000, 0);

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;

-- First hold succeeds.
select lives_ok(
  $$ select public.create_booking_hold('bookable-arena', '44444444-4444-4444-4444-444444444444', 'football-5', (now() + interval '2 days')::date, '18:00', 60) $$,
  'first hold succeeds'
);

-- Overlapping hold is rejected by the exclusion constraint / RPC.
select throws_ok(
  $$ select public.create_booking_hold('bookable-arena', '44444444-4444-4444-4444-444444444444', 'football-5', (now() + interval '2 days')::date, '18:00', 60) $$,
  NULL,
  NULL,
  'overlapping hold is rejected'
);
reset role;

-- Expired hold releases inventory.
update public.booking_holds set hold_expires_at = now() - interval '5 minutes';
select public.expire_stale_holds();
set local role anon;
select lives_ok(
  $$ select public.create_booking_hold('bookable-arena', '44444444-4444-4444-4444-444444444444', 'football-5', (now() + interval '2 days')::date, '18:00', 60) $$,
  'expired hold releases inventory'
);
reset role;

-- Price snapshot: change rule, then confirm from existing hold.
update public.price_rules set price_per_hour_paise = 120000 where venue_id = '33333333-3333-3333-3333-333333333333';
select id as hold_id from public.booking_holds order by created_at desc limit 1 \gset

set local role anon;
select lives_ok(
  format($$ select public.confirm_booking_from_hold(%L::uuid, 'Guest Player', '+919000000009', null, 10, null, 'pay_at_venue', 'marketplace', null) $$, :'hold_id'),
  'confirm from hold succeeds'
);
reset role;

select is(
  (select total_amount_paise from public.bookings where public_code like 'TRF-%' order by created_at desc limit 1),
  80000::bigint,
  'booking keeps the hold price snapshot after rule change'
);

-- Manual booking conflicts with the confirmed booking.
select set_config('request.jwt.claims', json_build_object('sub', :'owner', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  format($$ select public.create_manual_booking('33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444', 'football-5', (now() + interval '2 days')::date, '18:00', 60, 'Walk In', '9000000010', null, 'manual_walk_in') $$),
  NULL,
  NULL,
  'manual booking respects online inventory'
);
reset role;

select * from finish();
rollback;
