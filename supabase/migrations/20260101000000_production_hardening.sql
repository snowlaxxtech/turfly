-- Turfly production schema, forward-only migration.
-- Extends 20250101000000_initial_schema.sql; never rewrites applied migrations.
-- Money: integer paise. Instants: timestamptz. Venue rendering timezone: Asia/Kolkata default.

CREATE EXTENSION IF NOT EXISTS "citext";

-- ---------------------------------------------------------
-- 1. Tables missing from the initial migration
-- ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.venue_closures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  court_id UUID REFERENCES public.courts(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  reason TEXT NOT NULL DEFAULT 'maintenance',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_closures_venue ON public.venue_closures(venue_id, starts_at);

CREATE TABLE IF NOT EXISTS public.booking_holds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  court_id UUID NOT NULL REFERENCES public.courts(id) ON DELETE CASCADE,
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  sport_slug TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  hold_expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '10 minutes',
  created_at TIMESTAMPTZ DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX IF NOT EXISTS idx_holds_court_time ON public.booking_holds(court_id, starts_at, ends_at);

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('pay_at_venue','razorpay','cashfree','stripe')),
  provider_order_id TEXT,
  provider_payment_id TEXT,
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL CHECK (status IN ('created','authorized','captured','failed','refunded')),
  raw_event JSONB,
  idempotency_key TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON public.payments(booking_id);

CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  provider_refund_id TEXT,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  status TEXT NOT NULL CHECK (status IN ('initiated','completed','failed')),
  reason TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.venue_payment_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('razorpay','cashfree','stripe')),
  provider_account_id TEXT NOT NULL,
  kyc_status TEXT NOT NULL DEFAULT 'pending' CHECK (kyc_status IN ('pending','verified','rejected')),
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (venue_id, provider)
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK (plan IN ('starter','pro')),
  status TEXT NOT NULL DEFAULT 'trialing' CHECK (status IN ('trialing','active','past_due','cancelled')),
  monthly_price_paise BIGINT NOT NULL DEFAULT 49900,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  provider TEXT,
  provider_subscription_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (venue_id)
);

CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  sport_slug TEXT,
  verified_booking BOOLEAN NOT NULL DEFAULT false,
  owner_reply TEXT,
  is_public BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reviews_venue ON public.reviews(venue_id);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  venue_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON public.audit_logs(entity, entity_id);

CREATE TABLE IF NOT EXISTS public.webhook_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  processed BOOLEAN NOT NULL DEFAULT false,
  result TEXT,
  payload JSONB,
  received_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (provider, event_id)
);

-- ---------------------------------------------------------
-- 2. Columns the initial schema missed
-- ---------------------------------------------------------

ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS sports TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS whatsapp_greeting TEXT NOT NULL DEFAULT 'Hey! I want to book a slot at {venue}.',
  ADD COLUMN IF NOT EXISTS theme_color TEXT NOT NULL DEFAULT '#059669',
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS featured BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_notes TEXT,
  ADD COLUMN IF NOT EXISTS internal_notes TEXT;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS hold_id UUID REFERENCES public.booking_holds(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  ALTER COLUMN status DROP DEFAULT;

-- ---------------------------------------------------------
-- 3. Reserved slugs: block tenant namespace hijacks
-- ---------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.reserved_slugs (
  slug TEXT PRIMARY KEY
);
INSERT INTO public.reserved_slugs (slug) VALUES
  ('www'),('admin'),('api'),('auth'),('app'),('mail'),('ftp'),('localhost'),
  ('staging'),('dev'),('test'),('dashboard'),('static'),('cdn'),('status'),('docs'),
  ('turfly'),('support'),('help'),('login'),('signup'),('account'),('owner')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------
-- 4. Robust RLS rebuild
-- ---------------------------------------------------------

-- Drop initial-migration policies (forward-only VERSION_2 supersets them)
DROP POLICY IF EXISTS "Public read approved venues" ON public.venues;
DROP POLICY IF EXISTS "Members manage venues" ON public.venues;
DROP POLICY IF EXISTS "Public read active courts" ON public.courts;
DROP POLICY IF EXISTS "Public read active price rules" ON public.price_rules;
DROP POLICY IF EXISTS "Venue members view all venue bookings" ON public.bookings;

ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operating_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venue_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venue_closures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venue_payment_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reserved_slugs ENABLE ROW LEVEL SECURITY;

-- Least privilege baseline: RLS decides rows, grants decide reachability.
-- anon: read of published catalogs + helper; authenticated: read + own-row access via policies.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT SELECT ON public.reserved_slugs TO anon, authenticated;

-- NOTE: function EXECUTE grants are applied at the end of this migration,
-- after the functions are defined (forward-fix for the original ordering bug).

-- Helper: is current user platform admin (SECURITY DEFINER to avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_roles pr
    WHERE pr.user_id = auth.uid() AND pr.role = 'platform_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_venue_membership(
  p_venue_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT p_user_id IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.venue_members m WHERE m.venue_id = p_venue_id AND m.user_id = p_user_id)
    OR EXISTS (SELECT 1 FROM public.venues v WHERE v.id = p_venue_id AND v.owner_user_id = p_user_id)
  );
