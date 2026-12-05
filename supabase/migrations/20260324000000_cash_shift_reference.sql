-- ---------------------------------------------------------------------------
-- Cash collections: optional staff shift reference
-- ---------------------------------------------------------------------------
ALTER TABLE public.offline_collections
  ADD COLUMN IF NOT EXISTS shift_reference TEXT;

COMMENT ON COLUMN public.offline_collections.shift_reference IS
  'Free-text staff shift label supplied at collection time (for example "Evening shift, Ravi"). Not a financial identifier and never used for reconciliation math.';

DROP FUNCTION IF EXISTS public.record_offline_collection(UUID, BIGINT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.record_offline_collection(
  p_booking_id UUID,
  p_amount_paise BIGINT,
  p_method TEXT,
  p_note TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_shift_reference TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_b RECORD;
  v_existing RECORD;
  v_key TEXT := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
  v_shift TEXT := NULLIF(trim(COALESCE(p_shift_reference, '')), '');
  v_collected_before BIGINT;
  v_outstanding_before BIGINT;
  v_collected_after BIGINT;
  v_outstanding_after BIGINT;
  v_row public.offline_collections%ROWTYPE;
  v_new_payment_status public.payment_status;
  v_audit_metadata JSONB;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF p_booking_id IS NULL THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  IF p_method NOT IN ('cash', 'upi', 'card', 'other') THEN RAISE EXCEPTION 'invalid_method'; END IF;
  IF v_key IS NOT NULL AND length(v_key) > 128 THEN RAISE EXCEPTION 'invalid_idempotency_key'; END IF;
  IF v_shift IS NOT NULL AND length(v_shift) > 60 THEN RAISE EXCEPTION 'invalid_shift_reference'; END IF;

  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;

  IF NOT (
    public.has_venue_permission(v_b.venue_id, 'mark_collected')
    OR public.has_venue_permission(v_b.venue_id, 'manage_bookings')
  ) THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  -- Idempotent replay is checked before the outstanding balance so a retry of
  -- an already-applied collection does not fail after the balance reaches zero.
  IF v_key IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.offline_collections
    WHERE venue_id = v_b.venue_id AND idempotency_key = v_key;
    IF FOUND THEN
      IF v_existing.booking_id IS DISTINCT FROM p_booking_id
         OR v_existing.amount_paise <> p_amount_paise
         OR v_existing.method <> p_method THEN
        RAISE EXCEPTION 'idempotency_conflict';
      END IF;
      v_collected_after := public._booking_collected_paise(p_booking_id);
      v_outstanding_after := GREATEST(v_b.total_amount_paise - v_collected_after, 0);
      RETURN jsonb_build_object(
        'ok', true,
        'duplicate', true,
        'collection_id', v_existing.id,
        'booking_id', p_booking_id,
        'venue_id', v_b.venue_id,
        'amount_paise', v_existing.amount_paise,
        'method', v_existing.method,
        'shift_reference', v_existing.shift_reference,
        'collected_paise', v_collected_after,
        'outstanding_paise', v_outstanding_after,
        'payment_status', v_b.payment_status
      );
    END IF;
  END IF;

  IF v_b.status NOT IN ('confirmed', 'checked_in', 'completed') THEN
    RAISE EXCEPTION 'invalid_booking_state';
  END IF;

  v_collected_before := public._booking_collected_paise(p_booking_id);
  v_outstanding_before := GREATEST(v_b.total_amount_paise - v_collected_before, 0);
  IF v_outstanding_before <= 0 THEN RAISE EXCEPTION 'booking_already_paid'; END IF;
  IF p_amount_paise > v_outstanding_before THEN
    RAISE EXCEPTION 'amount_exceeds_outstanding';
  END IF;

  INSERT INTO public.offline_collections
    (venue_id, booking_id, amount_paise, method, note, shift_reference, collected_by, collected_at, idempotency_key)
  VALUES
    (v_b.venue_id, p_booking_id, p_amount_paise, p_method, p_note, v_shift, v_caller, now(), v_key)
  RETURNING * INTO v_row;

  v_collected_after := public._booking_collected_paise(p_booking_id);
  v_outstanding_after := GREATEST(v_b.total_amount_paise - v_collected_after, 0);
  v_new_payment_status := CASE
    WHEN v_outstanding_after <= 0 THEN 'paid'::public.payment_status
    ELSE 'pay_at_venue'::public.payment_status
  END;

  -- total_amount_paise remains the immutable price snapshot. Only the payment
  -- status is changed; partial collections are visible through the balance RPC.
  UPDATE public.bookings
  SET payment_status = v_new_payment_status,
      updated_by = v_caller,
      updated_at = now()
  WHERE id = p_booking_id;

  v_audit_metadata := jsonb_build_object(
    'booking_id', p_booking_id,
    'amount_paise', p_amount_paise,
    'method', p_method,
    'outstanding_paise', v_outstanding_after,
    'payment_status', v_new_payment_status
  );
  IF v_row.shift_reference IS NOT NULL THEN
    v_audit_metadata := v_audit_metadata || jsonb_build_object('shift_reference', v_row.shift_reference);
  END IF;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'offline_collection.recorded',
    'offline_collections',
    v_row.id::TEXT,
    v_b.venue_id,
    v_audit_metadata
  );

  RETURN jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'collection_id', v_row.id,
    'booking_id', p_booking_id,
    'venue_id', v_b.venue_id,
    'amount_paise', v_row.amount_paise,
    'method', v_row.method,
    'shift_reference', v_row.shift_reference,
    'collected_paise', v_collected_after,
    'outstanding_paise', v_outstanding_after,
    'payment_status', v_new_payment_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_offline_collection(UUID, BIGINT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_offline_collection(UUID, BIGINT, TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;

COMMENT ON FUNCTION public.record_offline_collection(UUID, BIGINT, TEXT, TEXT, TEXT, TEXT) IS
  'Records an offline collection up to the outstanding balance. Idempotent per (venue, idempotency_key); marks payment_status paid only when fully collected. Optional shift_reference is a free-text staff label.';
