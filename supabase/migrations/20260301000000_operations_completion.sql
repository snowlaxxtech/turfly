-- Turfly v4  -  operations completion
-- Reschedule/archive, subscription lifecycle, platform settings, coupons,
-- partner allocations, notification outbox, custom domains.
-- Forward-only; requires 20260202.

ALTER TYPE public.venue_status ADD VALUE IF NOT EXISTS 'archived';

-- ---------------------------------------------------------------------------
-- 1. Bookings: coupon + reschedule columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS coupon_id UUID,
  ADD COLUMN IF NOT EXISTS coupon_code TEXT,
  ADD COLUMN IF NOT EXISTS discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (discount_paise >= 0),
  ADD COLUMN IF NOT EXISTS rescheduled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reschedule_count INT NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- 2. Platform settings (singleton, admin-managed)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  support_email TEXT,
  grace_days INT NOT NULL DEFAULT 3 CHECK (grace_days BETWEEN 0 AND 60),
  default_trial_days INT NOT NULL DEFAULT 14 CHECK (default_trial_days BETWEEN 0 AND 90),
  platform_fee_bps INT NOT NULL DEFAULT 0 CHECK (platform_fee_bps BETWEEN 0 AND 5000),
  updated_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO public.platform_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.platform_settings TO authenticated;

DROP POLICY IF EXISTS settings_admin_read ON public.platform_settings;
CREATE POLICY settings_admin_all ON public.platform_settings FOR ALL
  USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- 3. Coupons
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  code TEXT NOT NULL CHECK (code ~ '^[A-Z0-9_-]{3,24}$'),
  label TEXT,
  discount_percent INT NOT NULL CHECK (discount_percent BETWEEN 1 AND 100),
  max_discount_paise BIGINT CHECK (max_discount_paise IS NULL OR max_discount_paise > 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  max_redemptions INT CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  redemption_count INT NOT NULL DEFAULT 0 CHECK (redemption_count >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_coupons_venue_code ON public.coupons(venue_id, upper(code));
CREATE INDEX IF NOT EXISTS idx_coupons_active ON public.coupons(venue_id, is_active);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_coupon_fkey') THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_coupon_fkey FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  discount_paise BIGINT NOT NULL CHECK (discount_paise >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (coupon_id, booking_id)
);

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coupons TO authenticated;
GRANT SELECT ON public.coupon_redemptions TO authenticated;

DROP POLICY IF EXISTS coupons_member_all ON public.coupons;
CREATE POLICY coupons_member_all ON public.coupons FOR ALL
  USING (public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin())
  WITH CHECK (public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());
DROP POLICY IF EXISTS coupon_redemptions_member_read ON public.coupon_redemptions;
CREATE POLICY coupon_redemptions_member_read ON public.coupon_redemptions FOR SELECT
  USING (
    public.is_platform_admin()
    OR EXISTS (SELECT 1 FROM public.coupons c WHERE c.id = coupon_redemptions.coupon_id AND public.has_venue_membership(c.venue_id, auth.uid()))
  );

-- ---------------------------------------------------------------------------
-- 4. Partners (calculated allocations only; never a bank transfer claim)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.partners (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  share_bps INT NOT NULL CHECK (share_bps BETWEEN 0 AND 10000),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.partner_allocations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  partner_id UUID NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  status TEXT NOT NULL DEFAULT 'calculated' CHECK (status IN ('calculated', 'settled_manually', 'void')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (partner_id, booking_id)
);
CREATE INDEX IF NOT EXISTS idx_partner_allocations_partner ON public.partner_allocations(partner_id, status);

ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_allocations ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partners TO authenticated;
GRANT SELECT ON public.partner_allocations TO authenticated;

DROP POLICY IF EXISTS partners_member_all ON public.partners;
CREATE POLICY partners_member_all ON public.partners FOR ALL
  USING (public.has_venue_membership(venue_id, auth.uid()))
  WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));
