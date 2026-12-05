-- Payment operations for the v2 upgrade.
-- Provider-agnostic records; webhook application is service-role only and idempotent.

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_provider_order_unique
  ON public.payments(provider, provider_order_id)
  WHERE provider_order_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.ensure_owner_account_for_venue()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.owner_accounts (user_id, business_name, phone, billing_email)
  SELECT NEW.owner_user_id, v.name, v.public_phone, v.public_email
  FROM public.venues v WHERE v.id = NEW.id
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS ensure_owner_account_for_venue ON public.venues;
CREATE TRIGGER ensure_owner_account_for_venue
AFTER INSERT ON public.venues
FOR EACH ROW EXECUTE FUNCTION public.ensure_owner_account_for_venue();

-- Called by the server checkout route with the service-role client.
CREATE OR REPLACE FUNCTION public.create_payment_order(
  p_booking_id UUID,
  p_provider TEXT,
  p_provider_order_id TEXT,
  p_amount_paise BIGINT,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_b RECORD;
  v_payment RECORD;
BEGIN
  IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;

  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF v_b.status <> 'pending_payment' THEN RAISE EXCEPTION 'booking_not_pending'; END IF;
  IF p_amount_paise <> v_b.total_amount_paise THEN RAISE EXCEPTION 'amount_mismatch'; END IF;

  SELECT * INTO v_payment FROM public.payments WHERE booking_id = p_booking_id ORDER BY created_at DESC LIMIT 1;
  IF FOUND AND v_payment.status = 'created' THEN
    RETURN jsonb_build_object('payment_id', v_payment.id, 'provider_order_id', v_payment.provider_order_id, 'existing', true);
  END IF;

  INSERT INTO public.payments (booking_id, provider, provider_order_id, amount_paise, currency, status, idempotency_key)
  VALUES (p_booking_id, p_provider, p_provider_order_id, p_amount_paise, 'INR', 'created', p_idempotency_key)
  ON CONFLICT (provider, provider_order_id) DO NOTHING
  RETURNING * INTO v_payment;

  IF v_payment.id IS NULL THEN
    SELECT * INTO v_payment FROM public.payments WHERE provider = p_provider AND provider_order_id = p_provider_order_id;
  END IF;

  RETURN jsonb_build_object('payment_id', v_payment.id, 'provider_order_id', v_payment.provider_order_id, 'existing', false);
END;
$$;

-- Applies a verified provider event. Invoked from the webhook route with the
-- service-role client. Event id is the idempotency key; duplicate deliveries
-- return duplicate=true without mutating bookings twice.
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
BEGIN
  IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
  IF p_outcome NOT IN ('captured', 'failed', 'refunded') THEN RAISE EXCEPTION 'invalid_outcome'; END IF;

  INSERT INTO public.webhook_events (provider, event_id, payload, processed, result)
  VALUES (p_provider, p_event_id, p_payload, false, NULL)
  ON CONFLICT (provider, event_id) DO NOTHING
  RETURNING * INTO v_event;

  IF v_event.id IS NULL THEN
    RETURN jsonb_build_object('ok', true, 'duplicate', true);
  END IF;

  SELECT * INTO v_payment FROM public.payments
  WHERE provider = p_provider AND provider_order_id = p_provider_order_id
  FOR UPDATE;
  IF NOT FOUND THEN
    UPDATE public.webhook_events SET processed = true, result = 'payment_not_found'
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

  IF p_outcome = 'captured' THEN
    UPDATE public.payments
    SET status = 'captured', provider_payment_id = COALESCE(p_provider_payment_id, provider_payment_id),
        raw_event = p_payload, updated_at = now()
    WHERE id = v_payment.id;
    IF v_booking.status = 'pending_payment' THEN
      UPDATE public.bookings
      SET status = 'confirmed', payment_status = 'paid', payment_expires_at = NULL, updated_at = now()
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
    SET payment_status = 'failed',
        status = CASE WHEN status = 'pending_payment' THEN 'pending_payment'::public.booking_status ELSE status END,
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

-- Admin reconciliation view: unresolved online payments older than 30 minutes.
CREATE OR REPLACE VIEW public.pending_online_payments AS
SELECT p.id, p.booking_id, p.provider, p.provider_order_id, p.amount_paise, p.status, p.created_at,
       b.public_code, b.starts_at, b.venue_id
FROM public.payments p JOIN public.bookings b ON b.id = p.booking_id
WHERE p.status = 'created' AND p.created_at < now() - INTERVAL '30 minutes';

REVOKE ALL ON FUNCTION public.create_payment_order(UUID, TEXT, TEXT, BIGINT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_payment_event(TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_payment_order(UUID, TEXT, TEXT, BIGINT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_payment_event(TEXT, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, JSONB) TO service_role;
