-- Forward-only: owner-scoped UPI advance collection and partial-payment correctness.
-- Money still settles to the venue merchant account; Turfly never holds funds.

-- ---------------------------------------------------------------------------
-- 1. Advance UPI QR for a confirmed booking
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_upi_qr_advance_payment(
  p_booking_id UUID,
  p_expires_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_b RECORD;
  v_venue RECORD;
  v_acct RECORD;
  v_existing RECORD;
  v_payment RECORD;
  v_ref TEXT;
  v_expires TIMESTAMPTZ;
  v_attempt INT := 0;
  v_total BIGINT;
  v_collected BIGINT;
  v_outstanding BIGINT;
  v_percent INT;
  v_amount BIGINT;
BEGIN
  IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
  IF p_booking_id IS NULL THEN RAISE EXCEPTION 'booking_not_found'; END IF;

  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF v_b.status NOT IN ('confirmed', 'pending_payment', 'checked_in') THEN
    RAISE EXCEPTION 'booking_not_pending';
  END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = v_b.venue_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'venue_not_found'; END IF;

  v_percent := COALESCE(v_venue.advance_percent, 100);
  IF v_percent < 1 OR v_percent > 100 THEN v_percent := 100; END IF;

  v_total := COALESCE(v_b.total_amount_paise, v_b.amount_paise, 0);
  IF v_total <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;

  v_collected := public._booking_collected_paise(v_b.id);
  v_outstanding := GREATEST(v_total - v_collected, 0);
  IF v_outstanding <= 0 THEN RAISE EXCEPTION 'booking_already_paid'; END IF;

  v_amount := LEAST(CEIL(v_total * v_percent / 100.0)::BIGINT, v_outstanding);
  IF v_amount <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;

  IF p_expires_at IS NOT NULL AND (p_expires_at <= now() OR p_expires_at > now() + INTERVAL '1 hour') THEN
    RAISE EXCEPTION 'invalid_expiry';
  END IF;
  v_expires := COALESCE(p_expires_at, now() + INTERVAL '15 minutes');

  SELECT * INTO v_acct
  FROM public.venue_payment_accounts
  WHERE venue_id = v_b.venue_id
    AND provider = 'upi_qr'
    AND kyc_status = 'verified'
    AND account_status = 'active'
    AND upi_vpa IS NOT NULL
    AND upi_payee_name IS NOT NULL
  ORDER BY is_default DESC, created_at DESC
  LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'merchant_not_configured'; END IF;

  UPDATE public.payments
  SET status = 'failed',
      verification_status = 'rejected',
      raw_event = COALESCE(raw_event, '{}'::jsonb) || jsonb_build_object('kind', 'upi_qr_expired', 'expired_at', now()),
      updated_at = now()
  WHERE booking_id = v_b.id
    AND provider = 'upi_qr'
    AND status = 'created'
    AND verification_status = 'pending'
    AND expires_at IS NOT NULL
    AND expires_at <= now();

  SELECT * INTO v_existing
  FROM public.payments
  WHERE booking_id = v_b.id
    AND provider = 'upi_qr'
    AND status = 'created'
    AND verification_status = 'pending'
  ORDER BY created_at DESC
  LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'payment_id', v_existing.id,
      'reference', v_existing.provider_order_id,
      'amount_paise', v_existing.amount_paise,
      'currency', v_existing.currency,
      'expires_at', v_existing.expires_at,
      'upi_vpa', v_acct.upi_vpa,
      'payee_name', v_acct.upi_payee_name,
      'advance_percent', v_percent,
      'total_amount_paise', v_total,
      'balance_paise', GREATEST(v_total - v_collected - v_existing.amount_paise, 0),
      'existing', true
    );
  END IF;

  LOOP
    v_attempt := v_attempt + 1;
    IF v_attempt > 5 THEN RAISE EXCEPTION 'reference_generation_failed'; END IF;
    v_ref := 'TFUPI' || upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 12));
    BEGIN
      INSERT INTO public.payments (
        booking_id, provider, provider_order_id, amount_paise, currency, status,
        payment_method, merchant_account_id, verification_status, expires_at
      ) VALUES (
        v_b.id, 'upi_qr', v_ref, v_amount, 'INR', 'created',
        'upi_qr', v_acct.id, 'pending', v_expires
      )
      RETURNING * INTO v_payment;
      EXIT;
    EXCEPTION WHEN unique_violation OR exclusion_violation THEN
      v_payment := NULL;
    END;
  END LOOP;

  RETURN jsonb_build_object(
    'payment_id', v_payment.id,
    'reference', v_payment.provider_order_id,
    'amount_paise', v_payment.amount_paise,
    'currency', v_payment.currency,
    'expires_at', v_payment.expires_at,
    'upi_vpa', v_acct.upi_vpa,
    'payee_name', v_acct.upi_payee_name,
    'advance_percent', v_percent,
    'total_amount_paise', v_total,
    'balance_paise', GREATEST(v_total - v_collected - v_amount, 0),
    'existing', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_upi_qr_advance_payment(UUID, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_upi_qr_advance_payment(UUID, TIMESTAMPTZ) TO service_role;

-- ---------------------------------------------------------------------------
-- 2. Manual verification must not mark a booking paid when money is partial
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_upi_payment_manually(
  p_payment_id UUID,
  p_reference TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_p RECORD;
  v_b RECORD;
  v_ref TEXT := NULLIF(trim(COALESCE(p_reference, '')), '');
  v_note TEXT := NULLIF(left(trim(COALESCE(p_note, '')), 280), '');
  v_total BIGINT;
  v_collected BIGINT;
  v_balance BIGINT;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF v_ref IS NULL OR v_ref !~ '^[A-Za-z0-9]{6,64}$' THEN RAISE EXCEPTION 'invalid_reference'; END IF;

  SELECT * INTO v_p FROM public.payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment_not_found'; END IF;

  SELECT * INTO v_b FROM public.bookings WHERE id = v_p.booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment_not_found'; END IF;

  IF NOT (
    public.has_venue_permission(v_b.venue_id, 'mark_collected')
    OR public.has_venue_permission(v_b.venue_id, 'manage_bookings')
  ) THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  IF v_p.verification_status = 'verified' AND v_p.verification_reference = v_ref THEN
    v_total := COALESCE(v_b.total_amount_paise, v_b.amount_paise, 0);
    v_collected := public._booking_collected_paise(v_b.id);
    RETURN jsonb_build_object(
      'payment_id', v_p.id,
      'booking_id', v_p.booking_id,
      'status', v_p.status,
      'verification_status', v_p.verification_status,
      'reference', v_p.verification_reference,
      'amount_paise', v_p.amount_paise,
      'amount_paid_paise', v_collected,
      'balance_paise', GREATEST(v_total - v_collected, 0),
      'duplicate', true
    );
  END IF;

  IF v_p.provider <> 'upi_qr' THEN RAISE EXCEPTION 'not_upi_qr_payment'; END IF;
  IF v_p.verification_status <> 'pending' OR v_p.status <> 'created' THEN
    RAISE EXCEPTION 'payment_already_decided';
  END IF;
  IF v_b.payment_status = 'paid' THEN RAISE EXCEPTION 'booking_already_paid'; END IF;
  IF v_p.amount_paise > GREATEST(v_b.total_amount_paise - public._booking_collected_paise(v_b.id), 0) THEN
    RAISE EXCEPTION 'amount_exceeds_outstanding';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.payments
    WHERE verification_reference = v_ref AND id <> v_p.id
  ) THEN
    RAISE EXCEPTION 'duplicate_reference';
  END IF;

  UPDATE public.payments
  SET status = 'captured',
      verification_status = 'verified',
      verified_by = v_caller,
      verified_at = now(),
      verification_reference = v_ref,
      verification_note = v_note,
      raw_event = COALESCE(raw_event, '{}'::jsonb) || jsonb_build_object(
        'kind', 'upi_qr_manual_verification',
        'reference', v_ref,
        'verified_by', v_caller,
        'verified_at', now()
      ),
      updated_at = now()
  WHERE id = v_p.id;

  v_total := COALESCE(v_b.total_amount_paise, v_b.amount_paise, 0);
  v_collected := public._booking_collected_paise(v_b.id);
  v_balance := GREATEST(v_total - v_collected, 0);

  UPDATE public.bookings
  SET status = CASE WHEN status = 'pending_payment' THEN 'confirmed'::public.booking_status ELSE status END,
      payment_status = CASE WHEN v_balance <= 0 THEN 'paid'::public.payment_status ELSE 'pending'::public.payment_status END,
      payment_expires_at = NULL,
      updated_at = now()
  WHERE id = v_b.id;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'upi_payment_manual_verified',
    'payments',
    v_p.id::text,
    v_b.venue_id,
    jsonb_build_object(
      'payment_id', v_p.id,
      'booking_id', v_p.booking_id,
      'provider', v_p.provider,
      'provider_reference', v_p.provider_order_id,
      'verification_reference', v_ref,
      'amount_paise', v_p.amount_paise,
      'balance_paise', v_balance
    )
  );

  RETURN jsonb_build_object(
    'payment_id', v_p.id,
    'booking_id', v_p.booking_id,
    'status', 'captured',
    'verification_status', 'verified',
    'reference', v_ref,
    'amount_paise', v_p.amount_paise,
    'amount_paid_paise', v_collected,
    'balance_paise', v_balance,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_upi_payment_manually(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_upi_payment_manually(UUID, TEXT, TEXT) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Provider capture is partial-payment aware and does not downgrade confirmed
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_payment_event(
  p_provider TEXT,
  p_event_id TEXT,
  p_provider_order_id TEXT,
  p_provider_payment_id TEXT,
  p_outcome TEXT,
  p_amount_paise BIGINT DEFAULT NULL,
  p_currency TEXT DEFAULT 'INR',
  p_payload JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_event RECORD;
  v_payment RECORD;
  v_booking RECORD;
  v_total BIGINT;
  v_collected BIGINT;
  v_balance BIGINT;
BEGIN
  IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
  IF p_outcome NOT IN ('captured', 'failed', 'refunded') THEN RAISE EXCEPTION 'invalid_outcome'; END IF;

  INSERT INTO public.webhook_events (provider, event_id, payload, processed, result)
  VALUES (p_provider, p_event_id, p_payload, false, NULL)
  ON CONFLICT (provider, event_id) DO NOTHING
  RETURNING * INTO v_event;

  IF v_event.id IS NULL THEN
    SELECT * INTO v_event FROM public.webhook_events
    WHERE provider = p_provider AND event_id = p_event_id
    FOR UPDATE;
    IF v_event.processed THEN
      RETURN jsonb_build_object('ok', true, 'duplicate', true);
    END IF;
  END IF;

  SELECT * INTO v_payment FROM public.payments
  WHERE provider = p_provider AND provider_order_id = p_provider_order_id
  FOR UPDATE;
  IF NOT FOUND THEN
    UPDATE public.webhook_events SET result = 'payment_not_found'
    WHERE id = v_event.id;
    RETURN jsonb_build_object('ok', true, 'matched', false);
  END IF;

  IF p_amount_paise IS NOT NULL AND p_amount_paise <> v_payment.amount_paise THEN
    UPDATE public.webhook_events SET processed = true, result = 'amount_mismatch'
    WHERE id = v_event.id;
    RAISE EXCEPTION 'amount_mismatch';
  END IF;
  IF p_currency IS NOT NULL AND upper(p_currency) <> v_payment.currency THEN
    UPDATE public.webhook_events SET processed = true, result = 'currency_mismatch'
    WHERE id = v_event.id;
    RAISE EXCEPTION 'currency_mismatch';
  END IF;

  SELECT * INTO v_booking FROM public.bookings WHERE id = v_payment.booking_id FOR UPDATE;
  v_total := COALESCE(v_booking.total_amount_paise, v_booking.amount_paise, 0);

  IF p_outcome = 'captured' THEN
    UPDATE public.payments
    SET status = 'captured', provider_payment_id = COALESCE(p_provider_payment_id, provider_payment_id),
        raw_event = p_payload, updated_at = now()
    WHERE id = v_payment.id;

    v_collected := public._booking_collected_paise(v_booking.id);
    v_balance := GREATEST(v_total - v_collected, 0);

    IF v_booking.status = 'pending_payment' AND v_balance <= 0 THEN
      UPDATE public.bookings
      SET status = 'confirmed', payment_status = 'paid', payment_expires_at = NULL, updated_at = now()
      WHERE id = v_booking.id;
    ELSIF v_booking.status IN ('confirmed', 'checked_in') THEN
      UPDATE public.bookings
      SET payment_status = CASE WHEN v_balance <= 0 THEN 'paid'::public.payment_status ELSE 'pending'::public.payment_status END,
          payment_expires_at = CASE WHEN v_balance <= 0 THEN NULL ELSE payment_expires_at END,
          updated_at = now()
      WHERE id = v_booking.id;
    END IF;
  ELSIF p_outcome = 'refunded' THEN
    UPDATE public.payments SET status = 'refunded', raw_event = p_payload, updated_at = now()
    WHERE id = v_payment.id;
    UPDATE public.bookings SET payment_status = 'refunded', updated_at = now()
    WHERE id = v_booking.id;
  ELSE
    UPDATE public.payments SET status = 'failed', raw_event = p_payload, updated_at = now()
    WHERE id = v_payment.id;
    UPDATE public.bookings
    SET payment_status = CASE
          WHEN status = 'pending_payment' THEN 'failed'::public.payment_status
          WHEN status IN ('confirmed', 'checked_in') THEN 'pending'::public.payment_status
          ELSE payment_status
        END,
        status = status,
        updated_at = now()
    WHERE id = v_booking.id;
  END IF;

  UPDATE public.webhook_events SET processed = true, result = p_outcome WHERE id = v_event.id;

  INSERT INTO public.audit_logs (action, entity, entity_id, venue_id, metadata)
  VALUES ('payment_event', 'payments', v_payment.id::text, v_booking.venue_id,
          jsonb_build_object('provider', p_provider, 'event', p_event_id, 'outcome', p_outcome));

  RETURN jsonb_build_object('ok', true, 'duplicate', false, 'booking_id', v_booking.id, 'outcome', p_outcome);
END;
$$;

REVOKE ALL ON FUNCTION public.apply_payment_event(TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_payment_event(TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB) TO service_role;