DROP POLICY IF EXISTS allocations_member_read ON public.partner_allocations;
CREATE POLICY allocations_member_read ON public.partner_allocations FOR SELECT
  USING (
    public.is_platform_admin()
    OR EXISTS (SELECT 1 FROM public.partners p WHERE p.id = partner_allocations.partner_id AND public.has_venue_membership(p.venue_id, auth.uid()))
  );

CREATE OR REPLACE FUNCTION public.allocate_partner_shares()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'confirmed' AND COALESCE(NEW.total_amount_paise, 0) > 0 THEN
    UPDATE public.partner_allocations pa
    SET amount_paise = (NEW.total_amount_paise * p.share_bps / 10000)
    FROM public.partners p
    WHERE pa.partner_id = p.id AND pa.booking_id = NEW.id AND pa.status = 'calculated';

    INSERT INTO public.partner_allocations (partner_id, booking_id, amount_paise, status)
    SELECT p.id, NEW.id, (NEW.total_amount_paise * p.share_bps / 10000), 'calculated'
    FROM public.partners p
    WHERE p.venue_id = NEW.venue_id AND p.is_active
    ON CONFLICT (partner_id, booking_id) DO UPDATE
      SET amount_paise = EXCLUDED.amount_paise
      WHERE public.partner_allocations.status = 'calculated';
  ELSIF NEW.status IN ('cancelled_by_customer', 'cancelled_by_venue', 'expired', 'no_show') THEN
    UPDATE public.partner_allocations SET status = 'void' WHERE booking_id = NEW.id AND status = 'calculated';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS bookings_allocate_partners ON public.bookings;
CREATE TRIGGER bookings_allocate_partners
AFTER INSERT OR UPDATE OF status, total_amount_paise ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.allocate_partner_shares();

