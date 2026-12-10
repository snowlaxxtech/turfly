-- Forward-only migration:
-- 1. Monotonic 3-tier subscription plans (₹1,499 Core 1-3 courts, ₹2,499 Growth 4-9 courts / 3 venues, +₹500/court above 9 capped at ₹9,999).
-- 2. Venue operational defaults (35% advance, channel-neutral online booking fee, 2 AM business day cutoff, currency_code, UPI-first card guard, Tier-1 aggregator partitioning).
-- 3. 5-minute active holds, conditional single +2 min extend RPC, 6-minute unpaid online order expiry, and cross-midnight operating-hour support.
-- 4. Parent-child combined-pitch conflict locking (`court_dependencies`).
-- 5. Monsoon Rain-Credit engine (`rain_credits`), Squad RSVP (`booking_rsvps`), Weekend Tournament Kit (`tournaments`), and Caretaker Handover photo/approval fields.

-- ---------------------------------------------------------------------------
-- 0. Role check helper for RLS policies and RPCs in this migration
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_venue_role(p_venue_id UUID, p_user_id UUID, p_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.venue_members vm
    WHERE vm.venue_id = p_venue_id
      AND vm.user_id = p_user_id
      AND vm.role::text = ANY(p_roles)
  ) OR (
    'owner' = ANY(p_roles)
    AND EXISTS (
      SELECT 1
      FROM public.venues v
      WHERE v.id = p_venue_id
        AND v.owner_user_id = p_user_id
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- 1. Monotonic 3-tier subscription plans
-- ---------------------------------------------------------------------------
ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS max_active_venues INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS extra_court_price_paise INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS monthly_cap_paise INT;

UPDATE public.subscription_plans
SET
  name = 'Single Venue (Core)',
  monthly_price_paise = 149900,
  max_courts = 3,
  max_active_venues = 1,
  extra_court_price_paise = 0,
  monthly_cap_paise = NULL,
  updated_at = now()
WHERE code = 'starter';

UPDATE public.subscription_plans
SET
  name = 'Multi-Venue / Growth',
  monthly_price_paise = 249900,
  max_courts = 9,
  max_active_venues = 3,
  extra_court_price_paise = 0,
  monthly_cap_paise = NULL,
  updated_at = now()
WHERE code = 'growth';

INSERT INTO public.subscription_plans (
  code, name, monthly_price_paise, max_courts, max_active_venues,
  extra_court_price_paise, monthly_cap_paise, trial_days,
  is_public, is_active, sort_order, features
)
VALUES (
  'enterprise',
  'Arena Chain / Enterprise',
  299900,
  99,
  50,
  50000,
  999900,
  0,
  true,
  true,
  30,
  jsonb_build_object(
    'advanced_pricing', true,
    'expenses', true,
    'multi_branch', true,
    'rain_credits', true,
    'aggregator_sync', true
  )
)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  monthly_price_paise = EXCLUDED.monthly_price_paise,
  max_courts = EXCLUDED.max_courts,
  max_active_venues = EXCLUDED.max_active_venues,
  extra_court_price_paise = EXCLUDED.extra_court_price_paise,
  monthly_cap_paise = EXCLUDED.monthly_cap_paise,
  is_public = true,
  is_active = true,
  sort_order = EXCLUDED.sort_order,
  features = EXCLUDED.features,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- 2. Venue operational defaults & international minor-unit currency readiness
-- ---------------------------------------------------------------------------
ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS online_booking_fee_paise INT NOT NULL DEFAULT 0
    CHECK (online_booking_fee_paise >= 0 AND online_booking_fee_paise <= 2500),
  ADD COLUMN IF NOT EXISTS business_day_cutoff_hour SMALLINT NOT NULL DEFAULT 2
    CHECK (business_day_cutoff_hour >= 0 AND business_day_cutoff_hour <= 6),
  ADD COLUMN IF NOT EXISTS currency_code TEXT NOT NULL DEFAULT 'INR',
  ADD COLUMN IF NOT EXISTS allow_high_mdr_cards BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS inventory_partition_mode TEXT NOT NULL DEFAULT 'direct_all'
    CHECK (inventory_partition_mode IN ('direct_all', 'peak_direct_offpeak_shared')),
  ADD COLUMN IF NOT EXISTS aggregator_sync_token TEXT;

ALTER TABLE public.venues
  ALTER COLUMN advance_percent SET DEFAULT 35;

ALTER TABLE public.booking_holds
  ADD COLUMN IF NOT EXISTS extended_once BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.booking_holds
  ALTER COLUMN hold_expires_at SET DEFAULT now() + INTERVAL '5 minutes';

-- ---------------------------------------------------------------------------
-- 3. Parent-child combined-pitch dependency table (5v5 + 5v5 <-> 7v7)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.court_dependencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  parent_court_id UUID NOT NULL REFERENCES public.courts(id) ON DELETE CASCADE,
  child_court_id UUID NOT NULL REFERENCES public.courts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT court_dependencies_no_self CHECK (parent_court_id <> child_court_id),
  CONSTRAINT court_dependencies_unique UNIQUE (parent_court_id, child_court_id)
);

CREATE INDEX IF NOT EXISTS idx_court_dependencies_venue ON public.court_dependencies(venue_id);
CREATE INDEX IF NOT EXISTS idx_court_dependencies_parent ON public.court_dependencies(parent_court_id);
CREATE INDEX IF NOT EXISTS idx_court_dependencies_child ON public.court_dependencies(child_court_id);

ALTER TABLE public.court_dependencies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "court_dependencies_public_read" ON public.court_dependencies;
CREATE POLICY "court_dependencies_public_read" ON public.court_dependencies
  FOR SELECT USING (
    public.venue_is_public(venue_id)
    OR public.has_venue_membership(venue_id, auth.uid())
  );

DROP POLICY IF EXISTS "court_dependencies_member_manage" ON public.court_dependencies;
CREATE POLICY "court_dependencies_member_manage" ON public.court_dependencies
  FOR ALL USING (public.has_venue_role(venue_id, auth.uid(), ARRAY['owner', 'manager']))
  WITH CHECK (public.has_venue_role(venue_id, auth.uid(), ARRAY['owner', 'manager']));

CREATE OR REPLACE FUNCTION public.related_conflict_court_ids(p_court_id UUID)
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT ARRAY(
    SELECT DISTINCT cid
    FROM (
      SELECT p_court_id AS cid
      UNION
      SELECT child_court_id FROM public.court_dependencies WHERE parent_court_id = p_court_id
      UNION
      SELECT parent_court_id FROM public.court_dependencies WHERE child_court_id = p_court_id
    ) rel
    ORDER BY cid
  );
$$;

REVOKE ALL ON FUNCTION public.related_conflict_court_ids(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.related_conflict_court_ids(UUID) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Tighten holds to 5 minutes + cross-midnight support + combined-pitch locks
-- ---------------------------------------------------------------------------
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
SET search_path = public, pg_temp
AS $$
DECLARE
  v_venue RECORD;
  v_court RECORD;
  v_hours RECORD;
  v_weekday INT;
  v_ts_start TIMESTAMPTZ;
  v_ts_end TIMESTAMPTZ;
  v_conflict BOOLEAN;
  v_hold_id UUID;
  v_price RECORD;
  v_related_courts UUID[];
  v_lock_court UUID;
  v_end_time TIME;
  v_cross_midnight BOOLEAN := FALSE;
  v_expires TIMESTAMPTZ;
BEGIN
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

  v_weekday := EXTRACT(DOW FROM p_date)::INT;
  SELECT * INTO v_hours FROM public.operating_hours
  WHERE venue_id = v_venue.id
    AND (court_id = p_court_id OR court_id IS NULL)
    AND weekday = v_weekday
    AND NOT is_closed
  ORDER BY court_id NULLS LAST
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  v_cross_midnight := v_hours.close_time <= v_hours.open_time;
  v_end_time := (p_start_time + make_interval(mins => p_duration_minutes))::TIME;
  IF NOT v_cross_midnight THEN
    IF p_start_time < v_hours.open_time
       OR (v_end_time > v_hours.close_time AND v_end_time > p_start_time) THEN
      RAISE EXCEPTION 'outside_operating_hours';
    END IF;
  ELSE
    -- Cross-midnight operating window (e.g. 06:00 -> 02:00 next morning)
    IF p_start_time < v_hours.open_time AND p_start_time >= v_hours.close_time THEN
      RAISE EXCEPTION 'outside_operating_hours';
    END IF;
  END IF;

  v_ts_start := (p_date + p_start_time) AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata');
  v_ts_end := v_ts_start + make_interval(mins => p_duration_minutes);
  IF v_ts_start <= now() OR p_duration_minutes < 15 OR p_duration_minutes > 300 THEN
    RAISE EXCEPTION 'invalid_time_window';
  END IF;

  v_related_courts := public.related_conflict_court_ids(p_court_id);
  -- Acquire advisory locks in deterministic sorted UUID order to prevent deadlocks.
  FOREACH v_lock_court IN ARRAY v_related_courts LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended(v_lock_court::TEXT, 0));
  END LOOP;

  DELETE FROM public.booking_holds
  WHERE hold_expires_at < now() AND court_id = ANY(v_related_courts);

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

-- Conditional single +2 minute extension when no competing hold/checkout exists.
CREATE OR REPLACE FUNCTION public.extend_booking_hold(p_hold_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_hold RECORD;
  v_related_courts UUID[];
  v_has_competitor BOOLEAN;
  v_new_expiry TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_hold FROM public.booking_holds WHERE id = p_hold_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'hold_not_found'; END IF;
  IF v_hold.hold_expires_at < now() THEN
    DELETE FROM public.booking_holds WHERE id = p_hold_id;
    RAISE EXCEPTION 'hold_expired';
  END IF;
  IF v_hold.created_by IS NOT NULL AND auth.uid() IS NOT NULL AND v_hold.created_by <> auth.uid() THEN
    RAISE EXCEPTION 'hold_user_mismatch';
  END IF;
  IF v_hold.extended_once THEN
    RAISE EXCEPTION 'hold_already_extended';
  END IF;

  v_related_courts := public.related_conflict_court_ids(v_hold.court_id);
  SELECT EXISTS (
    SELECT 1 FROM public.booking_holds h
    WHERE h.id <> v_hold.id
      AND h.court_id = ANY(v_related_courts)
      AND h.hold_expires_at > now()
      AND tstzrange(h.starts_at, h.ends_at, '[)') && tstzrange(v_hold.starts_at, v_hold.ends_at, '[)')
  ) INTO v_has_competitor;
  IF v_has_competitor THEN
    RAISE EXCEPTION 'slot_has_competing_checkout';
  END IF;

  v_new_expiry := LEAST(v_hold.hold_expires_at + INTERVAL '2 minutes', now() + INTERVAL '4 minutes');
  UPDATE public.booking_holds
  SET hold_expires_at = v_new_expiry, extended_once = TRUE
  WHERE id = p_hold_id;

  RETURN jsonb_build_object(
    'hold_id', p_hold_id,
    'expires_at', v_new_expiry,
    'extended_once', TRUE
  );
END;
$$;

REVOKE ALL ON FUNCTION public.extend_booking_hold(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.extend_booking_hold(UUID) TO authenticated, service_role;

-- Update confirm_booking_from_hold to 6-minute unpaid online payment window + combined-pitch check.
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
SET search_path = public, pg_temp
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
    EXCEPTION WHEN unique_violation OR exclusion_violation THEN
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

-- Update 1-minute hold reaper to match the 6-minute unpaid online payment window.
CREATE OR REPLACE FUNCTION public.expire_stale_booking_holds()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_deleted_holds INT := 0;
  v_expired_bookings INT := 0;
  v_expired_pg_tx INT := 0;
BEGIN
  DELETE FROM public.booking_holds
  WHERE hold_expires_at < now();
  GET DIAGNOSTICS v_deleted_holds = ROW_COUNT;

  UPDATE public.bookings b
  SET
    status = 'expired',
    payment_status = CASE
      WHEN b.payment_status = 'paid' THEN b.payment_status
      ELSE 'failed'::public.payment_status
    END,
    updated_at = now()
  WHERE b.status IN ('held', 'pending_payment')
    AND b.payment_status <> 'paid'
    AND COALESCE(b.payment_expires_at, b.created_at + INTERVAL '6 minutes') < now()
    AND NOT EXISTS (
      SELECT 1
      FROM public.venue_pg_transactions t
      WHERE t.booking_id = b.id
        AND (
          t.status = 'captured'
          OR (t.status IN ('created', 'pending') AND t.expires_at IS NOT NULL AND t.expires_at > now())
        )
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.razorpay_upi_transactions rt
      WHERE rt.booking_id = b.id
        AND (
          rt.status IN ('authorized', 'captured')
          OR (rt.status = 'created' AND rt.close_by IS NOT NULL AND rt.close_by > now())
        )
    );
  GET DIAGNOSTICS v_expired_bookings = ROW_COUNT;

  UPDATE public.venue_pg_transactions
  SET
    status = 'expired',
    raw_status_code = COALESCE(raw_status_code, 'PG_CRON_EXPIRED'),
    updated_at = now()
  WHERE status IN ('created', 'pending')
    AND COALESCE(expires_at, created_at + INTERVAL '6 minutes') < now() - INTERVAL '2 minutes';
  GET DIAGNOSTICS v_expired_pg_tx = ROW_COUNT;

  RETURN jsonb_build_object(
    'deleted_holds', v_deleted_holds,
    'expired_bookings', v_expired_bookings,
    'expired_pg_tx', v_expired_pg_tx,
    'ran_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.expire_stale_booking_holds() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_stale_booking_holds() TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Monsoon Rain-Credit Engine (`rain_credits`)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rain_credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  source_booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  customer_phone TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  currency_code TEXT NOT NULL DEFAULT 'INR',
  reason TEXT NOT NULL DEFAULT 'Monsoon rain pause reschedule credit',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'redeemed', 'expired', 'void')),
  expires_at TIMESTAMPTZ NOT NULL,
  redeemed_booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rain_credits_venue_status ON public.rain_credits(venue_id, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_rain_credits_phone ON public.rain_credits(venue_id, customer_phone);

ALTER TABLE public.rain_credits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rain_credits_member_select" ON public.rain_credits;
CREATE POLICY "rain_credits_member_select" ON public.rain_credits
  FOR SELECT USING (public.has_venue_membership(venue_id, auth.uid()));

DROP POLICY IF EXISTS "rain_credits_manager_manage" ON public.rain_credits;
CREATE POLICY "rain_credits_manager_manage" ON public.rain_credits
  FOR ALL USING (public.has_venue_role(venue_id, auth.uid(), ARRAY['owner', 'manager']))
  WITH CHECK (public.has_venue_role(venue_id, auth.uid(), ARRAY['owner', 'manager']));

CREATE OR REPLACE FUNCTION public.trigger_rain_pause(
  p_venue_id UUID,
  p_starts_at TIMESTAMPTZ,
  p_ends_at TIMESTAMPTZ,
  p_valid_days INT DEFAULT 14
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_booking RECORD;
  v_issued INT := 0;
  v_total_paise BIGINT := 0;
  v_valid INT := LEAST(GREATEST(COALESCE(p_valid_days, 14), 1), 60);
BEGIN
  IF NOT public.has_venue_role(p_venue_id, auth.uid(), ARRAY['owner', 'manager']) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF p_ends_at <= p_starts_at THEN
    RAISE EXCEPTION 'invalid_rain_window';
  END IF;

  INSERT INTO public.venue_closures (venue_id, court_id, starts_at, ends_at, reason, created_by)
  VALUES (p_venue_id, NULL, p_starts_at, p_ends_at, 'Monsoon Rain Pause', auth.uid());

  FOR v_booking IN
    SELECT b.id, b.customer_name, b.customer_phone, COALESCE(b.total_amount_paise, b.amount_paise, 0) AS booking_paise
    FROM public.bookings b
    WHERE b.venue_id = p_venue_id
      AND b.status IN ('confirmed', 'pending_payment')
      AND b.time_range && tstzrange(p_starts_at, p_ends_at, '[)')
  LOOP
    IF v_booking.booking_paise > 0 THEN
      INSERT INTO public.rain_credits (
        venue_id, source_booking_id, customer_phone, customer_name,
        amount_paise, expires_at, created_by
      )
      VALUES (
        p_venue_id, v_booking.id, v_booking.customer_phone, v_booking.customer_name,
        v_booking.booking_paise, now() + make_interval(days => v_valid), auth.uid()
      );
      v_issued := v_issued + 1;
      v_total_paise := v_total_paise + v_booking.booking_paise;
    END IF;

    UPDATE public.bookings
    SET status = 'cancelled',
        special_requests = COALESCE(special_requests || ' | ', '') || 'Rain Pause Credit Issued',
        updated_at = now()
    WHERE id = v_booking.id;
  END LOOP;

  RETURN jsonb_build_object(
    'credits_issued', v_issued,
    'total_credit_paise', v_total_paise,
    'valid_days', v_valid
  );
END;
$$;

REVOKE ALL ON FUNCTION public.trigger_rain_pause(UUID, TIMESTAMPTZ, TIMESTAMPTZ, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trigger_rain_pause(UUID, TIMESTAMPTZ, TIMESTAMPTZ, INT) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Squad RSVP (`booking_rsvps`) & Weekend Tournament Kit (`tournaments`)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_rsvps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL CHECK (char_length(trim(player_name)) BETWEEN 2 AND 60),
  status TEXT NOT NULL DEFAULT 'in' CHECK (status IN ('in', 'out', 'maybe')),
  paid_share_paise BIGINT NOT NULL DEFAULT 0 CHECK (paid_share_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_booking_rsvps_booking ON public.booking_rsvps(booking_id);
ALTER TABLE public.booking_rsvps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "booking_rsvps_member_select" ON public.booking_rsvps;
CREATE POLICY "booking_rsvps_member_select" ON public.booking_rsvps
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_rsvps.booking_id
        AND (b.user_id = auth.uid() OR public.has_venue_membership(b.venue_id, auth.uid()))
    )
  );

CREATE TABLE IF NOT EXISTS public.tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  sport_slug TEXT NOT NULL DEFAULT 'box-cricket',
  starts_on DATE NOT NULL,
  entry_fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (entry_fee_paise >= 0),
  currency_code TEXT NOT NULL DEFAULT 'INR',
  max_teams INT NOT NULL DEFAULT 8 CHECK (max_teams BETWEEN 4 AND 64),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'live', 'completed', 'cancelled')),
  bracket_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tournaments_venue_slug_unique UNIQUE (venue_id, slug)
);

ALTER TABLE public.tournaments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tournaments_public_open_read" ON public.tournaments;
CREATE POLICY "tournaments_public_open_read" ON public.tournaments
  FOR SELECT USING (
    (status IN ('open', 'live', 'completed') AND public.venue_is_public(venue_id))
    OR public.has_venue_membership(venue_id, auth.uid())
  );

DROP POLICY IF EXISTS "tournaments_manager_manage" ON public.tournaments;
CREATE POLICY "tournaments_manager_manage" ON public.tournaments
  FOR ALL USING (public.has_venue_role(venue_id, auth.uid(), ARRAY['owner', 'manager']))
  WITH CHECK (public.has_venue_role(venue_id, auth.uid(), ARRAY['owner', 'manager']));

-- Defensive enhancement for shift handover approvals & cash bundle photo evidence
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'cash_handovers'
  ) THEN
    ALTER TABLE public.cash_handovers
      ADD COLUMN IF NOT EXISTS declared_upi_paise BIGINT NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS evidence_photo_url TEXT,
      ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (approval_status IN ('pending', 'approved', 'flagged')),
      ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
  END IF;
END $$;
