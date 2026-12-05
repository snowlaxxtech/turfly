-- DEVELOPMENT-ONLY seed. Run explicitly via `supabase db reset` or scripts/seed-dev.sql runner.
-- Never run against a production database. Seeds one approved venue + one staff owner account
-- so local dev has a bookable end-to-end flow. Requires a Supabase Auth user with id ${OWNER_USER_ID}.

ALTER DATABASE postgres SET app.seed_mode = 'dev';

DO $$
DECLARE
  v_owner UUID;
  v_venue UUID;
  v_court1 UUID;
  v_court2 UUID;
BEGIN
  -- The seed owner is created manually in the local auth studio first; we look them up by email.
  SELECT id INTO v_owner FROM auth.users WHERE email = 'owner@turfly.local';
  IF v_owner IS NULL THEN
    RAISE NOTICE 'Seed owner missing: create an auth user owner@turfly.local first. Skipping venue seed.';
    RETURN;
  END IF;

  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (v_owner, 'Seed Owner', '+919876500000')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.venues (
    owner_user_id, name, slug, status, tagline, about, locality, city, state, address,
    google_maps_url, starting_price_paise, cover_image, gallery_images, public_phone,
    public_email, sports, cancellation_hours, refund_percentage, rain_policy
  ) VALUES (
    v_owner, 'GamePoint Arena', 'gamepoint-arena', 'approved',
    'Premium 5-a-side and 7-a-side football & box cricket turf with stadium lighting.',
    'FIFA-grade 50mm monofilament artificial turf, 200 LUX LED floodlights, dugouts and clean locker rooms.',
    'Velachery', 'Chennai', 'Tamil Nadu', 'Plot 42, Bypass Road, Velachery 600042',
    'https://maps.google.com/?q=Velachery+Chennai', 80000,
    'https://images.unsplash.com/photo-1529900244934-985fed5ba998?auto=format&fit=crop&w=1200&q=80',
    ARRAY['https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=800&q=80'],
    '+91 98765 43210', 'contact@gamepointarena.in',
    ARRAY['football-5','football-7','box-cricket'], 4, 100,
    'Full refund if the match is called off because of rain before the session starts.'
  )
  RETURNING id INTO v_venue;

  INSERT INTO public.courts (venue_id, name, supported_sports, default_duration_minutes, buffer_minutes)
  VALUES (v_venue, 'Court 1 (5-a-side)', ARRAY['football-5','box-cricket'], 60, 0)
  RETURNING id INTO v_court1;
  INSERT INTO public.courts (venue_id, name, supported_sports, default_duration_minutes, buffer_minutes)
  VALUES (v_venue, 'Court 2 (7-a-side)', ARRAY['football-7','cricket'], 60, 0)
  RETURNING id INTO v_court2;

  INSERT INTO public.operating_hours (venue_id, court_id, weekday, open_time, close_time)
  SELECT v_venue, NULL, g, '06:00', '23:00' FROM generate_series(0, 6) g;

  INSERT INTO public.price_rules (venue_id, court_id, name, rule_type, start_time, end_time, price_per_hour_paise, priority)
  VALUES (v_venue, NULL, 'Evening Prime Time (6 PM - 11 PM)', 'peak_hours', '18:00', '23:00', 100000, 10);
  INSERT INTO public.price_rules (venue_id, court_id, name, rule_type, price_per_hour_paise, priority)
  VALUES (v_venue, NULL, 'Standard Rate', 'default', 80000, 0);

  INSERT INTO public.venue_members (venue_id, user_id, role) VALUES (v_venue, v_owner, 'owner');
  INSERT INTO public.subscriptions (venue_id, plan, status) VALUES (v_venue, 'starter', 'trialing');

  RAISE NOTICE 'Seeded venue % (%)', v_venue, 'gamepoint-arena';
END;
$$;