-- ---------------------------------------------------------------------------
-- 5. Notification outbox (email provider optional)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp', 'sms')),
  recipient TEXT NOT NULL,
  subject TEXT,
  body TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'skipped')),
  provider TEXT,
  error TEXT,
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_outbox_status ON public.notification_outbox(status, created_at DESC);
ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.notification_outbox TO authenticated;
DROP POLICY IF EXISTS outbox_admin_read ON public.notification_outbox;
CREATE POLICY outbox_admin_read ON public.notification_outbox FOR SELECT USING (public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- 6. Venue domains (custom domains; DNS/SSL manual)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_domains (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  domain CITEXT NOT NULL UNIQUE,
  verification_token TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_venue_domains_verified ON public.venue_domains(domain) WHERE status = 'verified';
ALTER TABLE public.venue_domains ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.venue_domains TO authenticated;
GRANT SELECT ON public.venue_domains TO anon;
DROP POLICY IF EXISTS domains_public_verified ON public.venue_domains;
CREATE POLICY domains_public_verified ON public.venue_domains FOR SELECT
  USING (status = 'verified');
DROP POLICY IF EXISTS domains_member_manage ON public.venue_domains;
CREATE POLICY domains_member_manage ON public.venue_domains FOR ALL
  USING (public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin())
  WITH CHECK (public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- 7. Reschedule / archive / lifecycle / settings RPCs
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reschedule_booking(
  p_booking_id UUID,
  p_date DATE,
  p_start_time TIME,
  p_duration_minutes INT
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_b RECORD;
  v_venue RECORD;
  v_court RECORD;
  v_hours RECORD;
  v_member BOOLEAN;
  v_starts TIMESTAMPTZ;
  v_ends TIMESTAMPTZ;
  v_price RECORD;
  v_conflict BOOLEAN;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  v_member := public.has_venue_membership(v_b.venue_id, v_caller);
  IF NOT (v_member OR v_b.user_id = v_caller) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF v_b.status <> 'confirmed' THEN RAISE EXCEPTION 'invalid_state'; END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = v_b.venue_id;
  IF NOT v_member AND NOT public.venue_is_public(v_venue.id) THEN RAISE EXCEPTION 'venue_not_published'; END IF;

  IF NOT v_member THEN
    IF v_b.starts_at - now() < make_interval(hours => COALESCE(v_venue.cancellation_hours, 4)) THEN
      RAISE EXCEPTION 'reschedule_window_closed';
    END IF;
  END IF;

  SELECT * INTO v_court FROM public.courts WHERE id = v_b.court_id;
  SELECT * INTO v_hours FROM public.operating_hours
  WHERE venue_id = v_venue.id AND (court_id = v_b.court_id OR court_id IS NULL)
    AND weekday = EXTRACT(DOW FROM p_date)::INT AND NOT is_closed
  ORDER BY court_id NULLS LAST LIMIT 1;
  IF NOT FOUND OR p_start_time < v_hours.open_time
     OR (p_start_time + make_interval(mins => p_duration_minutes))::time > v_hours.close_time THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  v_starts := (p_date + p_start_time) AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata');
  v_ends := v_starts + make_interval(mins => p_duration_minutes);
  IF v_starts <= now() OR p_duration_minutes < 15 OR p_duration_minutes > 300 THEN
    RAISE EXCEPTION 'invalid_time_window';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_b.court_id::TEXT, 0));

  SELECT EXISTS (
    SELECT 1 FROM public.bookings x
    WHERE x.court_id = v_b.court_id AND x.id <> v_b.id
      AND x.status IN ('held','pending_payment','confirmed','checked_in','completed')
      AND x.time_range && tstzrange(v_starts, v_ends, '[)')
    UNION ALL
    SELECT 1 FROM public.booking_holds h
    WHERE h.court_id = v_b.court_id AND h.hold_expires_at > now()
      AND tstzrange(h.starts_at, h.ends_at, '[)') && tstzrange(v_starts, v_ends, '[)')
    UNION ALL
    SELECT 1 FROM public.venue_closures c
    WHERE (c.court_id = v_b.court_id OR c.court_id IS NULL)
      AND tstzrange(c.starts_at, c.ends_at, '[)') && tstzrange(v_starts, v_ends, '[)')
  ) INTO v_conflict;
  IF v_conflict THEN RAISE EXCEPTION 'slot_not_available'; END IF;

  SELECT * INTO v_price FROM public.resolve_booking_price(v_venue.id, v_b.court_id, p_date, p_start_time, p_duration_minutes);

  IF v_b.payment_status = 'paid' AND v_price.amount_paise <> v_b.total_amount_paise THEN
    RAISE EXCEPTION 'paid_reschedule_price_mismatch';
  END IF;

  UPDATE public.bookings
  SET starts_at = v_starts,
      ends_at = v_ends,
      amount_paise = v_price.amount_paise,
      total_amount_paise = v_price.amount_paise,
      discount_paise = 0,
      coupon_id = NULL,
      coupon_code = NULL,
      applied_rule_id = v_price.rule_id,
      applied_rule_name = v_price.rule_name,
      pricing_snapshot = jsonb_build_object('amount_paise', v_price.amount_paise, 'rule_id', v_price.rule_id, 'rule_name', v_price.rule_name, 'priced_at', now(), 'rescheduled', true),
      rescheduled_at = now(),
      reschedule_count = reschedule_count + 1,
      updated_by = v_caller,
      updated_at = now()
  WHERE id = p_booking_id;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_caller, 'reschedule_booking', 'bookings', p_booking_id, v_b.venue_id,
          jsonb_build_object('from', v_b.starts_at, 'to', v_starts, 'amount', v_price.amount_paise));

  RETURN jsonb_build_object(
    'booking_id', p_booking_id,
    'starts_at', v_starts,
    'ends_at', v_ends,
    'amount_paise', v_price.amount_paise
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.owner_archive_venue(p_venue_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_role TEXT;
  v_owner UUID;
  v_future INT;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT owner_user_id INTO v_owner FROM public.venues WHERE id = p_venue_id;
  SELECT role::TEXT INTO v_role FROM public.venue_members WHERE venue_id = p_venue_id AND user_id = v_caller;
  IF NOT (v_owner = v_caller OR v_role IN ('owner', 'manager')) THEN RAISE EXCEPTION 'not_authorized'; END IF;

  SELECT count(*) INTO v_future FROM public.bookings
  WHERE venue_id = p_venue_id AND status IN ('pending_payment','confirmed','checked_in') AND starts_at > now();
  IF v_future > 0 THEN RAISE EXCEPTION 'future_bookings_exist'; END IF;

  UPDATE public.venues SET status = 'archived', archived_at = now(), updated_at = now() WHERE id = p_venue_id;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id)
  VALUES (v_caller, 'archive_venue', 'venues', p_venue_id, p_venue_id);
  RETURN jsonb_build_object('ok', true, 'status', 'archived');
END;
$$;

CREATE OR REPLACE FUNCTION public.run_subscription_lifecycle()
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_grace INT := 3;
  v_past_due INT := 0;
  v_suspended INT := 0;
  v_expired INT := 0;
BEGIN
  IF NOT (public.is_platform_admin() OR auth.role() = 'service_role') THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT grace_days INTO v_grace FROM public.platform_settings WHERE id = 1;

  UPDATE public.subscriptions
  SET status = 'past_due',
      grace_until = COALESCE(current_period_end, now()) + make_interval(days => v_grace),
      updated_at = now()
  WHERE status IN ('trialing', 'active')
    AND current_period_end IS NOT NULL AND current_period_end < now();
  GET DIAGNOSTICS v_past_due = ROW_COUNT;

  UPDATE public.subscriptions
  SET status = 'suspended', updated_at = now()
  WHERE status IN ('past_due', 'grace') AND COALESCE(grace_until, current_period_end, now()) < now();
  GET DIAGNOSTICS v_suspended = ROW_COUNT;

  UPDATE public.subscriptions
  SET status = 'expired', updated_at = now()
  WHERE status = 'suspended' AND current_period_end IS NOT NULL AND current_period_end < now() - INTERVAL '60 days';
  GET DIAGNOSTICS v_expired = ROW_COUNT;

  INSERT INTO public.audit_logs (action, entity, metadata)
  VALUES ('subscription_lifecycle', 'subscriptions',
          jsonb_build_object('past_due', v_past_due, 'suspended', v_suspended, 'expired', v_expired));
  RETURN jsonb_build_object('past_due', v_past_due, 'suspended', v_suspended, 'expired', v_expired);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_platform_settings(
  p_support_email TEXT,
  p_grace_days INT,
  p_default_trial_days INT,
  p_platform_fee_bps INT
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  UPDATE public.platform_settings
  SET support_email = p_support_email,
      grace_days = p_grace_days,
      default_trial_days = p_default_trial_days,
      platform_fee_bps = p_platform_fee_bps,
      updated_by = auth.uid(),
      updated_at = now()
  WHERE id = 1;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, metadata)
  VALUES (auth.uid(), 'update_platform_settings', 'platform_settings', '1',
          jsonb_build_object('grace_days', p_grace_days, 'default_trial_days', p_default_trial_days, 'fee_bps', p_platform_fee_bps));
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_verify_venue_domain(p_domain_id UUID, p_status TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF p_status NOT IN ('verified', 'rejected', 'pending') THEN RAISE EXCEPTION 'invalid_status'; END IF;
  UPDATE public.venue_domains
  SET status = p_status, verified_at = CASE WHEN p_status = 'verified' THEN now() ELSE NULL END
  WHERE id = p_domain_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'domain_not_found'; END IF;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, metadata)
  VALUES (auth.uid(), 'verify_venue_domain', 'venue_domains', p_domain_id::TEXT, jsonb_build_object('status', p_status));
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ---------------------------------------------------------------------------
-- 8. Venue guard: allow owner archive transition
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.venues_guard_member_changes()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF COALESCE(auth.role(), '') NOT IN ('authenticated', 'anon') OR public.is_platform_admin() THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.owner_user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'owner_mismatch'; END IF;
    IF NEW.status <> 'draft' OR NEW.verified OR NEW.featured THEN RAISE EXCEPTION 'venue_must_start_as_draft'; END IF;
    IF EXISTS (SELECT 1 FROM public.reserved_slugs rs WHERE rs.slug = NEW.slug) THEN RAISE EXCEPTION 'slug_reserved'; END IF;
    RETURN NEW;
  END IF;

  IF NOT public.has_venue_membership(OLD.id, auth.uid()) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN RAISE EXCEPTION 'owner_change_forbidden'; END IF;

  IF TG_OP = 'UPDATE' AND NEW.status = 'archived' THEN
    IF NOT (OLD.owner_user_id = auth.uid() OR EXISTS (
      SELECT 1 FROM public.venue_members m WHERE m.venue_id = OLD.id AND m.user_id = auth.uid() AND m.role IN ('owner','manager')
    )) THEN
      RAISE EXCEPTION 'not_authorized';
    END IF;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'pending_review' AND OLD.status = 'draft' THEN
      NULL; -- owner submission
    ELSIF NEW.status = 'archived' AND OLD.status IN ('draft', 'rejected', 'approved', 'suspended') THEN
      NULL; -- owner archive (RPC checks role/bookings)
    ELSE
      RAISE EXCEPTION 'status_change_requires_admin';
    END IF;
  END IF;

  IF NEW.verified IS DISTINCT FROM OLD.verified
     OR NEW.featured IS DISTINCT FROM OLD.featured
     OR NEW.rating IS DISTINCT FROM OLD.rating
     OR NEW.review_count IS DISTINCT FROM OLD.review_count
     OR NEW.published_at IS DISTINCT FROM OLD.published_at
     OR NEW.review_notes IS DISTINCT FROM OLD.review_notes THEN
    RAISE EXCEPTION 'admin_fields_forbidden';
  END IF;

  IF EXISTS (SELECT 1 FROM public.reserved_slugs rs WHERE rs.slug = NEW.slug) THEN RAISE EXCEPTION 'slug_reserved'; END IF;

  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 9. Confirm-from-hold with optional coupon (gross kept, discount stored)
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.confirm_booking_from_hold(UUID, TEXT, TEXT, TEXT, INT, TEXT, public.payment_method, TEXT, UUID);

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
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_hold RECORD;
  v_venue RECORD;
  v_code TEXT;
  v_booking_id UUID;
  v_gross BIGINT;
  v_discount BIGINT := 0;
  v_net BIGINT;
  v_status public.booking_status;
  v_pay_status public.payment_status;
  v_attempts INT := 0;
  v_lookup_token TEXT;
  v_lookup_hash TEXT;
  v_expires TIMESTAMPTZ;
  v_coupon RECORD;
  v_coupon_id UUID;
  v_coupon_code TEXT;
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
    v_expires := now() + INTERVAL '30 minutes';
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
        jsonb_build_object('amount_paise', v_gross, 'discount_paise', v_discount, 'net_paise', v_net, 'rule_id', v_hold.applied_rule_id, 'rule_name', v_hold.applied_rule_name, 'priced_at', now()),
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
    'status', v_status,
    'payment_status', v_pay_status,
    'lookup_token', v_lookup_token,
    'payment_expires_at', v_expires
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 10. Grants
-- ---------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.reschedule_booking(UUID, DATE, TIME, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owner_archive_venue(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.run_subscription_lifecycle() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_platform_settings(TEXT, INT, INT, INT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_verify_venue_domain(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_booking_from_hold(UUID, TEXT, TEXT, TEXT, INT, TEXT, public.payment_method, TEXT, UUID, TEXT) TO anon, authenticated;

-- Domain resolution for middleware (slug is non-sensitive; page still enforces publication).
CREATE OR REPLACE FUNCTION public.resolve_venue_domain(p_host TEXT)
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT v.slug
  FROM public.venue_domains d
  JOIN public.venues v ON v.id = d.venue_id
  WHERE lower(d.domain) = lower(p_host) AND d.status = 'verified'
  LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.resolve_venue_domain(TEXT) TO anon, authenticated;
GRANT ALL ON public.notification_outbox TO service_role;
GRANT ALL ON public.venue_domains TO service_role;
GRANT ALL ON public.coupons TO service_role;
GRANT ALL ON public.coupon_redemptions TO service_role;
GRANT ALL ON public.partners TO service_role;
GRANT ALL ON public.partner_allocations TO service_role;
-- Service-role privileges for webhooks/jobs (RLS bypass still enforced by role).
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;