-- ---------------------------------------------------------------------------
-- 20260412000000_unify_pg_and_razorpay_ledger_accounting.sql
-- Unifies online collected amounts across legacy `payments`, Razorpay Partner
-- `razorpay_upi_transactions` (+ `razorpay_refunds`), and PhonePe PG / Paytm
-- `venue_pg_transactions` so 30-40% online advance bookings accurately track
-- collected online advance vs remaining venue balance across check-in, passes,
-- caretaker offline collections, and daily closings.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public._booking_collected_paise(p_booking_id UUID)
RETURNS BIGINT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT GREATEST(
    COALESCE((
      SELECT sum(p.amount_paise) FROM public.payments p
      WHERE p.booking_id = p_booking_id AND p.status = 'captured'
    ), 0)
    - COALESCE((
      SELECT sum(r.amount_paise)
      FROM public.refunds r
      JOIN public.payments p ON p.id = r.payment_id
      WHERE p.booking_id = p_booking_id
        AND r.status IN ('initiated', 'completed')
    ), 0)
    + COALESCE((
      SELECT sum(rzt.amount_paise) FROM public.razorpay_upi_transactions rzt
      WHERE rzt.booking_id = p_booking_id
        AND rzt.status IN ('captured', 'partially_refunded', 'refunded')
    ), 0)
    - COALESCE((
      SELECT sum(rzr.amount_paise) FROM public.razorpay_refunds rzr
      WHERE rzr.booking_id = p_booking_id
        AND rzr.status IN ('pending', 'processed')
    ), 0)
    + COALESCE((
      SELECT sum(vpg.amount_paise) FROM public.venue_pg_transactions vpg
      WHERE vpg.booking_id = p_booking_id
        AND vpg.status = 'captured'
    ), 0)
    + COALESCE((
      SELECT sum(c.amount_paise) FROM public.offline_collections c
      WHERE c.booking_id = p_booking_id
    ), 0),
    0
  );
$$;