$$;

-- Venue publication helper used by public read policies
CREATE OR REPLACE FUNCTION public.venue_is_published(p_venue_id UUID)
RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.venues v WHERE v.id = p_venue_id AND v.status = 'approved');
$$;

-- profiles: self read/write
CREATE POLICY profiles_select_self ON public.profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY profiles_upsert_self ON public.profiles FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE USING (id = auth.uid());

-- platform_roles: read own, write only via service role
CREATE POLICY platform_roles_select_own ON public.platform_roles FOR SELECT USING (user_id = auth.uid() OR public.is_platform_admin());

-- venues: public read only approved; members full control of own venue rows
CREATE POLICY venues_public_read ON public.venues FOR SELECT USING (status = 'approved' OR public.has_venue_membership(id, auth.uid()) OR public.is_platform_admin());
CREATE POLICY venues_member_insert ON public.venues FOR INSERT WITH CHECK (owner_user_id = auth.uid());
CREATE POLICY venues_member_update ON public.venues FOR UPDATE USING (public.has_venue_membership(id, auth.uid()));
CREATE POLICY venues_admin_all ON public.venues FOR ALL USING (public.is_platform_admin());
CREATE POLICY venues_member_delete ON public.venues FOR DELETE USING (owner_user_id = auth.uid());

-- venue_members: members can view own membership list; owner/admin manage
CREATE POLICY members_select ON public.venue_members FOR SELECT
  USING (user_id = auth.uid() OR public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());
CREATE POLICY members_insert_owner ON public.venue_members FOR INSERT
  WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));
CREATE POLICY members_delete_owner ON public.venue_members FOR DELETE
  USING (public.has_venue_membership(venue_id, auth.uid()) OR user_id = auth.uid());

-- child tables: public read only when venue published; members read/write own venue
CREATE POLICY courts_select ON public.courts FOR SELECT
  USING (is_active AND public.venue_is_published(venue_id) OR public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());
CREATE POLICY courts_member_all ON public.courts FOR ALL
  USING (public.has_venue_membership(venue_id, auth.uid())) WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));

CREATE POLICY hours_select ON public.operating_hours FOR SELECT
  USING (public.venue_is_published(venue_id) OR public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());
CREATE POLICY hours_member_all ON public.operating_hours FOR ALL
  USING (public.has_venue_membership(venue_id, auth.uid())) WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));

CREATE POLICY rules_select ON public.price_rules FOR SELECT
  USING ((public.venue_is_published(venue_id) OR public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin()) AND is_active);
CREATE POLICY rules_member_all ON public.price_rules FOR ALL
  USING (public.has_venue_membership(venue_id, auth.uid())) WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));

