-- Notifications, review-request and launch-security adversarial tests.
-- Run with `supabase test db` (pgTAP must be available).
--
-- Covers:
--   * cross-tenant isolation for anon/customer/staff/owner/admin
--   * notification recipient fan-out, dedupe, opt-out and PII-free metadata
--   * review eligibility, cooldown, suppression/opt-out and table privacy
--   * review field protection (grants + trigger) and public column grants
--   * phone-status privacy, trial RPC and tenant write role scoping
--   * publication gating, hold expiry and price snapshot immutability
--   * Realtime publication membership and replica identity
--
-- Fixed UUIDs keep the file runnable outside psql (no \gset meta-commands).

begin;
select plan(71);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users
  (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
   phone, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'notif-owner-a@test.local', crypt('x', gen_salt('bf')), now(), '+919000000001', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'notif-owner-b@test.local', crypt('x', gen_salt('bf')), now(), '+919000000002', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'notif-staff-a@test.local', crypt('x', gen_salt('bf')), now(), '+919000000003', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'notif-manager-a@test.local', crypt('x', gen_salt('bf')), now(), '+919000000004', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-0000-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'notif-customer@test.local', crypt('x', gen_salt('bf')), now(), '+919000000005', now(), '{}', '{}', now(), now()),
  ('aaaaaaaa-0000-4000-8000-000000000006', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'notif-admin@test.local', crypt('x', gen_salt('bf')), now(), '+919000000006', now(), '{}', '{}', now(), now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Owner A'),
  ('aaaaaaaa-0000-4000-8000-000000000002', 'Owner B'),
  ('aaaaaaaa-0000-4000-8000-000000000003', 'Staff A'),
  ('aaaaaaaa-0000-4000-8000-000000000004', 'Manager A'),
  ('aaaaaaaa-0000-4000-8000-000000000005', 'Customer'),
  ('aaaaaaaa-0000-4000-8000-000000000006', 'Platform Admin')
on conflict (id) do nothing;

insert into public.platform_roles (user_id, role)
values ('aaaaaaaa-0000-4000-8000-000000000006', 'platform_admin')
on conflict do nothing;

insert into public.venues
  (id, owner_user_id, name, slug, status, locality, city, state, address,
   starting_price_paise, public_phone, cover_image, sports, timezone)
values
  ('11111111-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Notification Arena A', 'notif-venue-a', 'approved', 'Adyar', 'Chennai', 'TN', '1 Notify Road',
   80000, '+919000000011', 'https://example.com/notify-a.jpg', array['football-5'], 'Asia/Kolkata'),
  ('22222222-0000-4000-8000-00000000000b', 'aaaaaaaa-0000-4000-8000-000000000002',
   'Notification Arena B', 'notif-venue-b', 'approved', 'Velachery', 'Chennai', 'TN', '2 Notify Road',
   80000, '+919000000012', 'https://example.com/notify-b.jpg', array['football-5'], 'Asia/Kolkata'),
  ('33333333-0000-4000-8000-00000000000c', 'aaaaaaaa-0000-4000-8000-000000000001',
   'Trial Arena C', 'notif-venue-c', 'draft', 'Adyar', 'Chennai', 'TN', '3 Notify Road',
   80000, '+919000000013', 'https://example.com/notify-c.jpg', array['football-5'], 'Asia/Kolkata')
on conflict (id) do nothing;

insert into public.venue_members (venue_id, user_id, role) values
  ('11111111-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000001', 'owner'),
  ('11111111-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000003', 'staff'),
  ('11111111-0000-4000-8000-00000000000a', 'aaaaaaaa-0000-4000-8000-000000000004', 'manager'),
  ('22222222-0000-4000-8000-00000000000b', 'aaaaaaaa-0000-4000-8000-000000000002', 'owner'),
  ('33333333-0000-4000-8000-00000000000c', 'aaaaaaaa-0000-4000-8000-000000000001', 'owner')
on conflict do nothing;

insert into public.subscriptions (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
values
  ('11111111-0000-4000-8000-00000000000a', 'starter', 'active', 99900, now(), now() + interval '1 month'),
  ('22222222-0000-4000-8000-00000000000b', 'starter', 'active', 99900, now(), now() + interval '1 month')
on conflict (venue_id) do update set status = 'active';

insert into public.courts (id, venue_id, name, supported_sports, default_duration_minutes) values
  ('11111111-0000-4000-8000-0000000000a1', '11111111-0000-4000-8000-00000000000a', 'Court A', array['football-5'], 60),
  ('22222222-0000-4000-8000-0000000000b1', '22222222-0000-4000-8000-00000000000b', 'Court B', array['football-5'], 60)
on conflict (id) do nothing;

insert into public.operating_hours (venue_id, weekday, open_time, close_time)
select '11111111-0000-4000-8000-00000000000a', g, '06:00', '23:00' from generate_series(0, 6) g;

insert into public.price_rules (venue_id, name, rule_type, price_per_hour_paise, priority)
values ('11111111-0000-4000-8000-00000000000a', 'Base', 'default', 80000, 0);

insert into public.review_settings
  (venue_id, enabled, google_review_url, delay_hours, window_days, cooldown_days, default_language)
values
  ('11111111-0000-4000-8000-00000000000a', true, 'https://g.page/r/turfly-test/review', 0, 30, 60, 'en');

insert into public.bookings
  (id, public_code, venue_id, court_id, sport_slug, starts_at, ends_at, customer_name, customer_phone,
   customer_email, special_requests, amount_paise, total_amount_paise, status, payment_status,
   payment_method, booking_source)
values
  ('40000000-0000-4000-8000-000000000001', 'REV-B1', '11111111-0000-4000-8000-00000000000a',
   '11111111-0000-4000-8000-0000000000a1', 'football-5', now() - interval '3 days', now() - interval '3 days' + interval '1 hour',
   'Priya Sharma', '+91 98765 43210', 'priya@example.com', 'Call 9876543210', 80000, 80000, 'completed', 'paid', 'pay_at_venue', 'marketplace'),
  ('40000000-0000-4000-8000-000000000002', 'REV-B2', '11111111-0000-4000-8000-00000000000a',
   '11111111-0000-4000-8000-0000000000a1', 'football-5', now() - interval '2 days', now() - interval '2 days' + interval '1 hour',
   'Rahul Verma', '+919876543211', null, null, 80000, 80000, 'completed', 'paid', 'pay_at_venue', 'marketplace'),
  ('40000000-0000-4000-8000-000000000003', 'REV-B3', '11111111-0000-4000-8000-00000000000a',
   '11111111-0000-4000-8000-0000000000a1', 'football-5', now() - interval '4 days', now() - interval '4 days' + interval '1 hour',
   'Rahul Verma', '+919876543211', null, null, 80000, 80000, 'completed', 'paid', 'pay_at_venue', 'marketplace'),
  ('40000000-0000-4000-8000-000000000004', 'REV-B4', '11111111-0000-4000-8000-00000000000a',
   '11111111-0000-4000-8000-0000000000a1', 'football-5', now() - interval '5 days', now() - interval '5 days' + interval '1 hour',
   'Do Not Contact', '+919876543212', null, null, 80000, 80000, 'completed', 'paid', 'pay_at_venue', 'marketplace'),
  ('40000000-0000-4000-8000-000000000005', 'REV-B5', '11111111-0000-4000-8000-00000000000a',
   '11111111-0000-4000-8000-0000000000a1', 'football-5', now() - interval '6 days', now() - interval '6 days' + interval '1 hour',
   'Priya Sharma', '+919876543210', null, null, 80000, 80000, 'completed', 'paid', 'pay_at_venue', 'marketplace')
on conflict (id) do nothing;

insert into public.reviews (id, venue_id, booking_id, customer_id, customer_name, rating, comment, sport_slug, verified_booking, is_public)
values ('50000000-0000-4000-8000-000000000001', '11111111-0000-4000-8000-00000000000a',
        '40000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000005',
        'Priya Sharma', 5, 'Great turf', 'football-5', true, true)
on conflict (id) do nothing;

insert into public.review_suppressions (id, venue_id, phone_normalized, reason, created_by)
values ('60000000-0000-4000-8000-000000000001', '11111111-0000-4000-8000-00000000000a',
        '+919876543212', 'owner_request', 'aaaaaaaa-0000-4000-8000-000000000001')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 1. Review eligibility: role gate, opt-out, suppression, cooldown
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  (select count(*) from public.review_eligible_players('11111111-0000-4000-8000-00000000000a')),
  4::bigint,
  'owner sees the four eligible players for the venue'
); -- 1

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select * from public.review_eligible_players('11111111-0000-4000-8000-00000000000a') $$,
  'P0001', 'not_authorized',
  'staff cannot read review eligibility or phones'
); -- 2

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select * from public.review_eligible_players('11111111-0000-4000-8000-00000000000a') $$,
  'P0001', 'not_authorized',
  'another tenant owner cannot read review eligibility'
); -- 3
reset role;

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select * from public.review_eligible_players('11111111-0000-4000-8000-00000000000a') $$,
  '42501', null,
  'anon cannot execute review eligibility'
); -- 4
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select lives_ok(
  $$ select public.record_review_link_opened('40000000-0000-4000-8000-000000000002', 'Hi Rahul', 'wa_me') $$,
  'owner records a review link opening for an eligible booking'
); -- 5
select throws_ok(
  $$ select public.record_review_link_opened('40000000-0000-4000-8000-000000000002', 'Hi Rahul', 'wa_me') $$,
  'P0001', 'review_not_eligible',
  'review request is de-duplicated per booking'
); -- 6
select is(
  (select count(*) from public.review_eligible_players('11111111-0000-4000-8000-00000000000a')
    where booking_id = '40000000-0000-4000-8000-000000000003'),
  0::bigint,
  'cooldown excludes another booking for the same phone'
); -- 7
select is(
  (select count(*) from public.review_eligible_players('11111111-0000-4000-8000-00000000000a')
    where booking_id = '40000000-0000-4000-8000-000000000004'),
  0::bigint,
  'venue suppression excludes the phone'
); -- 8
select lives_ok(
  $$ select public.record_review_request_status('40000000-0000-4000-8000-000000000001', 'opted_out', 'asked to stop') $$,
  'owner can record an opt-out'
); -- 9
select is(
  (select count(*) from public.review_eligible_players('11111111-0000-4000-8000-00000000000a')
    where booking_id = '40000000-0000-4000-8000-000000000005'),
  0::bigint,
  'opt-out suppresses future requests for the same phone'
); -- 10
reset role;
select is(
  (select count(*) from public.review_suppressions
    where venue_id = '11111111-0000-4000-8000-00000000000a'
      and phone_normalized = '+919876543210'),
  1::bigint,
  'opt-out writes a venue-scoped suppression row'
); -- 11

