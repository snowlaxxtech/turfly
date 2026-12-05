-- Turfly production upgrade (20260323).
-- Forward-only. Additive only: no table is dropped and no historical money row
-- is rewritten. Adds annual billing, venue branding assets, multi-page venue
-- websites, richer location data, and auditable owner finance primitives.

-- ---------------------------------------------------------------------------
-- 1. Pricing: flat plan, annual option, no free trial
-- ---------------------------------------------------------------------------
ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS annual_price_paise BIGINT
    CHECK (annual_price_paise IS NULL OR annual_price_paise >= 0),
  ADD COLUMN IF NOT EXISTS annual_list_price_paise BIGINT
    CHECK (annual_list_price_paise IS NULL OR annual_list_price_paise >= 0),
  ADD COLUMN IF NOT EXISTS billing_note TEXT;

UPDATE public.subscription_plans
SET
  name = 'Turfly Venue',
  monthly_price_paise = 149900,
  annual_price_paise = 1499900,
  annual_list_price_paise = 1798800,
  trial_days = 0,
  billing_note = 'Annual plan is 12 months for the price of 10. Two months free.',
  updated_at = now()
WHERE code IN ('starter', 'growth');

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS billing_cycle TEXT NOT NULL DEFAULT 'monthly'
    CHECK (billing_cycle IN ('monthly', 'annual')),
  ADD COLUMN IF NOT EXISTS annual_price_paise BIGINT;