CREATE POLICY closures_select ON public.venue_closures FOR SELECT
  USING (public.venue_is_published(venue_id) OR public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());
CREATE POLICY closures_member_all ON public.venue_closures FOR ALL
  USING (public.has_venue_membership(venue_id, auth.uid())) WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));

-- bookings: customers read own (user_id match); guests can't read via table  -  use secure RPC lookup with token
CREATE POLICY bookings_select ON public.bookings FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.has_venue_membership(venue_id, auth.uid())
    OR public.is_platform_admin()
  );
-- Direct inserts are forbidden; all booking creation goes through the SECURITY DEFINER RPCs
CREATE POLICY bookings_insert_via_rpc_only ON public.bookings FOR INSERT WITH CHECK (false);
CREATE POLICY bookings_member_update ON public.bookings FOR UPDATE
  USING (public.has_venue_membership(venue_id, auth.uid()))
  WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));

-- holds: authenticated users may create/delete own holds; members see all
-- holds: RPC-only creation (prevents arbitrary slot-blocking DoS)
CREATE POLICY holds_insert_via_rpc_only ON public.booking_holds FOR INSERT WITH CHECK (false);
CREATE POLICY holds_member_delete ON public.booking_holds FOR DELETE
  USING (created_by = auth.uid() OR public.has_venue_membership(venue_id, auth.uid()));

-- payments/refunds/subscriptions/payment accounts: no public access
CREATE POLICY payments_member_read ON public.payments FOR SELECT
  USING (public.has_venue_membership(
    (SELECT venue_id FROM public.bookings b WHERE b.id = payments.booking_id), auth.uid()) OR public.is_platform_admin());
CREATE POLICY refunds_member_read ON public.refunds FOR SELECT
  USING (public.is_platform_admin() OR EXISTS (
    SELECT 1 FROM public.payments p
    JOIN public.bookings b ON b.id = p.booking_id
    WHERE p.id = refunds.payment_id AND public.has_venue_membership(b.venue_id, auth.uid())));
CREATE POLICY accounts_member_manage ON public.venue_payment_accounts
  FOR ALL USING (public.has_venue_membership(venue_id, auth.uid())) WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));
CREATE POLICY subscriptions_member_read ON public.subscriptions FOR SELECT
  USING (public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());
CREATE POLICY subscriptions_admin_write ON public.subscriptions FOR ALL USING (public.is_platform_admin());

-- reviews: public read for published venues; author writes; owner replies
CREATE POLICY reviews_public_read ON public.reviews FOR SELECT
  USING (is_public AND public.venue_is_published(venue_id) OR public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());
CREATE POLICY reviews_insert_verified ON public.reviews FOR INSERT
  WITH CHECK (customer_id = auth.uid());
CREATE POLICY reviews_owner_reply ON public.reviews FOR UPDATE
  USING (public.has_venue_membership(venue_id, auth.uid()));

-- audit logs: admin-only
CREATE POLICY audit_admin_read ON public.audit_logs FOR SELECT USING (public.is_platform_admin());
CREATE POLICY audit_service_write ON public.audit_logs FOR INSERT WITH CHECK (true);

-- webhook_events: service role only (no policies = no anon/auth access)

-- ---------------------------------------------------------
-- 5. Availability engine: server-side slot/price resolution + atomic hold
-- ---------------------------------------------------------