-- ---------------------------------------------------------------------------
-- 2. Review table privacy
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select is(
  (select count(*) from public.review_requests where venue_id = '11111111-0000-4000-8000-00000000000a'),
  0::bigint,
  'staff cannot read review requests'
); -- 12

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select is(
  (select count(*) from public.review_requests where venue_id = '11111111-0000-4000-8000-00000000000a'),
  0::bigint,
  'another tenant owner cannot read review requests'
); -- 13

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select is(
  (select count(*) from public.review_requests where venue_id = '11111111-0000-4000-8000-00000000000a'),
  2::bigint,
  'venue owner reads only their own review requests'
); -- 14
reset role;

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select count(*) from public.review_requests $$,
  '42501', null,
  'anon has no review-request table grant'
); -- 15
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ insert into public.review_requests (venue_id, booking_id, customer_name, customer_phone)
     values ('11111111-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000003', 'Fake', '+919876543299') $$,
  '42501', null,
  'clients cannot insert review requests directly'
); -- 16

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select is(
  (select count(*) from public.review_settings where venue_id = '11111111-0000-4000-8000-00000000000a'),
  0::bigint,
  'staff cannot read review settings'
); -- 17
reset role;

-- ---------------------------------------------------------------------------
-- 3. Review field protection
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.reviews set owner_reply = 'Thanks for playing!'
where id = '50000000-0000-4000-8000-000000000001';
select is(
  (select owner_reply from public.reviews where id = '50000000-0000-4000-8000-000000000001'),
  'Thanks for playing!',
  'owner may update owner_reply'
); -- 18