-- Starting a paid plan without a trial. Owners still go live only after the
-- platform has reviewed the venue, and online money still requires a verified
-- venue merchant account.
CREATE OR REPLACE FUNCTION public.start_venue_subscription(
  p_venue_id UUID,
  p_billing_cycle TEXT DEFAULT 'monthly'
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_owner UUID;
  v_plan public.subscription_plans%ROWTYPE;
  v_existing public.subscriptions%ROWTYPE;
  v_cycle TEXT := CASE WHEN lower(COALESCE(p_billing_cycle, 'monthly')) = 'annual' THEN 'annual' ELSE 'monthly' END;
  v_price BIGINT;
  v_start TIMESTAMPTZ := now();
  v_end TIMESTAMPTZ;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT owner_user_id INTO v_owner FROM public.venues WHERE id = p_venue_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  IF v_owner <> auth.uid() AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT * INTO v_existing FROM public.subscriptions WHERE venue_id = p_venue_id;
  IF FOUND AND v_existing.status IN ('trialing', 'active', 'past_due', 'grace') THEN
    RETURN jsonb_build_object('ok', true, 'id', v_existing.id, 'status', v_existing.status, 'existing', true);
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans
  WHERE code = 'starter' AND is_active ORDER BY sort_order LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'subscription_plan_missing'; END IF;

  v_price := CASE
    WHEN v_cycle = 'annual' THEN COALESCE(v_plan.annual_price_paise, v_plan.monthly_price_paise * 10)
    ELSE v_plan.monthly_price_paise
  END;
  v_end := v_start + CASE WHEN v_cycle = 'annual' THEN INTERVAL '12 months' ELSE INTERVAL '1 month' END;

  INSERT INTO public.subscriptions (
    venue_id, plan, status, monthly_price_paise, annual_price_paise, billing_cycle,
    current_period_start, current_period_end, trial_ends_at
  ) VALUES (
    p_venue_id, v_plan.code, 'active', v_plan.monthly_price_paise,
    COALESCE(v_plan.annual_price_paise, v_plan.monthly_price_paise * 10), v_cycle,
    v_start, v_end, NULL
  )
  ON CONFLICT (venue_id) DO UPDATE
  SET plan = EXCLUDED.plan,
      status = 'active',
      monthly_price_paise = EXCLUDED.monthly_price_paise,
      annual_price_paise = EXCLUDED.annual_price_paise,
      billing_cycle = EXCLUDED.billing_cycle,
      current_period_start = EXCLUDED.current_period_start,
      current_period_end = EXCLUDED.current_period_end,
      trial_ends_at = NULL,
      cancelled_at = NULL,
      updated_at = now()
  RETURNING * INTO v_existing;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (auth.uid(), 'subscription.started', 'subscriptions', v_existing.id::TEXT, p_venue_id,
    jsonb_build_object('plan', v_plan.code, 'billing_cycle', v_cycle, 'price_paise', v_price,
                       'current_period_end', v_end));

  RETURN jsonb_build_object(
    'ok', true, 'id', v_existing.id, 'status', v_existing.status, 'plan', v_existing.plan,
    'billing_cycle', v_cycle, 'price_paise', v_price, 'current_period_end', v_end, 'existing', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.start_venue_subscription(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_venue_subscription(UUID, TEXT) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Venue branding, multi-page website and location
-- ---------------------------------------------------------------------------
ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS logo_light_url TEXT,
  ADD COLUMN IF NOT EXISTS logo_dark_url TEXT,
  ADD COLUMN IF NOT EXISTS favicon_url TEXT,
  ADD COLUMN IF NOT EXISTS promotional_banner JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS site_pages JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS google_place_id TEXT,
  ADD COLUMN IF NOT EXISTS directions_url TEXT,
  ADD COLUMN IF NOT EXISTS parking_instructions TEXT,
  ADD COLUMN IF NOT EXISTS gstin TEXT,
  ADD COLUMN IF NOT EXISTS gst_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS gst_rate_bps INT NOT NULL DEFAULT 1800
    CHECK (gst_rate_bps BETWEEN 0 AND 10000);

COMMENT ON COLUMN public.venues.promotional_banner IS
  'Owner-authored website banner: title, subtitle, image_url, cta_text, cta_url, starts_at, ends_at, offer_code, is_active.';
COMMENT ON COLUMN public.venues.site_pages IS
  'Per-page enablement and copy for the venue website (about, facilities, courts, pricing, offers, gallery, location, faq, policies).';

-- Forward-only replacement of the public projection. Existing columns keep
-- their position; new public-safe columns are appended.
CREATE OR REPLACE VIEW public.public_venues
WITH (security_invoker = true) AS
SELECT
  v.id, v.slug, v.name, v.status, v.tagline, v.about, v.locality, v.city, v.state,
  v.address, v.google_maps_url, v.lat, v.lng, v.rating, v.review_count,
  v.starting_price_paise, v.cover_image, v.gallery_images, v.amenities,
  v.public_phone, v.public_email, v.sports, v.whatsapp_greeting,
  v.cancellation_hours, v.refund_percentage, v.rain_policy, v.timezone,
  v.verified, v.featured, v.theme_color, v.logo_url, v.social_links,
  v.seo_title, v.seo_description, v.published_at, v.created_at,
  v.pincode, v.landmark, v.payment_policy, v.advance_percent, v.reschedule_hours,
  v.logo_light_url, v.logo_dark_url, v.favicon_url, v.promotional_banner, v.site_pages,
  v.google_place_id, v.directions_url, v.parking_instructions
FROM public.venues v
WHERE public.venue_is_public(v.id);
GRANT SELECT ON public.public_venues TO anon, authenticated;

REVOKE SELECT ON TABLE public.venues FROM anon;
GRANT SELECT (
  id, slug, name, status, tagline, about, locality, city, state, address,
  pincode, landmark, google_maps_url, directions_url, parking_instructions,
  google_place_id, lat, lng, rating, review_count, starting_price_paise,
  cover_image, gallery_images, public_phone, public_email, amenities,
  whatsapp_greeting, sports, cancellation_hours, refund_percentage, rain_policy,
  timezone, verified, featured, theme_color, logo_url, logo_light_url,
  logo_dark_url, favicon_url, social_links, seo_title, seo_description,
  promotional_banner, site_pages, payment_policy, advance_percent,
  reschedule_hours, published_at, created_at
) ON TABLE public.venues TO anon;

-- ---------------------------------------------------------------------------
-- 3. Payments ledger enrichment (provider fee, MDR, settlement reconciliation)
-- ---------------------------------------------------------------------------
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS provider_fee_paise BIGINT NOT NULL DEFAULT 0 CHECK (provider_fee_paise >= 0),
  ADD COLUMN IF NOT EXISTS provider_fee_gst_paise BIGINT NOT NULL DEFAULT 0 CHECK (provider_fee_gst_paise >= 0),
  ADD COLUMN IF NOT EXISTS net_settlement_paise BIGINT,
  ADD COLUMN IF NOT EXISTS settled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS reconciled_at TIMESTAMPTZ;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS gst_rate_bps INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cgst_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_paise BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_paise BIGINT NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- 4. Expenses: business records, receipts and safer access
-- ---------------------------------------------------------------------------
ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS vendor_name TEXT,
  ADD COLUMN IF NOT EXISTS reference_number TEXT,
  ADD COLUMN IF NOT EXISTS receipt_url TEXT,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE public.expenses SET paid_via = 'cash' WHERE paid_via IS NULL;

DROP POLICY IF EXISTS expenses_finance_read ON public.expenses;
CREATE POLICY expenses_finance_read ON public.expenses FOR SELECT
  USING (
    public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    OR public.has_venue_permission(venue_id, 'view_finance')
    OR public.is_platform_admin()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.expenses TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. UPI queue: reject with an audit trail
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reject_upi_payment_manually(
  p_payment_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_p RECORD;
  v_b RECORD;
  v_reason TEXT := NULLIF(left(trim(COALESCE(p_reason, '')), 280), '');
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO v_p FROM public.payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment_not_found'; END IF;
  IF v_p.provider <> 'upi_qr' THEN RAISE EXCEPTION 'not_upi_qr_payment'; END IF;
  SELECT * INTO v_b FROM public.bookings WHERE id = v_p.booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment_not_found'; END IF;
  IF NOT (
    public.has_venue_permission(v_b.venue_id, 'mark_collected')
    OR public.has_venue_permission(v_b.venue_id, 'manage_bookings')
  ) THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;
  IF v_p.status = 'captured' THEN RAISE EXCEPTION 'payment_already_captured'; END IF;
  IF v_p.verification_status = 'rejected' THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'payment_id', v_p.id, 'status', v_p.status);
  END IF;

  UPDATE public.payments
  SET status = 'failed',
      verification_status = 'rejected',
      verification_note = v_reason,
      verified_by = v_caller,
      verified_at = now(),
      raw_event = COALESCE(raw_event, '{}'::jsonb) || jsonb_build_object(
        'kind', 'upi_qr_manual_rejection',
        'reason', v_reason,
        'rejected_by', v_caller,
        'rejected_at', now()
      ),
      updated_at = now()
  WHERE id = v_p.id;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_caller, 'upi_payment_manual_rejected', 'payments', v_p.id::TEXT, v_b.venue_id,
    jsonb_build_object('payment_id', v_p.id, 'booking_id', v_p.booking_id,
                       'amount_paise', v_p.amount_paise, 'reason', v_reason));

  RETURN jsonb_build_object('ok', true, 'duplicate', false, 'payment_id', v_p.id, 'status', 'failed');
END;
$$;

REVOKE ALL ON FUNCTION public.reject_upi_payment_manually(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reject_upi_payment_manually(UUID, TEXT) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Cash management: list handovers instead of copy-pasting UUIDs
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_cash_handovers(
  p_venue_id UUID,
  p_limit INT DEFAULT 50
)
RETURNS TABLE (
  id UUID,
  amount_paise BIGINT,
  status TEXT,
  note TEXT,
  from_user UUID,
  from_user_name TEXT,
  to_user UUID,
  to_user_name TEXT,
  decided_by_name TEXT,
  requested_at TIMESTAMPTZ,
  decided_at TIMESTAMPTZ,
  can_decide BOOLEAN
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.has_venue_permission(p_venue_id, 'view_finance') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  RETURN QUERY
  SELECT
    h.id, h.amount_paise, h.status, h.note,
    h.from_user, COALESCE(fp.full_name, 'Staff')::TEXT,
    h.to_user, COALESCE(tp.full_name, 'Owner')::TEXT,
    dp.full_name::TEXT,
    h.requested_at, h.decided_at,
    (
      h.status = 'requested'
      AND h.from_user <> v_caller
      AND (
        public.has_venue_role(p_venue_id, ARRAY['owner', 'manager'])
        OR public.is_platform_admin()
      )
    )
  FROM public.cash_handovers h
  LEFT JOIN public.profiles fp ON fp.id = h.from_user
  LEFT JOIN public.profiles tp ON tp.id = h.to_user
  LEFT JOIN public.profiles dp ON dp.id = h.decided_by
  WHERE h.venue_id = p_venue_id
  ORDER BY h.requested_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
END;
$$;

REVOKE ALL ON FUNCTION public.list_cash_handovers(UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_cash_handovers(UUID, INT) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. Outstanding bookings without an N+1 from the app
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_venue_outstanding_bookings(
  p_venue_id UUID,
  p_from DATE DEFAULT NULL,
  p_to DATE DEFAULT NULL,
  p_limit INT DEFAULT 100
)
RETURNS TABLE (
  booking_id UUID,
  booking_code TEXT,
  customer_name TEXT,
  customer_phone TEXT,
  court_name TEXT,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  status TEXT,
  payment_status TEXT,
  total_paise BIGINT,
  collected_paise BIGINT,
  outstanding_paise BIGINT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_tz TEXT;
  v_from DATE;
  v_to DATE;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT (
    public.has_venue_permission(p_venue_id, 'view_finance')
    OR public.has_venue_permission(p_venue_id, 'manage_bookings')
  ) THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  SELECT COALESCE(timezone, 'Asia/Kolkata') INTO v_tz FROM public.venues WHERE id = p_venue_id;
  IF v_tz IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  v_from := COALESCE(p_from, (now() AT TIME ZONE v_tz)::date - 45);
  v_to := COALESCE(p_to, (now() AT TIME ZONE v_tz)::date + 60);

  RETURN QUERY
  SELECT
    b.id,
    b.public_code,
    b.customer_name,
    b.customer_phone,
    c.name::TEXT,
    b.starts_at,
    b.ends_at,
    b.status::TEXT,
    b.payment_status::TEXT,
    b.total_amount_paise,
    public._booking_collected_paise(b.id),
    GREATEST(b.total_amount_paise - public._booking_collected_paise(b.id), 0)
  FROM public.bookings b
  LEFT JOIN public.courts c ON c.id = b.court_id
  WHERE b.venue_id = p_venue_id
    AND b.status IN ('confirmed', 'checked_in', 'completed')
    AND (b.starts_at AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to
    AND b.total_amount_paise - public._booking_collected_paise(b.id) > 0
  ORDER BY b.starts_at ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500);
END;
$$;

REVOKE ALL ON FUNCTION public.list_venue_outstanding_bookings(UUID, DATE, DATE, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_venue_outstanding_bookings(UUID, DATE, DATE, INT) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 8. Unified, auditable transaction ledger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.list_venue_ledger(
  p_venue_id UUID,
  p_from DATE DEFAULT NULL,
  p_to DATE DEFAULT NULL,
  p_entry_type TEXT DEFAULT NULL,
  p_method TEXT DEFAULT NULL,
  p_limit INT DEFAULT 200
)
RETURNS TABLE (
  entry_id UUID,
  occurred_at TIMESTAMPTZ,
  entry_type TEXT,
  method TEXT,
  amount_paise BIGINT,
  booking_id UUID,
  booking_code TEXT,
  customer_name TEXT,
  court_name TEXT,
  actor_name TEXT,
  reference TEXT,
  note TEXT,
  status TEXT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_tz TEXT;
  v_from DATE;
  v_to DATE;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.has_venue_permission(p_venue_id, 'view_finance') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  SELECT COALESCE(timezone, 'Asia/Kolkata') INTO v_tz FROM public.venues WHERE id = p_venue_id;
  IF v_tz IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  v_from := COALESCE(p_from, (now() AT TIME ZONE v_tz)::date - 30);
  v_to := COALESCE(p_to, (now() AT TIME ZONE v_tz)::date);

  RETURN QUERY
  WITH ledger AS (
    -- Counter / cash collections
    SELECT
      oc.id AS entry_id,
      oc.collected_at AS occurred_at,
      'collection'::TEXT AS entry_type,
      oc.method::TEXT AS method,
      oc.amount_paise,
      oc.booking_id,
      b.public_code::TEXT AS booking_code,
      b.customer_name::TEXT,
      c.name::TEXT AS court_name,
      p.full_name::TEXT AS actor_name,
      NULL::TEXT AS reference,
      oc.note::TEXT,
      'recorded'::TEXT AS status
    FROM public.offline_collections oc
    LEFT JOIN public.bookings b ON b.id = oc.booking_id
    LEFT JOIN public.courts c ON c.id = b.court_id
    LEFT JOIN public.profiles p ON p.id = oc.collected_by
    WHERE oc.venue_id = p_venue_id
      AND (oc.collected_at AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to

    UNION ALL

    -- Online / UPI QR payments
    SELECT
      pay.id,
      COALESCE(pay.verified_at, pay.created_at),
      'online_payment'::TEXT,
      pay.payment_method::TEXT,
      pay.amount_paise,
      pay.booking_id,
      b.public_code::TEXT,
      b.customer_name::TEXT,
      c.name::TEXT,
      p.full_name::TEXT,
      COALESCE(pay.verification_reference, pay.provider_payment_id, pay.provider_order_id)::TEXT,
      pay.verification_note::TEXT,
      COALESCE(pay.verification_status, pay.status)::TEXT
    FROM public.payments pay
    LEFT JOIN public.bookings b ON b.id = pay.booking_id
    LEFT JOIN public.courts c ON c.id = b.court_id
    LEFT JOIN public.profiles p ON p.id = pay.verified_by
    WHERE b.venue_id = p_venue_id
      AND (COALESCE(pay.verified_at, pay.created_at) AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to

    UNION ALL

    -- Refunds
    SELECT
      r.id,
      r.created_at,
      'refund'::TEXT,
      pay.payment_method::TEXT,
      -r.amount_paise,
      pay.booking_id,
      b.public_code::TEXT,
      b.customer_name::TEXT,
      c.name::TEXT,
      p.full_name::TEXT,
      r.provider_refund_id::TEXT,
      r.reason::TEXT,
      r.status::TEXT
    FROM public.refunds r
    JOIN public.payments pay ON pay.id = r.payment_id
    LEFT JOIN public.bookings b ON b.id = pay.booking_id
    LEFT JOIN public.courts c ON c.id = b.court_id
    LEFT JOIN public.profiles p ON p.id = r.created_by
    WHERE b.venue_id = p_venue_id
      AND (r.created_at AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to

    UNION ALL

    -- Expenses (negative money out)
    SELECT
      e.id,
      (e.spent_on::timestamp AT TIME ZONE v_tz),
      'expense'::TEXT,
      COALESCE(e.paid_via, 'other')::TEXT,
      -e.amount_paise,
      NULL::UUID,
      NULL::TEXT,
      e.vendor_name::TEXT,
      NULL::TEXT,
      p.full_name::TEXT,
      e.reference_number::TEXT,
      COALESCE(e.description, e.category)::TEXT,
      'recorded'::TEXT
    FROM public.expenses e
    LEFT JOIN public.profiles p ON p.id = e.created_by
    WHERE e.venue_id = p_venue_id
      AND e.spent_on BETWEEN v_from AND v_to

    UNION ALL

    -- Cash handovers
    SELECT
      h.id,
      h.requested_at,
      'handover'::TEXT,
      'cash'::TEXT,
      h.amount_paise,
      NULL::UUID,
      NULL::TEXT,
      NULL::TEXT,
      NULL::TEXT,
      fp.full_name::TEXT,
      NULL::TEXT,
      h.note::TEXT,
      h.status::TEXT
    FROM public.cash_handovers h
    LEFT JOIN public.profiles fp ON fp.id = h.from_user
    WHERE h.venue_id = p_venue_id
      AND (h.requested_at AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to
  )
  SELECT l.entry_id, l.occurred_at, l.entry_type, l.method, l.amount_paise,
         l.booking_id, l.booking_code, l.customer_name, l.court_name,
         l.actor_name, l.reference, l.note, l.status
  FROM ledger l
  WHERE (p_entry_type IS NULL OR p_entry_type = '' OR l.entry_type = p_entry_type)
    AND (p_method IS NULL OR p_method = '' OR l.method = p_method)
  ORDER BY l.occurred_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 200), 1), 1000);
END;
$$;

REVOKE ALL ON FUNCTION public.list_venue_ledger(UUID, DATE, DATE, TEXT, TEXT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_venue_ledger(UUID, DATE, DATE, TEXT, TEXT, INT) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 9. Financial overview: booking value, collected, tax, settlement
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.venue_financial_overview(
  p_venue_id UUID,
  p_from DATE DEFAULT NULL,
  p_to DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_tz TEXT;
  v_from DATE;
  v_to DATE;
  v_today DATE;
  v_week_start DATE;
  v_month_start DATE;
  v_gst_enabled BOOLEAN;
  v_gst_rate INT;
  v_booking_value BIGINT;
  v_booking_count INT;
  v_cancelled_count INT;
  v_cancelled_value BIGINT;
  v_discounts BIGINT;
  v_promo_discounts BIGINT;
  v_recorded_tax BIGINT;
  v_outstanding BIGINT;
  v_cash BIGINT;
  v_upi_counter BIGINT;
  v_card BIGINT;
  v_other BIGINT;
  v_online BIGINT;
  v_fee BIGINT;
  v_fee_gst BIGINT;
  v_refunds BIGINT;
  v_expenses BIGINT;
  v_cash_expenses BIGINT;
  v_handovers BIGINT;
  v_estimated_tax BIGINT;
  v_collected BIGINT;
  v_periods JSONB := '{}'::jsonb;
  r RECORD;
  v_pv BIGINT;
  v_pc BIGINT;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.has_venue_permission(p_venue_id, 'view_finance') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  SELECT COALESCE(timezone, 'Asia/Kolkata'), gst_enabled, COALESCE(gst_rate_bps, 1800)
  INTO v_tz, v_gst_enabled, v_gst_rate
  FROM public.venues WHERE id = p_venue_id;
  IF v_tz IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;

  v_today := (now() AT TIME ZONE v_tz)::date;
  v_week_start := v_today - (EXTRACT(ISODOW FROM v_today)::INT - 1);
  v_month_start := date_trunc('month', v_today)::date;
  v_from := COALESCE(p_from, v_month_start);
  v_to := COALESCE(p_to, v_today);

  SELECT
    COALESCE(sum(b.total_amount_paise), 0),
    count(*)::INT,
    COALESCE(sum(b.discount_paise), 0),
    COALESCE(sum(b.promotion_discount_paise), 0),
    COALESCE(sum(b.tax_paise + b.cgst_paise + b.sgst_paise + b.igst_paise), 0),
    COALESCE(sum(GREATEST(b.total_amount_paise - public._booking_collected_paise(b.id), 0)), 0)
  INTO v_booking_value, v_booking_count, v_discounts, v_promo_discounts, v_recorded_tax, v_outstanding
  FROM public.bookings b
  WHERE b.venue_id = p_venue_id
    AND b.status IN ('confirmed', 'checked_in', 'completed')
    AND (b.starts_at AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to;

  SELECT count(*)::INT, COALESCE(sum(b.total_amount_paise), 0)
  INTO v_cancelled_count, v_cancelled_value
  FROM public.bookings b
  WHERE b.venue_id = p_venue_id
    AND b.status IN ('cancelled_by_customer', 'cancelled_by_venue', 'expired')
    AND (b.starts_at AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to;

  SELECT
    COALESCE(sum(oc.amount_paise) FILTER (WHERE oc.method = 'cash'), 0),
    COALESCE(sum(oc.amount_paise) FILTER (WHERE oc.method = 'upi'), 0),
    COALESCE(sum(oc.amount_paise) FILTER (WHERE oc.method = 'card'), 0),
    COALESCE(sum(oc.amount_paise) FILTER (WHERE oc.method = 'other'), 0)
  INTO v_cash, v_upi_counter, v_card, v_other
  FROM public.offline_collections oc
  WHERE oc.venue_id = p_venue_id
    AND (oc.collected_at AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to;

  SELECT
    COALESCE(sum(pay.amount_paise), 0),
    COALESCE(sum(pay.provider_fee_paise), 0),
    COALESCE(sum(pay.provider_fee_gst_paise), 0)
  INTO v_online, v_fee, v_fee_gst
  FROM public.payments pay
  JOIN public.bookings b ON b.id = pay.booking_id
  WHERE b.venue_id = p_venue_id
    AND pay.status = 'captured'
    AND (COALESCE(pay.verified_at, pay.created_at) AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to;

  SELECT COALESCE(sum(r.amount_paise), 0)
  INTO v_refunds
  FROM public.refunds r
  JOIN public.payments pay ON pay.id = r.payment_id
  JOIN public.bookings b ON b.id = pay.booking_id
  WHERE b.venue_id = p_venue_id
    AND r.status IN ('initiated', 'completed')
    AND (r.created_at AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to;

  SELECT
    COALESCE(sum(e.amount_paise), 0),
    COALESCE(sum(e.amount_paise) FILTER (WHERE COALESCE(lower(e.paid_via), '') LIKE '%cash%'), 0)
  INTO v_expenses, v_cash_expenses
  FROM public.expenses e
  WHERE e.venue_id = p_venue_id AND e.spent_on BETWEEN v_from AND v_to;

  SELECT COALESCE(sum(h.amount_paise), 0)
  INTO v_handovers
  FROM public.cash_handovers h
  WHERE h.venue_id = p_venue_id
    AND h.status = 'approved'
    AND h.decided_at IS NOT NULL
    AND (h.decided_at AT TIME ZONE v_tz)::date BETWEEN v_from AND v_to;

  -- Estimated tax is only surfaced when the owner has configured GST and no
  -- explicit tax amount was captured on the booking.
  v_estimated_tax := CASE
    WHEN v_gst_enabled AND v_recorded_tax = 0 AND v_gst_rate > 0
      THEN round(v_booking_value * v_gst_rate / (10000 + v_gst_rate))::BIGINT
    ELSE 0
  END;

  v_collected := v_cash + v_upi_counter + v_card + v_other + v_online;

  FOR r IN
    SELECT * FROM (VALUES
      ('today', v_today, v_today),
      ('yesterday', v_today - 1, v_today - 1),
      ('week', v_week_start, v_today),
      ('month', v_month_start, v_today)
    ) AS t(label, d_from, d_to)
  LOOP
    SELECT COALESCE(sum(b.total_amount_paise), 0)
    INTO v_pv
    FROM public.bookings b
    WHERE b.venue_id = p_venue_id
      AND b.status IN ('confirmed', 'checked_in', 'completed')
      AND (b.starts_at AT TIME ZONE v_tz)::date BETWEEN r.d_from AND r.d_to;

    SELECT
      COALESCE((
        SELECT sum(oc.amount_paise) FROM public.offline_collections oc
        WHERE oc.venue_id = p_venue_id
          AND (oc.collected_at AT TIME ZONE v_tz)::date BETWEEN r.d_from AND r.d_to
      ), 0)
      + COALESCE((
        SELECT sum(pay.amount_paise) FROM public.payments pay
        JOIN public.bookings b ON b.id = pay.booking_id
        WHERE b.venue_id = p_venue_id AND pay.status = 'captured'
          AND (COALESCE(pay.verified_at, pay.created_at) AT TIME ZONE v_tz)::date BETWEEN r.d_from AND r.d_to
      ), 0)
    INTO v_pc;

    v_periods := v_periods || jsonb_build_object(
      r.label,
      jsonb_build_object(
        'booking_value_paise', v_pv,
        'collected_paise', v_pc,
        'from', r.d_from,
        'to', r.d_to
      )
    );
  END LOOP;

  RETURN jsonb_build_object(
    'venue_id', p_venue_id,
    'from', v_from,
    'to', v_to,
    'timezone', v_tz,
    'gst_enabled', v_gst_enabled,
    'gst_rate_bps', v_gst_rate,
    'booking_value_paise', v_booking_value,
    'booking_count', v_booking_count,
    'cancelled_count', v_cancelled_count,
    'cancelled_value_paise', v_cancelled_value,
    'discounts_paise', v_discounts,
    'promotion_discounts_paise', v_promo_discounts,
    'recorded_tax_paise', v_recorded_tax,
    'estimated_tax_paise', v_estimated_tax,
    'outstanding_paise', v_outstanding,
    'cash_collections_paise', v_cash,
    'upi_counter_paise', v_upi_counter,
    'card_collections_paise', v_card,
    'other_collections_paise', v_other,
    'offline_collections_paise', v_cash + v_upi_counter + v_card + v_other,
    'online_captured_paise', v_online,
    'collected_total_paise', v_collected,
    'provider_fee_paise', v_fee,
    'provider_fee_gst_paise', v_fee_gst,
    'refunds_paise', v_refunds,
    'expenses_paise', v_expenses,
    'cash_expenses_paise', v_cash_expenses,
    'handovers_approved_paise', v_handovers,
    'net_settlement_estimate_paise', v_online - v_fee - v_fee_gst - v_refunds,
    'net_cash_paise', (v_cash + v_upi_counter + v_card + v_other) - v_cash_expenses - v_handovers,
    'net_operating_paise', v_collected - v_refunds - v_expenses,
    'periods', v_periods
  );
END;
$$;

REVOKE ALL ON FUNCTION public.venue_financial_overview(UUID, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.venue_financial_overview(UUID, DATE, DATE) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 10. Public booking pass (no PII beyond the holder's own name)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.public_booking_pass(p_lookup_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_hash TEXT;
  v_b RECORD;
  v_venue RECORD;
  v_court TEXT;
  v_collected BIGINT;
  v_maps TEXT;
BEGIN
  IF p_lookup_token IS NULL OR length(trim(p_lookup_token)) < 20 THEN
    RAISE EXCEPTION 'booking_not_found';
  END IF;
  v_hash := encode(digest(p_lookup_token, 'sha256'), 'hex');

  SELECT * INTO v_b FROM public.bookings WHERE lookup_token_hash = v_hash LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = v_b.venue_id;
  SELECT name INTO v_court FROM public.courts WHERE id = v_b.court_id;

  v_collected := public._booking_collected_paise(v_b.id);
  v_maps := COALESCE(
    NULLIF(v_venue.directions_url, ''),
    NULLIF(v_venue.google_maps_url, ''),
    CASE
      WHEN v_venue.lat IS NOT NULL AND v_venue.lng IS NOT NULL
        THEN 'https://www.google.com/maps/dir/?api=1&destination=' || v_venue.lat || ',' || v_venue.lng
      ELSE NULL
    END
  );

  RETURN jsonb_build_object(
    'code', v_b.public_code,
    'status', v_b.status,
    'payment_status', v_b.payment_status,
    'payment_method', v_b.payment_method,
    'starts_at', v_b.starts_at,
    'ends_at', v_b.ends_at,
    'court_name', v_court,
    'sport', v_b.sport_slug,
    'customer_name', v_b.customer_name,
    'total_paise', v_b.total_amount_paise,
    'discount_paise', v_b.discount_paise + v_b.promotion_discount_paise,
    'tax_paise', v_b.tax_paise,
    'collected_paise', v_collected,
    'balance_paise', GREATEST(v_b.total_amount_paise - v_collected, 0),
    'venue', jsonb_build_object(
      'id', v_venue.id,
      'name', v_venue.name,
      'slug', v_venue.slug,
      'address', v_venue.address,
      'locality', v_venue.locality,
      'city', v_venue.city,
      'state', v_venue.state,
      'pincode', v_venue.pincode,
      'landmark', v_venue.landmark,
      'phone', v_venue.public_phone,
      'logo_url', COALESCE(v_venue.logo_light_url, v_venue.logo_url),
      'favicon_url', v_venue.favicon_url,
      'theme_color', v_venue.theme_color,
      'maps_url', v_maps,
      'timezone', COALESCE(v_venue.timezone, 'Asia/Kolkata'),
      'cancellation_hours', v_venue.cancellation_hours,
      'refund_percentage', v_venue.refund_percentage,
      'rain_policy', v_venue.rain_policy,
      'reschedule_hours', v_venue.reschedule_hours
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.public_booking_pass(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_booking_pass(TEXT) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 11. Custom domain self-serve confirmation (DNS is resolved server-side)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.confirm_venue_domain_verification(
  p_domain_id UUID,
  p_token TEXT
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_row public.venue_domains%ROWTYPE;
BEGIN
  IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
  SELECT * INTO v_row FROM public.venue_domains WHERE id = p_domain_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'domain_not_found'; END IF;
  IF v_row.status = 'verified' THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'domain', v_row.domain, 'status', v_row.status);
  END IF;
  IF p_token IS NULL OR p_token <> v_row.verification_token THEN
    RAISE EXCEPTION 'verification_token_mismatch';
  END IF;

  UPDATE public.venue_domains
  SET status = 'verified', verified_at = now()
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  INSERT INTO public.audit_logs (action, entity, entity_id, venue_id, metadata)
  VALUES ('venue_domain.verified', 'venue_domains', v_row.id::TEXT, v_row.venue_id,
    jsonb_build_object('domain', v_row.domain, 'method', 'dns'));

  RETURN jsonb_build_object('ok', true, 'duplicate', false, 'domain', v_row.domain, 'status', 'verified');
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_venue_domain_verification(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_venue_domain_verification(UUID, TEXT) TO service_role;

-- ---------------------------------------------------------------------------
-- 12. Documentation
-- ---------------------------------------------------------------------------
COMMENT ON FUNCTION public.start_venue_subscription(UUID, TEXT) IS
  'Starts a paid monthly or annual subscription. There is no free trial; publishing still requires platform review.';
COMMENT ON FUNCTION public.list_venue_ledger(UUID, DATE, DATE, TEXT, TEXT, INT) IS
  'Auditable, permission-gated ledger across collections, online payments, refunds, expenses and handovers.';
COMMENT ON FUNCTION public.venue_financial_overview(UUID, DATE, DATE) IS
  'Separates booking value, money actually collected, and estimated net settlement. Requires view_finance.';
COMMENT ON FUNCTION public.public_booking_pass(TEXT) IS
  'Token-scoped booking pass. Never returns customer email or phone.';
COMMENT ON FUNCTION public.reject_upi_payment_manually(UUID, TEXT) IS
  'Rejects a pending manual UPI QR attempt with an audit trail.';
COMMENT ON FUNCTION public.list_cash_handovers(UUID, INT) IS
  'Lists cash handovers with safe actor names so approvals do not need a raw UUID paste.';