CREATE OR REPLACE FUNCTION public.resolve_booking_price(
  p_venue_id UUID,
  p_court_id UUID,
  p_date DATE,
  p_start_time TIME,
  p_duration_minutes INT
)
RETURNS TABLE (
  amount_paise BIGINT,
  applied_rule_id TEXT,
  is_peak_hour BOOLEAN
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_default_price BIGINT;
  v_best_rule RECORD;
  v_best_price BIGINT;
  v_best_score INT := -1;
  v_score INT;
  v_weekday INT := EXTRACT(DOW FROM p_date)::INT;
BEGIN
  SELECT starting_price_paise INTO v_default_price FROM public.venues WHERE id = p_venue_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'venue_not_found';
  END IF;

  FOR v_best_rule IN
    SELECT * FROM public.price_rules
    WHERE venue_id = p_venue_id AND is_active
      AND (court_id IS NULL OR court_id = p_court_id)
      AND (days_of_week IS NULL OR cardinality(days_of_week) = 0 OR v_weekday = ANY(days_of_week))
      AND (start_date IS NULL OR start_date <= p_date)
      AND (end_date IS NULL OR end_date >= p_date)
      AND (start_time IS NULL OR start_time <= p_start_time)
      AND (end_time IS NULL OR end_time > p_start_time)
  LOOP
    v_score := 0;
    IF v_best_rule.court_id = p_court_id THEN v_score := v_score + 1000; END IF;
    IF v_best_rule.rule_type = 'special_date' THEN v_score := v_score + 500;
    ELSIF v_best_rule.rule_type = 'peak_hours' THEN v_score := v_score + 300;
    ELSIF v_best_rule.rule_type IN ('weekend','weekday') THEN v_score := v_score + 100;
    END IF;
    v_score := v_score + COALESCE(v_best_rule.priority, 0);

    IF v_score > v_best_score THEN
      v_best_score := v_score;
      v_best_price := v_best_rule.price_per_hour_paise;
    END IF;
  END LOOP;

  RETURN QUERY SELECT
    COALESCE(v_best_price, v_default_price) * p_duration_minutes / 60,
    COALESCE(v_best_price::TEXT, 'venue_default'),
    COALESCE(v_best_price IS NOT NULL AND v_best_price > v_default_price, FALSE);
END;
$$;

-- Validates and creates an expiring hold. Trusts nothing from the client about price.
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
SET search_path = public AS $$
DECLARE
  v_venue RECORD;
  v_court RECORD;
  v_hours RECORD;
  v_weekday INT;
  v_ts_start TIMESTAMPTZ;
  v_ts_end TIMESTAMPTZ;
  v_hold_id UUID;
  v_price BIGINT;
  v_offending TEXT;
BEGIN
  -- 1. venue must be published
  SELECT * INTO v_venue FROM public.venues WHERE slug = p_slug AND status = 'approved';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'venue_not_published';
  END IF;

  -- 2. court belongs to venue and supports sport
  SELECT * INTO v_court FROM public.courts
  WHERE id = p_court_id AND venue_id = v_venue.id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'court_not_found';
  END IF;
  IF NOT (v_court.supported_sports @> ARRAY[p_sport_slug]) THEN
    RAISE EXCEPTION 'sport_not_supported';
  END IF;

  -- 3. within opening hours for that weekday
  v_weekday := EXTRACT(DOW FROM p_date)::INT;
  SELECT * INTO v_hours FROM public.operating_hours
  WHERE venue_id = v_venue.id AND (court_id = p_court_id OR court_id IS NULL) AND weekday = v_weekday AND NOT is_closed
  ORDER BY court_id NULLS LAST LIMIT 1;
  IF NOT FOUND OR p_start_time < v_hours.open_time OR (p_start_time + make_interval(mins => p_duration_minutes))::time > v_hours.close_time THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  -- 4. sanity: starts in the future, duration allowed (>= 15 min, <= 5h)
  v_ts_start := (p_date + p_start_time) AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata');
  v_ts_end := v_ts_start + make_interval(mins => p_duration_minutes);
  IF v_ts_start <= now() OR p_duration_minutes < 15 OR p_duration_minutes > 300 THEN
    RAISE EXCEPTION 'invalid_time_window';
  END IF;

  -- 5. conflict check against bookings, active holds and closures
  SELECT o.label INTO v_offending FROM (
    SELECT 'booking' AS label, 1 AS tr FROM public.bookings b
      WHERE b.court_id = p_court_id AND b.status IN ('held','pending_payment','confirmed','checked_in','completed')
        AND b.time_range && tstzrange(v_ts_start, v_ts_end, '[)')
    UNION ALL
    SELECT 'hold', 1 FROM public.booking_holds h
      WHERE h.court_id = p_court_id AND h.hold_expires_at > now()
        AND tstzrange(h.starts_at, h.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
    UNION ALL
    SELECT 'closure', 1 FROM public.venue_closures c
      WHERE (c.court_id = p_court_id OR c.court_id IS NULL)
        AND tstzrange(c.starts_at, c.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
    LIMIT 1
  ) o;

  IF v_offending IS NOT NULL THEN
    RAISE EXCEPTION 'slot_not_available';
  END IF;

  -- 6. server-derived price
  SELECT amount_paise INTO v_price FROM public.resolve_booking_price(v_venue.id, p_court_id, p_date, p_start_time, p_duration_minutes);

  INSERT INTO public.booking_holds (court_id, venue_id, sport_slug, starts_at, ends_at, created_by, hold_expires_at)
  VALUES (p_court_id, v_venue.id, p_sport_slug, v_ts_start, v_ts_end, auth.uid(), now() + INTERVAL '10 minutes')
  RETURNING id INTO v_hold_id;

  RETURN jsonb_build_object(
    'hold_id', v_hold_id,
    'expires_at', now() + interval '10 minutes',
    'amount_paise', v_price,
    'venue_id', v_venue.id
  );
END;
$$;

-- Expires stale holds
CREATE OR REPLACE FUNCTION public.expire_stale_holds()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_count INT;
BEGIN
  DELETE FROM public.booking_holds WHERE hold_expires_at < now() - INTERVAL '1 minute';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Converts a hold into the correct POST-HOLD state. Online methods get 'pending_payment'
-- and stay unconfirmed until webhook verification; pay_at_venue is confirmed without payment.
CREATE OR REPLACE FUNCTION public.confirm_booking_from_hold(
  p_hold_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT,
  p_team_size INT,
  p_special_requests TEXT,
  p_payment_method public.payment_method,
  p_booking_source TEXT,
  p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_hold RECORD;
  v_venue RECORD;
  v_code TEXT;
  v_booking_id UUID;
  v_amount BIGINT;
  v_status public.booking_status;
  v_pay_status public.payment_status;
  v_sport TEXT;
  v_local_date DATE;
  v_local_time TIME;
  v_duration INT;
  v_attempts INT := 0;
  v_lookup_token TEXT;
  v_lookup_hash TEXT;
BEGIN
  SELECT * INTO v_hold FROM public.booking_holds WHERE id = p_hold_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'hold_not_found';
  END IF;
  IF v_hold.hold_expires_at < now() THEN
    DELETE FROM public.booking_holds WHERE id = p_hold_id;
    RAISE EXCEPTION 'hold_expired';
  END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = v_hold.venue_id;
  v_sport := v_hold.sport_slug;
  v_local_date := (v_hold.starts_at AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata'))::date;
  v_local_time := (v_hold.starts_at AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata'))::time;
  v_duration := EXTRACT(EPOCH FROM (v_hold.ends_at - v_hold.starts_at)) / 60;
  SELECT amount_paise INTO v_amount FROM public.resolve_booking_price(v_venue.id, v_hold.court_id, v_local_date, v_local_time, v_duration);

  -- Validate payment method semantics
  IF p_payment_method = 'pay_at_venue' THEN
    v_status := 'confirmed';
    v_pay_status := 'pay_at_venue';
  ELSE
    v_status := 'pending_payment';
    v_pay_status := 'pending';
  END IF;

  IF p_user_id IS NOT NULL AND v_hold.created_by IS NOT NULL AND v_hold.created_by <> p_user_id THEN
    RAISE EXCEPTION 'hold_user_mismatch';
  END IF;

  -- generate a random code and insert; retry on the (very unlikely) collision
  <<code_loop>>
  LOOP
    v_attempts := v_attempts + 1;
    IF v_attempts > 5 THEN
      RAISE EXCEPTION 'code_generation_failed';
    END IF;
    v_code := 'TRF-' || substr(upper(md5(random()::TEXT || clock_timestamp()::TEXT)), 1, 6);
    BEGIN
      INSERT INTO public.bookings (
        public_code, venue_id, court_id, sport_slug, starts_at, ends_at,
        customer_name, customer_phone, customer_email, team_size, special_requests,
        amount_paise, total_amount_paise,
        status, payment_status, payment_method, booking_source, user_id, hold_id,
        lookup_token_hash, lookup_created_at
      ) VALUES (
        v_code, v_hold.venue_id, v_hold.court_id, v_sport, v_hold.starts_at, v_hold.ends_at,
        p_customer_name, p_customer_phone, p_customer_email, p_team_size, p_special_requests,
        v_amount, v_amount,
        v_status, v_pay_status, p_payment_method, p_booking_source, p_user_id, p_hold_id,
        v_lookup_hash, now()
      )
      RETURNING id INTO v_booking_id;
      EXIT code_loop;
    EXCEPTION WHEN unique_violation THEN
      v_booking_id := NULL; -- retry with a fresh code
    END;
  END LOOP code_loop;

  -- consume hold so it can't be reused
  DELETE FROM public.booking_holds WHERE id = p_hold_id;

  v_lookup_token := encode(gen_random_bytes(24), 'hex');
  v_lookup_hash := encode(digest(v_lookup_token, 'sha256'), 'hex');
  UPDATE public.bookings SET lookup_token_hash = v_lookup_hash, lookup_created_at = now() WHERE id = v_booking_id;

  RETURN jsonb_build_object(
    'booking_id', v_booking_id,
    'public_code', v_code,
    'amount_paise', v_amount,
    'status', v_status,
    'payment_status', v_pay_status,
    'lookup_token', v_lookup_token
  );
END;
$$;

-- Manual booking by venue staff (phone/walk-in/WhatsApp). Same pricing + conflict rules,
-- but bypasses hold (atomic insert under the same exclusions).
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
SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_is_member BOOLEAN;
  v_venue RECORD;
  v_court RECORD;
  v_hours RECORD;
  v_ts_start TIMESTAMPTZ;
  v_ts_end TIMESTAMPTZ;
  v_price BIGINT;
  v_code TEXT;
  v_booking_id UUID;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  SELECT public.has_venue_membership(p_venue_id, v_caller) INTO v_is_member;
  IF NOT v_is_member THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = p_venue_id;
  SELECT * INTO v_court FROM public.courts WHERE id = p_court_id AND venue_id = p_venue_id AND is_active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'court_not_found';
  END IF;
  IF NOT (v_court.supported_sports @> ARRAY[p_sport_slug]) THEN
    RAISE EXCEPTION 'sport_not_supported';
  END IF;

  SELECT * INTO v_hours FROM public.operating_hours
  WHERE venue_id = p_venue_id AND (court_id = p_court_id OR court_id IS NULL) AND weekday = EXTRACT(DOW FROM p_date)::INT AND NOT is_closed
  ORDER BY court_id NULLS LAST LIMIT 1;
  IF NOT FOUND OR p_start_time < v_hours.open_time OR (p_start_time + make_interval(mins => p_duration_minutes))::time > v_hours.close_time THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  v_ts_start := (p_date + p_start_time) AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata');
  v_ts_end := v_ts_start + make_interval(mins => p_duration_minutes);

  SELECT COUNT(*) > 0 INTO v_is_member FROM (
    SELECT 1 FROM public.bookings b WHERE b.court_id = p_court_id AND b.status IN ('held','pending_payment','confirmed','checked_in','completed') AND b.time_range && tstzrange(v_ts_start, v_ts_end, '[)')
    UNION ALL
    SELECT 1 FROM public.booking_holds h WHERE h.court_id = p_court_id AND h.hold_expires_at > now() AND tstzrange(h.starts_at, h.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
    UNION ALL
    SELECT 1 FROM public.venue_closures c WHERE (c.court_id = p_court_id OR c.court_id IS NULL) AND tstzrange(c.starts_at, c.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
  ) x;
  IF v_is_member THEN
    RAISE EXCEPTION 'slot_not_available';
  END IF;

  SELECT amount_paise INTO v_price FROM public.resolve_booking_price(p_venue_id, p_court_id, p_date, p_start_time, p_duration_minutes);

  FOR v_code IN
    SELECT 'TRF-' || substr(upper(md5(random()::TEXT || clock_timestamp()::TEXT)), 1, 6)
    LOOP
      BEGIN
        INSERT INTO public.bookings (
          public_code, venue_id, court_id, sport_slug, starts_at, ends_at, customer_name, customer_phone,
          special_requests, amount_paise, total_amount_paise,
          status, payment_status, payment_method, booking_source
        ) VALUES (
          v_code, p_venue_id, p_court_id, p_sport_slug, v_ts_start, v_ts_end,
          p_customer_name, p_customer_phone, p_notes, v_price, v_price,
          'confirmed', 'pay_at_venue', 'pay_at_venue'::public.payment_method, p_source
        ) RETURNING id INTO v_booking_id;
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        v_booking_id := NULL;
      END;
    END LOOP;
  IF v_booking_id IS NULL THEN
    RAISE EXCEPTION 'code_generation_failed';
  END IF;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_caller, 'create_manual_booking', 'bookings', v_booking_id, p_venue_id,
          jsonb_build_object('source', p_source, 'amount', v_price));

  RETURN jsonb_build_object('booking_id', v_booking_id, 'public_code', v_code, 'amount_paise', v_price);
END;
$$;

-- Blocks a slot without creating a customer booking (owner only)
CREATE OR REPLACE FUNCTION public.create_closure(
  p_venue_id UUID,
  p_court_id UUID,
  p_starts_at TIMESTAMPTZ,
  p_ends_at TIMESTAMPTZ,
  p_reason TEXT DEFAULT 'maintenance'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_id UUID;
BEGIN
  IF NOT public.has_venue_membership(p_venue_id, v_caller) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  INSERT INTO public.venue_closures (venue_id, court_id, starts_at, ends_at, reason, created_by)
  VALUES (p_venue_id, p_court_id, p_starts_at, p_ends_at, p_reason, v_caller)
  RETURNING id INTO v_id;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_caller, 'create_closure', 'venue_closures', v_id, p_venue_id,
          jsonb_build_object('starts', p_starts_at, 'ends', p_ends_at, 'reason', p_reason));
  RETURN v_id;
END;
$$;

-- Secure guest lookup: requires an opaque capability token, not the public code alone.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS lookup_created_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS lookup_token_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_lookup_token
  ON public.bookings(lookup_token_hash)
  WHERE lookup_token_hash IS NOT NULL;

CREATE OR REPLACE FUNCTION public.lookup_booking_secure(
  p_lookup_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_booking RECORD;
  v_token_hash TEXT;
BEGIN
  v_token_hash := encode(digest(p_lookup_token, 'sha256'), 'hex');
  SELECT to_jsonb(b) || jsonb_build_object(
    'venue_name', v.name,
    'venue_address', v.address,
    'venue_city', v.city,
    'venue_locality', v.locality,
    'google_maps_url', v.google_maps_url,
    'public_phone', v.public_phone
  )
  INTO v_booking
  FROM public.bookings b JOIN public.venues v ON v.id = b.venue_id
  WHERE b.lookup_token_hash = v_token_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;

  RETURN v_booking;
END;
$$;

-- Returns non-PII status by public code (used for the "where is my booking" entry point).
CREATE OR REPLACE FUNCTION public.check_booking_status(
  p_public_code TEXT
)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public AS $$
  SELECT jsonb_build_object(
    'exists', TRUE,
    'status', b.status,
    'payment_status', b.payment_status,
    'venue_name', v.name,
    'starts_at', b.starts_at,
    'ends_at', b.ends_at
  )
  FROM public.bookings b JOIN public.venues v ON v.id = b.venue_id
  WHERE b.public_code = check_booking_status.p_public_code;
$$;

-- Customer self-service cancellation, policy-driven refund amount (no client-supplied money)
CREATE OR REPLACE FUNCTION public.cancel_own_booking(
  p_booking_id UUID,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_b RECORD;
  v_eligible BOOLEAN;
  v_hours_remaining DOUBLE PRECISION;
  v_refund INT;
  v_refund_pct INT;
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_b FROM public.bookings
  WHERE id = p_booking_id AND (user_id = v_caller OR (user_id IS NULL AND FALSE));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF v_b.status NOT IN ('confirmed', 'pending_payment', 'held') THEN
    RAISE EXCEPTION 'invalid_state';
  END IF;

  v_refund_pct := COALESCE((
    SELECT refund_percentage FROM public.venues WHERE id = v_b.venue_id
  ), 100);
  v_hours_remaining := EXTRACT(EPOCH FROM (v_b.starts_at - now())) / 3600.0;
  v_eligible := v_hours_remaining >= COALESCE((
    SELECT cancellation_hours FROM public.venues WHERE id = v_b.venue_id
  ), 4);

  IF v_b.payment_method = 'pay_at_venue' OR v_b.payment_status = 'pending' THEN
    v_refund := 0;
  ELSIF v_eligible THEN
    -- online refund recorded as payment event; actual money moves via provider adapter
    v_refund := (v_b.total_amount_paise * v_refund_pct / 100)::INT;
  ELSE
    v_refund := 0;
  END IF;

  UPDATE public.bookings
  SET status = 'cancelled_by_customer',
      payment_status = CASE WHEN v_refund > 0 THEN 'refunded'::public.payment_status ELSE payment_status END,
      cancellation_reason = p_reason,
      cancelled_at = now(),
      updated_at = now()
  WHERE id = p_booking_id;

  IF v_refund > 0 THEN
    INSERT INTO public.payments (booking_id, provider, provider_payment_id, amount_paise, status, raw_event)
    SELECT b2.id, p.provider, p.provider_payment_id, v_b.total_amount_paise, 'refunded',
           jsonb_build_object('kind', 'refund_initiated', 'refund_paise', v_refund, 'policy_hours', v_hours_remaining)
    FROM public.payments p
    RIGHT JOIN public.bookings b2 ON b2.id = p.booking_id
    WHERE b2.id = p_booking_id
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_caller, 'cancel_booking', 'bookings', p_booking_id, v_b.venue_id,
          jsonb_build_object('reason', p_reason, 'refund_paise', v_refund, 'eligible', v_eligible));

  RETURN jsonb_build_object('cancelled', TRUE, 'refund_paise', v_refund, 'eligible', v_eligible);
END;
$$;
GRANT EXECUTE ON FUNCTION public.cancel_own_booking(UUID, TEXT) TO authenticated;

-- Function grants (must come after definitions)
GRANT EXECUTE ON FUNCTION public.create_booking_hold(TEXT, UUID, TEXT, DATE, TIME, INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_booking_secure(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_booking_status(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_manual_booking(UUID, UUID, TEXT, DATE, TIME, INT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_booking_from_hold(UUID, TEXT, TEXT, TEXT, INT, TEXT, public.payment_method, TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_closure(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.expire_stale_holds() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_booking_price(UUID, UUID, DATE, TIME, INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_venue_membership(UUID, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.venue_is_published(UUID) TO anon, authenticated;