select throws_ok(
  $$ update public.reviews set rating = 1 where id = '50000000-0000-4000-8000-000000000001' $$,
  '42501', null,
  'owner cannot update rating (column grant)'
); -- 19

select throws_ok(
  $$ update public.reviews set comment = 'rewritten' where id = '50000000-0000-4000-8000-000000000001' $$,
  '42501', null,
  'owner cannot rewrite the comment (column grant)'
); -- 20

select throws_ok(
  $$ update public.reviews set is_public = false where id = '50000000-0000-4000-8000-000000000001' $$,
  'P0001', 'review_fields_immutable',
  'owner cannot hide a review (trigger)'
); -- 21
reset role;

select set_config('request.jwt.claims', '{}', true);
select throws_ok(
  $$ update public.reviews set rating = 1 where id = '50000000-0000-4000-8000-000000000001' $$,
  'P0001', 'review_fields_immutable',
  'review trigger blocks rating rewrites outside platform admin'
); -- 22

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000006', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.reviews set is_public = false
where id = '50000000-0000-4000-8000-000000000001';
select is(
  (select is_public from public.reviews where id = '50000000-0000-4000-8000-000000000001'),
  false,
  'platform admin may moderate review visibility'
); -- 23
reset role;

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select customer_id from public.reviews limit 1 $$,
  '42501', null,
  'anon cannot select review customer_id'
); -- 24
reset role;