CREATE OR REPLACE FUNCTION public.booking_payment_summary(p_booking_id UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_b RECORD;
  v_online BIGINT;
  v_refunds BIGINT;
  v_offline BIGINT;
  v_collected BIGINT;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF NOT (
    v_b.user_id = v_caller
    OR public.has_venue_permission(v_b.venue_id, 'view_bookings')
    OR public.has_venue_permission(v_b.venue_id, 'view_finance')
    OR public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT
    COALESCE((
      SELECT sum(amount_paise) FROM public.payments
      WHERE booking_id = p_booking_id AND status = 'captured'
    ), 0)
    + COALESCE((
      SELECT sum(amount_paise) FROM public.razorpay_upi_transactions
      WHERE booking_id = p_booking_id AND status IN ('captured', 'partially_refunded', 'refunded')
    ), 0)
    + COALESCE((
      SELECT sum(amount_paise) FROM public.venue_pg_transactions
      WHERE booking_id = p_booking_id AND status = 'captured'
    ), 0)
  INTO v_online;

  SELECT
    COALESCE((
      SELECT sum(r.amount_paise)
      FROM public.refunds r
      JOIN public.payments p ON p.id = r.payment_id
      WHERE p.booking_id = p_booking_id AND r.status IN ('initiated', 'completed')
    ), 0)
    + COALESCE((
      SELECT sum(rzr.amount_paise)
      FROM public.razorpay_refunds rzr
      WHERE rzr.booking_id = p_booking_id AND rzr.status IN ('pending', 'processed')
    ), 0)
  INTO v_refunds;

  SELECT COALESCE(sum(amount_paise), 0) INTO v_offline
  FROM public.offline_collections WHERE booking_id = p_booking_id;

  v_collected := GREATEST(v_online - v_refunds + v_offline, 0);

  RETURN jsonb_build_object(
    'booking_id', v_b.id,
    'venue_id', v_b.venue_id,
    'public_code', v_b.public_code,
    'booking_status', v_b.status,
    'payment_status', v_b.payment_status,
    'total_amount_paise', v_b.total_amount_paise,
    'online_collected_paise', v_online,
    'refunds_paise', v_refunds,
    'offline_collected_paise', v_offline,
    'collected_paise', v_collected,
    'outstanding_paise', GREATEST(v_b.total_amount_paise - v_collected, 0)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public._daily_totals(
  p_venue_id UUID,
  p_date DATE
)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_tz TEXT;
  v_cash BIGINT;
  v_upi BIGINT;
  v_card BIGINT;
  v_other BIGINT;
  v_online BIGINT;
  v_refunds BIGINT;
  v_expenses BIGINT;
  v_cash_expenses BIGINT;
  v_handovers BIGINT;
  v_bookings_count INT;
  v_bookings_total BIGINT;
  v_outstanding BIGINT;
BEGIN
  SELECT COALESCE(timezone, 'Asia/Kolkata') INTO v_tz
  FROM public.venues WHERE id = p_venue_id;
  IF v_tz IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;

  SELECT
    COALESCE(sum(amount_paise) FILTER (WHERE method = 'cash'), 0),
    COALESCE(sum(amount_paise) FILTER (WHERE method = 'upi'), 0),
    COALESCE(sum(amount_paise) FILTER (WHERE method = 'card'), 0),
    COALESCE(sum(amount_paise) FILTER (WHERE method = 'other'), 0)
  INTO v_cash, v_upi, v_card, v_other
  FROM public.offline_collections
  WHERE venue_id = p_venue_id
    AND (collected_at AT TIME ZONE v_tz)::date = p_date;

  SELECT
    COALESCE((
      SELECT sum(p.amount_paise)
      FROM public.payments p
      JOIN public.bookings b ON b.id = p.booking_id
      WHERE b.venue_id = p_venue_id
        AND p.status = 'captured'
        AND (p.created_at AT TIME ZONE v_tz)::date = p_date
    ), 0)
    + COALESCE((
      SELECT sum(rzt.amount_paise)
      FROM public.razorpay_upi_transactions rzt
      WHERE rzt.venue_id = p_venue_id
        AND rzt.status IN ('captured', 'partially_refunded', 'refunded')
        AND (rzt.created_at AT TIME ZONE v_tz)::date = p_date
    ), 0)
    + COALESCE((
      SELECT sum(vpg.amount_paise)
      FROM public.venue_pg_transactions vpg
      WHERE vpg.venue_id = p_venue_id
        AND vpg.status = 'captured'
        AND (vpg.created_at AT TIME ZONE v_tz)::date = p_date
    ), 0)
  INTO v_online;

  SELECT
    COALESCE((
      SELECT sum(r.amount_paise)
      FROM public.refunds r
      JOIN public.payments p ON p.id = r.payment_id
      JOIN public.bookings b ON b.id = p.booking_id
      WHERE b.venue_id = p_venue_id
        AND r.status IN ('initiated', 'completed')
        AND (r.created_at AT TIME ZONE v_tz)::date = p_date
    ), 0)
    + COALESCE((
      SELECT sum(rzr.amount_paise)
      FROM public.razorpay_refunds rzr
      WHERE rzr.venue_id = p_venue_id
        AND rzr.status IN ('pending', 'processed')
        AND (rzr.created_at AT TIME ZONE v_tz)::date = p_date
    ), 0)
  INTO v_refunds;

  SELECT
    COALESCE(sum(amount_paise), 0),
    COALESCE(sum(amount_paise) FILTER (
      WHERE paid_via IS NOT NULL AND lower(paid_via) LIKE '%cash%'
    ), 0)
  INTO v_expenses, v_cash_expenses
  FROM public.expenses
  WHERE venue_id = p_venue_id AND spent_on = p_date;

  SELECT COALESCE(sum(amount_paise), 0) INTO v_handovers
  FROM public.cash_handovers
  WHERE venue_id = p_venue_id
    AND status = 'approved'
    AND decided_at IS NOT NULL
    AND (decided_at AT TIME ZONE v_tz)::date = p_date;

  SELECT
    count(*)::INT,
    COALESCE(sum(b.total_amount_paise), 0),
    COALESCE(sum(GREATEST(b.total_amount_paise - public._booking_collected_paise(b.id), 0)), 0)
  INTO v_bookings_count, v_bookings_total, v_outstanding
  FROM public.bookings b
  WHERE b.venue_id = p_venue_id
    AND b.status IN ('confirmed', 'checked_in', 'completed')
    AND (b.starts_at AT TIME ZONE v_tz)::date = p_date;

  RETURN jsonb_build_object(
    'business_date', p_date,
    'timezone', v_tz,
    'cash_collections_paise', v_cash,
    'upi_collections_paise', v_upi,
    'card_collections_paise', v_card,
    'other_collections_paise', v_other,
    'offline_collections_paise', v_cash + v_upi + v_card + v_other,
    'online_captured_paise', v_online,
    'refunds_paise', v_refunds,
    'expenses_paise', v_expenses,
    'cash_expenses_paise', v_cash_expenses,
    'expected_cash_paise', v_cash - v_cash_expenses,
    'bookings_count', v_bookings_count,
    'bookings_total_paise', v_bookings_total,
    'bookings_outstanding_paise', v_outstanding,
    'cash_handovers_approved_paise', v_handovers,
    'provider_settlements_included', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public._booking_collected_paise(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.booking_payment_summary(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.booking_payment_summary(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public._daily_totals(UUID, DATE) FROM PUBLIC, anon, authenticated;
