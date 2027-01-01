-- Fix walk-in and manual owner bookings in public.create_manual_booking:
-- 1. Replace broken naive TIME comparisons with minute-based cross-midnight
--    window checks (matching create_booking_hold) and honor special_hours overrides.
-- 2. Respect combined/parent-child court exclusion locks via related_conflict_court_ids.
-- 3. Guard empty supported_sports arrays safely on legacy courts while enforcing
--    venue membership and manage_bookings permission.

CREATE OR REPLACE FUNCTION public.create_manual_booking(
  p_venue_id UUID,
  p_court_id UUID,
  p_sport_slug TEXT,
  p_date DATE,
  p_start_time TIME,
  p_duration_minutes INT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_notes TEXT DEFAULT NULL,
  p_source TEXT DEFAULT 'manual_phone'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_venue RECORD;
  v_court RECORD;
  v_hours RECORD;
  v_special RECORD;
  v_has_special BOOLEAN := FALSE;
  v_weekday INT;
  v_open_time TIME;
  v_close_time TIME;
  v_open_min INT;
  v_close_min INT;
  v_start_min INT;
  v_cross_midnight BOOLEAN := FALSE;
  v_effective_date DATE;
  v_ts_start TIMESTAMPTZ;
  v_ts_end TIMESTAMPTZ;
  v_price RECORD;
  v_code TEXT;
  v_booking_id UUID;
  v_conflict BOOLEAN;
  v_related_courts UUID[];
  v_lock_court UUID;
  v_attempts INT := 0;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.has_venue_membership(p_venue_id, v_caller) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF NOT public.has_venue_permission(p_venue_id, 'manage_bookings') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;
  IF p_duration_minutes IS NULL OR p_duration_minutes < 15 OR p_duration_minutes > 300 THEN
    RAISE EXCEPTION 'invalid_time_window';
  END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = p_venue_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'venue_not_found'; END IF;

  SELECT * INTO v_court FROM public.courts
  WHERE id = p_court_id AND venue_id = p_venue_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'court_not_found'; END IF;

  IF COALESCE(cardinality(v_court.supported_sports), 0) > 0
     AND NOT (v_court.supported_sports @> ARRAY[p_sport_slug]) THEN
    RAISE EXCEPTION 'sport_not_supported';
  END IF;

  -- Check date-specific special_hours override first (court-specific beats venue-wide).
  SELECT * INTO v_special FROM public.special_hours
  WHERE venue_id = p_venue_id
    AND date = p_date
    AND (court_id = p_court_id OR court_id IS NULL)
  ORDER BY court_id NULLS LAST
  LIMIT 1;
  v_has_special := FOUND;

  IF v_has_special AND COALESCE(v_special.is_closed, FALSE) THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  v_weekday := EXTRACT(DOW FROM p_date)::INT;
  SELECT * INTO v_hours FROM public.operating_hours
  WHERE venue_id = p_venue_id
    AND (court_id = p_court_id OR court_id IS NULL)
    AND weekday = v_weekday
  ORDER BY court_id NULLS LAST
  LIMIT 1;

  IF NOT v_has_special AND (NOT FOUND OR COALESCE(v_hours.is_closed, FALSE)) THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  v_open_time := COALESCE(CASE WHEN v_has_special THEN v_special.open_time ELSE NULL END, v_hours.open_time);
  v_close_time := COALESCE(CASE WHEN v_has_special THEN v_special.close_time ELSE NULL END, v_hours.close_time);

  IF v_open_time IS NULL OR v_close_time IS NULL THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  -- Minute-based operating window check supporting cross-midnight hours (e.g. 06:00 -> 02:00).
  v_open_min := (EXTRACT(HOUR FROM v_open_time)::INT * 60) + EXTRACT(MINUTE FROM v_open_time)::INT;
  v_close_min := (EXTRACT(HOUR FROM v_close_time)::INT * 60) + EXTRACT(MINUTE FROM v_close_time)::INT;
  v_cross_midnight := v_close_min <= v_open_min;
  IF v_cross_midnight THEN
    v_close_min := v_close_min + 1440;
  END IF;

  v_start_min := (EXTRACT(HOUR FROM p_start_time)::INT * 60) + EXTRACT(MINUTE FROM p_start_time)::INT;
  v_effective_date := p_date;
  IF v_cross_midnight AND v_start_min < v_open_min THEN
    v_start_min := v_start_min + 1440;
    v_effective_date := p_date + 1;
  END IF;

  IF v_start_min < v_open_min OR (v_start_min + p_duration_minutes) > v_close_min THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  v_ts_start := (v_effective_date + p_start_time) AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata');
  v_ts_end := v_ts_start + make_interval(mins => p_duration_minutes);

  v_related_courts := public.related_conflict_court_ids(p_court_id);
  FOREACH v_lock_court IN ARRAY v_related_courts LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended(v_lock_court::TEXT, 0));
  END LOOP;

  DELETE FROM public.booking_holds
  WHERE hold_expires_at < now() AND court_id = ANY(v_related_courts);

  SELECT EXISTS (
    SELECT 1 FROM (
      SELECT 1 FROM public.bookings b
      WHERE b.court_id = ANY(v_related_courts)
        AND b.status IN ('held', 'pending_payment', 'confirmed', 'checked_in', 'completed')
        AND b.time_range && tstzrange(v_ts_start, v_ts_end, '[)')
      UNION ALL
      SELECT 1 FROM public.booking_holds h
      WHERE h.court_id = ANY(v_related_courts)
        AND h.hold_expires_at > now()
        AND tstzrange(h.starts_at, h.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
      UNION ALL
      SELECT 1 FROM public.venue_closures c
      WHERE (c.court_id = ANY(v_related_courts) OR c.court_id IS NULL)
        AND c.venue_id = p_venue_id
        AND tstzrange(c.starts_at, c.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
    ) x
  ) INTO v_conflict;

  IF v_conflict THEN RAISE EXCEPTION 'slot_not_available'; END IF;

  SELECT * INTO v_price
  FROM public.resolve_booking_price(p_venue_id, p_court_id, p_date, p_start_time, p_duration_minutes);

  <<code_loop>>
  LOOP
    v_attempts := v_attempts + 1;
    IF v_attempts > 5 THEN RAISE EXCEPTION 'code_generation_failed'; END IF;
    v_code := 'TRF-' || substr(upper(md5(random()::TEXT || clock_timestamp()::TEXT)), 1, 6);
    BEGIN
      INSERT INTO public.bookings (
        public_code, venue_id, court_id, sport_slug, starts_at, ends_at, customer_name, customer_phone,
        special_requests, amount_paise, total_amount_paise,
        status, payment_status, payment_method, booking_source,
        applied_rule_id, applied_rule_name, pricing_snapshot, updated_by
      ) VALUES (
        v_code, p_venue_id, p_court_id, p_sport_slug, v_ts_start, v_ts_end,
        p_customer_name, p_customer_phone, p_notes, v_price.amount_paise, v_price.amount_paise,
        'confirmed', 'pay_at_venue', 'pay_at_venue'::public.payment_method, p_source,
        v_price.rule_id, v_price.rule_name,
        jsonb_build_object(
          'amount_paise', v_price.amount_paise,
          'rule_id', v_price.rule_id,
          'rule_name', v_price.rule_name,
          'priced_at', now(),
          'manual', true
        ),
        v_caller
      ) RETURNING id INTO v_booking_id;
      EXIT code_loop;
    EXCEPTION WHEN unique_violation OR exclusion_violation THEN
      v_booking_id := NULL;
    END;
  END LOOP code_loop;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'create_manual_booking',
    'bookings',
    v_booking_id,
    p_venue_id,
    jsonb_build_object('source', p_source, 'amount', v_price.amount_paise)
  );

  RETURN jsonb_build_object(
    'booking_id', v_booking_id,
    'public_code', v_code,
    'amount_paise', v_price.amount_paise
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_manual_booking(UUID, UUID, TEXT, DATE, TIME, INT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_manual_booking(UUID, UUID, TEXT, DATE, TIME, INT, TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;