-- ---------------------------------------------------------------------------
-- 4. Notifications: fan-out, opt-out, dedupe, PII, read isolation
-- ---------------------------------------------------------------------------
delete from public.notifications;

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
insert into public.notification_preferences (user_id, venue_id, event_type, in_app)
values ('aaaaaaaa-0000-4000-8000-000000000003', '11111111-0000-4000-8000-00000000000a',
        'booking.created', false);
select is(
  (select count(*) from public.notification_preferences
    where user_id = 'aaaaaaaa-0000-4000-8000-000000000003'
      and venue_id = '11111111-0000-4000-8000-00000000000a'
      and event_type = 'booking.created'
      and in_app = false),
  1::bigint,
  'staff can opt out for their own venue/event preference'
); -- 25
reset role;

insert into public.bookings
  (id, public_code, venue_id, court_id, sport_slug, starts_at, ends_at, customer_name, customer_phone,
   customer_email, special_requests, amount_paise, total_amount_paise, status, payment_status,
   payment_method, booking_source)
values
  ('40000000-0000-4000-8000-000000000006', 'REV-B6', '11111111-0000-4000-8000-00000000000a',
   '11111111-0000-4000-8000-0000000000a1', 'football-5', now() + interval '3 days', now() + interval '3 days' + interval '1 hour',
   'Priya Sharma', '+919876543210', 'secret@example.com', 'Call 9876543210', 80000, 80000, 'confirmed', 'pending', 'pay_at_venue', 'marketplace')
on conflict (id) do nothing;

