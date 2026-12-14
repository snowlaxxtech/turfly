-- Fix critical booking confirmation & pass lookup failures on Supabase Cloud:
-- 1. Restore `extensions` in `search_path` for all pgcrypto-calling SECURITY DEFINER RPCs
--    (`confirm_booking_from_hold`, `public_booking_pass`, `create_upi_qr_payment`,
--    `create_upi_qr_advance_payment`), since `pgcrypto` is installed in `extensions`.
-- 2. Fix `create_booking_hold` operating-hours & cross-midnight math (e.g. 06:00 -> 02:00),
--    honor `special_hours` overrides (matching `public_venue_day`), enforce end-time upper
--    bounds, and replace the same authenticated user's prior hold at the same venue so
--    re-selecting slots or transitioning to confirmation never self-blocks.
-- 3. Add `release_booking_hold(UUID)` so players going back to the calendar free their
--    slot hold immediately.

CREATE OR REPLACE FUNCTION public.create_booking_hold(
  p_slug TEXT,
  p_court_id UUID,
  p_sport_slug TEXT,
  p_date DATE,
  p_start_time TIME,
  p_duration_minutes INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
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
  v_conflict BOOLEAN;
  v_hold_id UUID;
  v_price RECORD;
  v_related_courts UUID[];
  v_lock_court UUID;
  v_expires TIMESTAMPTZ;
BEGIN
  IF p_duration_minutes IS NULL OR p_duration_minutes < 15 OR p_duration_minutes > 300 THEN
    RAISE EXCEPTION 'invalid_time_window';
  END IF;

  SELECT * INTO v_venue FROM public.venues WHERE slug = p_slug;
  IF NOT FOUND OR NOT public.venue_is_public(v_venue.id) THEN
    RAISE EXCEPTION 'venue_not_available';
  END IF;

  SELECT * INTO v_court FROM public.courts
  WHERE id = p_court_id AND venue_id = v_venue.id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'court_not_found'; END IF;
  IF NOT (v_court.supported_sports @> ARRAY[p_sport_slug]) THEN
    RAISE EXCEPTION 'sport_not_supported';
  END IF;

  -- Check date-specific special_hours override first (court-specific beats venue-wide).
  SELECT * INTO v_special FROM public.special_hours
  WHERE venue_id = v_venue.id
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
  WHERE venue_id = v_venue.id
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

  -- Minute-based operating window check matching web/src/lib/booking/slots.ts.
  v_open_min := (EXTRACT(HOUR FROM v_open_time)::INT * 60) + EXTRACT(MINUTE FROM v_open_time)::INT;
  v_close_min := (EXTRACT(HOUR FROM v_close_time)::INT * 60) + EXTRACT(MINUTE FROM v_close_time)::INT;
  v_cross_midnight := v_close_min <= v_open_min;
  IF v_cross_midnight THEN
    v_close_min := v_close_min + 1440;
  END IF;

  v_start_min := (EXTRACT(HOUR FROM p_start_time)::INT * 60) + EXTRACT(MINUTE FROM p_start_time)::INT;
  v_effective_date := p_date;
  IF v_cross_midnight AND v_start_min < v_open_min THEN
    -- Cross-midnight slot (e.g. 00:00 or 01:00 on a 06:00 -> 02:00 business day)
    -- belongs to the early hours of p_date + 1.
    v_start_min := v_start_min + 1440;
    v_effective_date := p_date + 1;
  END IF;

  IF v_start_min < v_open_min OR (v_start_min + p_duration_minutes) > v_close_min THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  v_ts_start := (v_effective_date + p_start_time) AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata');
  v_ts_end := v_ts_start + make_interval(mins => p_duration_minutes);
  IF v_ts_start <= now() THEN
    RAISE EXCEPTION 'invalid_time_window';
  END IF;

  v_related_courts := public.related_conflict_court_ids(p_court_id);
  -- Acquire advisory locks in deterministic sorted UUID order to prevent deadlocks.
  FOREACH v_lock_court IN ARRAY v_related_courts LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended(v_lock_court::TEXT, 0));
  END LOOP;

  DELETE FROM public.booking_holds
  WHERE hold_expires_at < now() AND court_id = ANY(v_related_courts);

  -- Replace any prior active hold owned by this exact authenticated user at this venue
  -- so navigating back, adjusting duration, or retrying never self-blocks.
  IF auth.uid() IS NOT NULL THEN
    DELETE FROM public.booking_holds
    WHERE created_by = auth.uid() AND venue_id = v_venue.id;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM (
      SELECT 1 FROM public.bookings b
      WHERE b.court_id = ANY(v_related_courts)
        AND b.status IN ('held','pending_payment','confirmed','checked_in','completed')
        AND b.time_range && tstzrange(v_ts_start, v_ts_end, '[)')
      UNION ALL
      SELECT 1 FROM public.booking_holds h
      WHERE h.court_id = ANY(v_related_courts)
        AND h.hold_expires_at > now()
        AND tstzrange(h.starts_at, h.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
      UNION ALL
      SELECT 1 FROM public.venue_closures c
      WHERE c.venue_id = v_venue.id
        AND (c.court_id = ANY(v_related_courts) OR c.court_id IS NULL)
        AND tstzrange(c.starts_at, c.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
    ) x
  ) INTO v_conflict;
  IF v_conflict THEN RAISE EXCEPTION 'slot_not_available'; END IF;

  SELECT * INTO v_price FROM public.resolve_booking_price(v_venue.id, p_court_id, p_date, p_start_time, p_duration_minutes);
  v_expires := now() + INTERVAL '5 minutes';

  INSERT INTO public.booking_holds (
    court_id, venue_id, sport_slug, starts_at, ends_at,
    created_by, hold_expires_at, amount_paise, applied_rule_id, applied_rule_name, extended_once
  )
  VALUES (
    p_court_id, v_venue.id, p_sport_slug, v_ts_start, v_ts_end,
    auth.uid(), v_expires, v_price.amount_paise, v_price.rule_id, v_price.rule_name, FALSE
  )
  RETURNING id INTO v_hold_id;

  RETURN jsonb_build_object(
    'hold_id', v_hold_id,
    'expires_at', v_expires,
    'hold_seconds', 300,
    'amount_paise', v_price.amount_paise,
    'applied_rule_id', v_price.rule_id,
    'applied_rule_name', v_price.rule_name,
    'venue_id', v_venue.id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_booking_hold(TEXT, UUID, TEXT, DATE, TIME, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_booking_hold(TEXT, UUID, TEXT, DATE, TIME, INT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.release_booking_hold(p_hold_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_deleted INT := 0;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'unauthorized';
  END IF;
  DELETE FROM public.booking_holds
  WHERE id = p_hold_id AND created_by = auth.uid();
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.release_booking_hold(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.release_booking_hold(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.confirm_booking_from_hold(
  p_hold_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT,
  p_team_size INT,
  p_special_requests TEXT,
  p_payment_method public.payment_method,
  p_booking_source TEXT,
  p_user_id UUID,
  p_coupon_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_hold RECORD;
  v_venue RECORD;
  v_code TEXT;
  v_booking_id UUID;
  v_gross BIGINT;
  v_discount BIGINT := 0;
  v_net BIGINT;
  v_coupon RECORD;
  v_coupon_id UUID := NULL;
  v_coupon_code TEXT := NULL;
  v_status public.booking_status;
  v_pay_status public.payment_status;
  v_attempts INT := 0;
  v_lookup_token TEXT;
  v_lookup_hash TEXT;
  v_expires TIMESTAMPTZ;
  v_related_courts UUID[];
  v_lock_court UUID;
  v_conflict BOOLEAN;
BEGIN
  SELECT * INTO v_hold FROM public.booking_holds WHERE id = p_hold_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'hold_not_found'; END IF;
  IF v_hold.hold_expires_at < now() THEN
    DELETE FROM public.booking_holds WHERE id = p_hold_id;
    RAISE EXCEPTION 'hold_expired';
  END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = v_hold.venue_id;
  IF NOT public.venue_is_public(v_venue.id) THEN
    DELETE FROM public.booking_holds WHERE id = p_hold_id;
    RAISE EXCEPTION 'venue_not_published';
  END IF;

  v_related_courts := public.related_conflict_court_ids(v_hold.court_id);
  FOREACH v_lock_court IN ARRAY v_related_courts LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended(v_lock_court::TEXT, 0));
  END LOOP;

  SELECT EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.court_id = ANY(v_related_courts)
      AND b.status IN ('held','pending_payment','confirmed','checked_in','completed')
      AND b.time_range && tstzrange(v_hold.starts_at, v_hold.ends_at, '[)')
  ) INTO v_conflict;
  IF v_conflict THEN
    DELETE FROM public.booking_holds WHERE id = p_hold_id;
    RAISE EXCEPTION 'slot_not_available';
  END IF;

  v_gross := v_hold.amount_paise;
  IF v_gross IS NULL THEN
    SELECT COALESCE(rp.amount_paise, 0) INTO v_gross FROM public.resolve_booking_price(
      v_hold.venue_id, v_hold.court_id,
      (v_hold.starts_at AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata'))::date,
      (v_hold.starts_at AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata'))::time,
      EXTRACT(EPOCH FROM (v_hold.ends_at - v_hold.starts_at)) / 60
    ) rp;
  END IF;

  IF p_coupon_code IS NOT NULL AND length(trim(p_coupon_code)) > 0 THEN
    SELECT * INTO v_coupon FROM public.coupons
    WHERE venue_id = v_hold.venue_id
      AND upper(code) = upper(trim(p_coupon_code))
      AND is_active
      AND (starts_at IS NULL OR starts_at <= now())
      AND (ends_at IS NULL OR ends_at > now())
      AND (max_redemptions IS NULL OR redemption_count < max_redemptions)
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'coupon_invalid'; END IF;
    v_coupon_id := v_coupon.id;
    v_coupon_code := v_coupon.code;
    v_discount := LEAST((v_gross * v_coupon.discount_percent / 100), COALESCE(v_coupon.max_discount_paise, v_gross));
    v_discount := GREATEST(0, v_discount);
  END IF;
  v_net := GREATEST(0, v_gross - v_discount);

  IF p_payment_method = 'pay_at_venue' THEN
    v_status := 'confirmed';
    v_pay_status := 'pay_at_venue';
    v_expires := NULL;
  ELSE
    v_status := 'pending_payment';
    v_pay_status := 'pending';
    v_expires := now() + INTERVAL '6 minutes';
  END IF;

  IF p_user_id IS NOT NULL AND v_hold.created_by IS NOT NULL AND v_hold.created_by <> p_user_id THEN
    RAISE EXCEPTION 'hold_user_mismatch';
  END IF;

  <<code_loop>>
  LOOP
    v_attempts := v_attempts + 1;
    IF v_attempts > 5 THEN RAISE EXCEPTION 'code_generation_failed'; END IF;
    v_code := 'TRF-' || substr(upper(md5(random()::TEXT || clock_timestamp()::TEXT)), 1, 6);
    BEGIN
      INSERT INTO public.bookings (
        public_code, venue_id, court_id, sport_slug, starts_at, ends_at,
        customer_name, customer_phone, customer_email, team_size, special_requests,
        amount_paise, total_amount_paise, discount_paise, coupon_id, coupon_code,
        status, payment_status, payment_method, booking_source, user_id, hold_id,
        applied_rule_id, applied_rule_name, pricing_snapshot, payment_expires_at,
        lookup_created_at
      ) VALUES (
        v_code, v_hold.venue_id, v_hold.court_id, v_hold.sport_slug, v_hold.starts_at, v_hold.ends_at,
        p_customer_name, p_customer_phone, p_customer_email, p_team_size, p_special_requests,
        v_gross, v_net, v_discount, v_coupon_id, v_coupon_code,
        v_status, v_pay_status, p_payment_method, p_booking_source, p_user_id, p_hold_id,
        v_hold.applied_rule_id, v_hold.applied_rule_name,
        jsonb_build_object(
          'amount_paise', v_gross,
          'discount_paise', v_discount,
          'net_paise', v_net,
          'online_booking_fee_paise', CASE WHEN p_payment_method = 'pay_at_venue' THEN 0 ELSE COALESCE(v_venue.online_booking_fee_paise, 0) END,
          'currency', COALESCE(v_venue.currency_code, 'INR'),
          'rule_id', v_hold.applied_rule_id,
          'rule_name', v_hold.applied_rule_name,
          'priced_at', now()
        ),
        v_expires, now()
      )
      RETURNING id INTO v_booking_id;
      EXIT code_loop;
    EXCEPTION
      WHEN exclusion_violation THEN
        DELETE FROM public.booking_holds WHERE id = p_hold_id;
        RAISE EXCEPTION 'slot_not_available';
      WHEN unique_violation THEN
        v_booking_id := NULL;
    END;
  END LOOP code_loop;

  DELETE FROM public.booking_holds WHERE id = p_hold_id;

  IF v_coupon_id IS NOT NULL THEN
    UPDATE public.coupons SET redemption_count = redemption_count + 1 WHERE id = v_coupon_id;
    INSERT INTO public.coupon_redemptions (coupon_id, booking_id, user_id, discount_paise)
    VALUES (v_coupon_id, v_booking_id, p_user_id, v_discount)
    ON CONFLICT DO NOTHING;
  END IF;

  v_lookup_token := encode(gen_random_bytes(24), 'hex');
  v_lookup_hash := encode(digest(v_lookup_token, 'sha256'), 'hex');
  UPDATE public.bookings SET lookup_token_hash = v_lookup_hash WHERE id = v_booking_id;

  RETURN jsonb_build_object(
    'booking_id', v_booking_id,
    'public_code', v_code,
    'amount_paise', v_net,
    'discount_paise', v_discount,
    'online_booking_fee_paise', CASE WHEN p_payment_method = 'pay_at_venue' THEN 0 ELSE COALESCE(v_venue.online_booking_fee_paise, 0) END,
    'status', v_status,
    'payment_status', v_pay_status,
    'lookup_token', v_lookup_token,
    'payment_expires_at', v_expires
  );
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_booking_from_hold(UUID, TEXT, TEXT, TEXT, INT, TEXT, public.payment_method, TEXT, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_booking_from_hold(UUID, TEXT, TEXT, TEXT, INT, TEXT, public.payment_method, TEXT, UUID, TEXT) TO authenticated, service_role;

-- Restore `extensions` schema on the remaining pgcrypto-using RPCs so `/b/<token>` passes
-- and manual UPI QR advance/full payments never fail with `gen_random_bytes`/`digest` errors.
ALTER FUNCTION public.public_booking_pass(TEXT)
  SET search_path = public, extensions, pg_temp;

ALTER FUNCTION public.create_upi_qr_payment(UUID, TIMESTAMPTZ)
  SET search_path = public, extensions, pg_temp;

ALTER FUNCTION public.create_upi_qr_advance_payment(UUID, TIMESTAMPTZ)
  SET search_path = public, extensions, pg_temp;

ALTER FUNCTION public.extend_booking_hold(UUID)
  SET search_path = public, extensions, pg_temp;