select is(
  (select count(*) from public.notifications
    where metadata->>'booking_id' = '40000000-0000-4000-8000-000000000006'
      and event_type = 'booking.created'),
  2::bigint,
  'booking trigger fans out to owner and manager only'
); -- 26

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
select is(
  (select count(*) from public.notifications
    where metadata->>'booking_id' = '40000000-0000-4000-8000-000000000006'),
  0::bigint,
  'staff opt-out suppresses the in-app notification'
); -- 27

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select is(
  (select count(*) from public.notifications where venue_id = '11111111-0000-4000-8000-00000000000a'),
  0::bigint,
  'another tenant cannot read venue notifications'
); -- 28
reset role;

select is(
  public.enqueue_venue_notification('11111111-0000-4000-8000-00000000000a', 'booking.created',
    'Dedupe', 'Dedupe body', null, '{}'::jsonb, 'test-dedupe-key'),
  2,
  'internal fan-out inserts once per active recipient'
); -- 29

select is(
  public.enqueue_venue_notification('11111111-0000-4000-8000-00000000000a', 'booking.created',
    'Dedupe', 'Dedupe body', null, '{}'::jsonb, 'test-dedupe-key'),
  0,
  'internal fan-out is idempotent on the dedupe key'
); -- 30

select is(
  (select metadata::text like '%9876543210%' from public.notifications
    where metadata->>'booking_id' = '40000000-0000-4000-8000-000000000006' limit 1),
  false,
  'notification metadata contains no phone digits'
); -- 31

select is(
  (select metadata::text like '%customer_phone%' from public.notifications
    where metadata->>'booking_id' = '40000000-0000-4000-8000-000000000006' limit 1),
  false,
  'notification metadata has no customer_phone key'
); -- 32

select is(
  (select metadata::text like '%special_requests%' from public.notifications
    where metadata->>'booking_id' = '40000000-0000-4000-8000-000000000006' limit 1),
  false,
  'notification metadata excludes free-text special requests'
); -- 33

select is(
  (select body like '%9876543210%' from public.notifications
    where metadata->>'booking_id' = '40000000-0000-4000-8000-000000000006' limit 1),
  false,
  'notification body contains no phone number'
); -- 34

select is(
  (select metadata->>'customer_first_name' from public.notifications
    where metadata->>'booking_id' = '40000000-0000-4000-8000-000000000006' limit 1),
  'Priya',
  'notification metadata keeps only the customer first name'
); -- 35

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select count(*) from public.notifications $$,
  '42501', null,
  'anon cannot read notifications'
); -- 36
reset role;

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ update public.notifications set body = 'tampered'
     where recipient_user_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '42501', null,
  'recipient can only update read_at on notifications'
); -- 37

update public.notifications set read_at = now()
where id = (select id from public.notifications
            where recipient_user_id = 'aaaaaaaa-0000-4000-8000-000000000001'
            order by created_at limit 1);
select is(
  (select count(*) from public.notifications
    where recipient_user_id = 'aaaaaaaa-0000-4000-8000-000000000001'
      and read_at is not null),
  1::bigint,
  'recipient can mark an own notification read'
); -- 38

select is(
  ((public.mark_all_notifications_read())->>'marked_read')::int,
  1,
  'mark_all_notifications_read marks the remaining own unread row'
); -- 39

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select is(
  ((public.mark_all_notifications_read())->>'marked_read')::int,
  0,
  'mark_all_notifications_read cannot touch another user rows'
); -- 40
reset role;

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select public.mark_all_notifications_read() $$,
  '42501', null,
  'anon cannot execute mark_all_notifications_read'
); -- 41
reset role;

set local role authenticated;
select throws_ok(
  $$ select count(*) from public.notification_deliveries $$,
  '42501', null,
  'authenticated cannot read delivery attempts'
); -- 42
reset role;

-- ---------------------------------------------------------------------------
-- 5. Realtime publication
-- ---------------------------------------------------------------------------
select is(
  (select count(*) from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'),
  1::bigint,
  'notifications is in the supabase_realtime publication'
); -- 43

select is(
  (select relreplident::text from pg_class where oid = 'public.notifications'::regclass),
  'f',
  'notifications uses REPLICA IDENTITY FULL'
); -- 44

-- ---------------------------------------------------------------------------
-- 6. Phone-status privacy
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select is(
  public.owner_phone_status('aaaaaaaa-0000-4000-8000-000000000001')->>'phone',
  '+919000000001',
  'owner can read their own phone status'
); -- 45

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ select public.owner_phone_status('aaaaaaaa-0000-4000-8000-000000000001') $$,
  'P0001', 'not_authorized',
  'another user cannot read a phone status'
); -- 46

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000006', 'role', 'authenticated')::text, true);
select is(
  public.owner_phone_status('aaaaaaaa-0000-4000-8000-000000000001')->>'phone',
  '+919000000001',
  'platform admin can read a phone status'
); -- 47
reset role;

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select public.owner_phone_status('aaaaaaaa-0000-4000-8000-000000000001') $$,
  '42501', null,
  'anon cannot execute phone-status lookup'
); -- 48
reset role;

-- ---------------------------------------------------------------------------
-- 7. Trial RPC
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000002', 'role', 'authenticated')::text, true);
set local role authenticated;
select throws_ok(
  $$ select public.start_venue_trial('33333333-0000-4000-8000-00000000000c') $$,
  'P0001', 'not_authorized',
  'non-owner cannot start a venue trial'
); -- 49

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
select throws_ok(
  $$ insert into public.subscriptions (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
     values ('33333333-0000-4000-8000-00000000000c', 'starter', 'active', 99900, now(), now() + interval '1 month') $$,
  '42501', null,
  'clients cannot insert subscriptions directly'
); -- 50

create temp table trial_first as
  select public.start_venue_trial('33333333-0000-4000-8000-00000000000c') as r;
select is((select r->>'status' from trial_first), 'trialing', 'owner starts a trialing subscription'); -- 51
select is(((select r->>'existing' from trial_first))::boolean, false, 'first trial call reports a new row'); -- 52
select is((select r->>'plan' from trial_first), 'starter', 'trial uses the starter plan'); -- 53

create temp table trial_second as
  select public.start_venue_trial('33333333-0000-4000-8000-00000000000c') as r;
select is(((select r->>'existing' from trial_second))::boolean, true, 'second trial call is idempotent'); -- 54
select is(
  (select r->>'id' from trial_second),
  (select r->>'id' from trial_first),
  'second trial call returns the same subscription id'
); -- 55
reset role;

select is(
  (select count(*) from public.subscriptions where venue_id = '33333333-0000-4000-8000-00000000000c'),
  1::bigint,
  'trial creates exactly one subscription row'
); -- 56

-- ---------------------------------------------------------------------------
-- 8. Tenant write scoping
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000004', 'role', 'authenticated')::text, true);
set local role authenticated;
update public.courts set name = 'Court A Manager'
where id = '11111111-0000-4000-8000-0000000000a1';
select is(
  (select name from public.courts where id = '11111111-0000-4000-8000-0000000000a1'),
  'Court A Manager',
  'manager may update venue courts'
); -- 57

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000003', 'role', 'authenticated')::text, true);
update public.courts set name = 'Hacked Court'
where id = '11111111-0000-4000-8000-0000000000a1';
select is(
  (select name from public.courts where id = '11111111-0000-4000-8000-0000000000a1'),
  'Court A Manager',
  'staff cannot update venue courts'
); -- 58

update public.venues set name = 'Hacked Venue'
where id = '11111111-0000-4000-8000-00000000000a';
select is(
  (select name from public.venues where id = '11111111-0000-4000-8000-00000000000a'),
  'Notification Arena A',
  'staff cannot update venue settings'
); -- 59

select throws_ok(
  $$ insert into public.venue_members (venue_id, user_id, role)
     values ('11111111-0000-4000-8000-00000000000a',
             'aaaaaaaa-0000-4000-8000-000000000005', 'owner') $$,
  'P0001', 'owner_grant_forbidden',
  'staff cannot mint another owner'
); -- 60

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000004', 'role', 'authenticated')::text, true);
insert into public.venue_members (venue_id, user_id, role)
values ('11111111-0000-4000-8000-00000000000a',
        'aaaaaaaa-0000-4000-8000-000000000005', 'staff');
select is(
  (select count(*) from public.venue_members
    where venue_id = '11111111-0000-4000-8000-00000000000a'
      and user_id = 'aaaaaaaa-0000-4000-8000-000000000005'
      and role = 'staff'),
  1::bigint,
  'manager may add operational staff'
); -- 61
reset role;

-- ---------------------------------------------------------------------------
-- 9. Public column grants and publication gating
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select owner_user_id from public.venues where id = '11111111-0000-4000-8000-00000000000a' $$,
  '42501', null,
  'anon cannot select owner_user_id'
); -- 62

select is(
  (select count(*) from public.public_venues where id = '11111111-0000-4000-8000-00000000000a'),
  1::bigint,
  'approved + entitled venue is public'
); -- 63
reset role;

update public.subscriptions set status = 'expired'
where venue_id = '11111111-0000-4000-8000-00000000000a';
set local role anon;
select is(
  (select count(*) from public.public_venues where id = '11111111-0000-4000-8000-00000000000a'),
  0::bigint,
  'expired subscription removes the venue from public reads'
); -- 64
reset role;

update public.subscriptions set status = 'active'
where venue_id = '11111111-0000-4000-8000-00000000000a';

-- ---------------------------------------------------------------------------
-- 10. Hold expiry and price snapshot immutability
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select throws_ok(
  $$ select public.expire_stale_holds() $$,
  '42501', null,
  'anon cannot execute hold maintenance'
); -- 65

select lives_ok(
  format($$ select public.create_booking_hold('notif-venue-a',
    '11111111-0000-4000-8000-0000000000a1', 'football-5', %L::date, '10:00', 60) $$,
    (now() + interval '5 days')::date),
  'guest hold succeeds for a future slot'
); -- 66
reset role;

update public.booking_holds set hold_expires_at = now() - interval '1 minute'
where venue_id = '11111111-0000-4000-8000-00000000000a';

select set_config('request.jwt.claims',
  json_build_object('sub', 'aaaaaaaa-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
set local role authenticated;
select lives_ok(
  $$ select public.expire_stale_holds() $$,
  'authenticated owner can sweep expired holds'
); -- 67
reset role;

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select lives_ok(
  format($$ select public.create_booking_hold('notif-venue-a',
    '11111111-0000-4000-8000-0000000000a1', 'football-5', %L::date, '10:00', 60) $$,
    (now() + interval '5 days')::date),
  'expired hold releases inventory for the same slot'
); -- 68

select set_config('turfly.price_hold_id',
  (public.create_booking_hold('notif-venue-a',
    '11111111-0000-4000-8000-0000000000a1', 'football-5',
    (now() + interval '5 days')::date, '12:00', 60))->>'hold_id',
  true);
select ok(
  current_setting('turfly.price_hold_id', true) is not null,
  'price-snapshot hold is created'
); -- 69
reset role;

update public.price_rules set price_per_hour_paise = 120000
where venue_id = '11111111-0000-4000-8000-00000000000a';

select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
set local role anon;
select lives_ok(
  format($$ select public.confirm_booking_from_hold(
      %L::uuid, 'Price Guest', '+919000000099', null, 10, null,
      'pay_at_venue', 'marketplace', null) $$,
    current_setting('turfly.price_hold_id')),
  'confirming the hold succeeds after the rule change'
); -- 70
reset role;

select is(
  (select total_amount_paise from public.bookings
    where venue_id = '11111111-0000-4000-8000-00000000000a'
      and customer_phone = '+919000000099'
    order by created_at desc limit 1),
  80000::bigint,
  'booking keeps the hold price snapshot after the rule change'
); -- 71

select * from finish();
rollback;
