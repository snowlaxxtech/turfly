-- Cashfree live-adapter support and dynamic merchant UPI QR payments.
-- Forward-only and additive: existing payments/refunds/settlements stay in use.
-- `payments` is the payment-attempt/order record; `webhook_events` is the
-- provider-event log; `audit_logs` records manual verification actions.

-- ---------------------------------------------------------------------------
-- 1. Payment attempt state: provider list, method and manual verification
-- ---------------------------------------------------------------------------
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_provider_check;
ALTER TABLE public.payments ADD CONSTRAINT payments_provider_check
  CHECK (provider IN ('pay_at_venue', 'razorpay', 'cashfree', 'stripe', 'upi_qr'));

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS merchant_account_id UUID REFERENCES public.venue_payment_accounts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'not_required',
  ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verification_reference TEXT,
  ADD COLUMN IF NOT EXISTS verification_note TEXT,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_payment_method_check
  CHECK (payment_method IS NULL OR payment_method IN ('upi', 'upi_qr', 'card', 'netbanking', 'wallet', 'pay_at_venue'));

ALTER TABLE public.payments
  ADD CONSTRAINT payments_verification_status_check
  CHECK (verification_status IN ('not_required', 'pending', 'verified', 'rejected'));

ALTER TABLE public.payments
  ADD CONSTRAINT payments_manual_verification_fields_check
  CHECK (
    verification_status <> 'verified'
    OR (verified_by IS NOT NULL AND verified_at IS NOT NULL AND verification_reference IS NOT NULL)
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_verification_reference_unique
  ON public.payments(verification_reference)
  WHERE verification_reference IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_one_pending_upi_qr
  ON public.payments(booking_id)
  WHERE provider = 'upi_qr' AND status = 'created' AND verification_status = 'pending';

CREATE INDEX IF NOT EXISTS idx_payments_pending_upi_qr_expiry
  ON public.payments(expires_at)
  WHERE provider = 'upi_qr' AND verification_status = 'pending';

COMMENT ON COLUMN public.payments.provider_order_id IS
  'Provider order id. For provider=upi_qr this is the server-generated UPI transaction reference.';
COMMENT ON COLUMN public.payments.verification_reference IS
  'Bank/UPI UTR or provider reference entered by authorised staff. Never a PIN, card or bank credential.';

-- ---------------------------------------------------------------------------
-- 2. Venue merchant account/provider state (no bank credentials)
-- ---------------------------------------------------------------------------
ALTER TABLE public.venue_payment_accounts DROP CONSTRAINT IF EXISTS venue_payment_accounts_provider_check;
ALTER TABLE public.venue_payment_accounts ADD CONSTRAINT venue_payment_accounts_provider_check
  CHECK (provider IN ('razorpay', 'cashfree', 'stripe', 'upi_qr'));

ALTER TABLE public.venue_payment_accounts
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS upi_vpa TEXT,
  ADD COLUMN IF NOT EXISTS upi_payee_name TEXT,
  ADD COLUMN IF NOT EXISTS capabilities JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.venue_payment_accounts
  ADD CONSTRAINT venue_payment_accounts_account_status_check
  CHECK (account_status IN ('pending', 'active', 'suspended', 'rejected'));

ALTER TABLE public.venue_payment_accounts
  ADD CONSTRAINT venue_payment_accounts_upi_vpa_format_check
  CHECK (upi_vpa IS NULL OR upi_vpa ~ '^[A-Za-z0-9._-]{2,256}@[A-Za-z]{2,64}$');

ALTER TABLE public.venue_payment_accounts
  ADD CONSTRAINT venue_payment_accounts_upi_required_check
  CHECK (provider <> 'upi_qr' OR (upi_vpa IS NOT NULL AND upi_payee_name IS NOT NULL));

CREATE INDEX IF NOT EXISTS idx_venue_payment_accounts_active
  ON public.venue_payment_accounts(venue_id, provider, account_status)
  WHERE account_status = 'active';

COMMENT ON COLUMN public.venue_payment_accounts.upi_vpa IS
  'Public merchant UPI address used in a dynamic QR. Not a bank account number, PIN or API secret.';
COMMENT ON COLUMN public.venue_payment_accounts.capabilities IS
  'Provider/merchant capability snapshot. Secrets must never be stored here.';

-- ---------------------------------------------------------------------------
-- 3. Provider capability matrix (no credentials)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_provider_capabilities (
  provider TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  methods TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  online_checkout BOOLEAN NOT NULL DEFAULT false,
  pay_at_venue BOOLEAN NOT NULL DEFAULT false,
  upi_qr BOOLEAN NOT NULL DEFAULT false,
  order_status BOOLEAN NOT NULL DEFAULT false,
  refunds BOOLEAN NOT NULL DEFAULT false,
  webhooks BOOLEAN NOT NULL DEFAULT false,
  requires_credentials BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.payment_provider_capabilities
  (provider, display_name, methods, online_checkout, pay_at_venue, upi_qr, order_status, refunds, webhooks, requires_credentials, notes)
VALUES
  ('pay_at_venue', 'Pay at venue', ARRAY['pay_at_venue']::TEXT[], false, true, false, false, false, false, false,
   'Counter/cash collection; no online order or webhook.'),
  ('upi_qr', 'Dynamic merchant UPI QR', ARRAY['upi','pay_at_venue']::TEXT[], false, true, true, false, false, false, true,
   'Server-generated UPI intent. Never auto-captured; authorised staff verify the UTR.'),
  ('razorpay', 'Razorpay', ARRAY['upi','card','netbanking','wallet','pay_at_venue']::TEXT[], true, true, false, true, true, true, true,
   'REST orders, webhook HMAC, status and refunds. Enabled only with keys.'),
  ('cashfree', 'Cashfree Payments', ARRAY['upi','card','netbanking','wallet','pay_at_venue']::TEXT[], true, true, false, true, true, true, true,
   'REST orders, base64 HMAC webhook, status and refunds. Enabled only with keys.'),
  ('mock', 'Mock (development only)', ARRAY['upi','card','pay_at_venue']::TEXT[], true, true, false, false, false, true, false,
   'Rejected in production builds.')
ON CONFLICT (provider) DO NOTHING;

ALTER TABLE public.payment_provider_capabilities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS provider_capabilities_read ON public.payment_provider_capabilities;
CREATE POLICY provider_capabilities_read ON public.payment_provider_capabilities
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS provider_capabilities_admin_write ON public.payment_provider_capabilities;
CREATE POLICY provider_capabilities_admin_write ON public.payment_provider_capabilities
  FOR ALL USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

REVOKE ALL ON TABLE public.payment_provider_capabilities FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.payment_provider_capabilities TO authenticated;
GRANT ALL ON TABLE public.payment_provider_capabilities TO service_role;

-- ---------------------------------------------------------------------------
-- 4. Create/reuse a pending dynamic UPI QR payment (service role only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_upi_qr_payment(
  p_booking_id UUID,
  p_expires_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_b RECORD;
  v_acct RECORD;
  v_existing RECORD;
  v_payment RECORD;
  v_ref TEXT;
  v_expires TIMESTAMPTZ;
  v_attempt INT := 0;
BEGIN
  IF auth.role() <> 'service_role' THEN RAISE EXCEPTION 'service_role_required'; END IF;
  IF p_booking_id IS NULL THEN RAISE EXCEPTION 'booking_not_found'; END IF;

  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF v_b.status <> 'pending_payment' THEN RAISE EXCEPTION 'booking_not_pending'; END IF;
  IF v_b.total_amount_paise IS NULL OR v_b.total_amount_paise <= 0 THEN
    RAISE EXCEPTION 'invalid_amount';
  END IF;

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
        v_b.id, 'upi_qr', v_ref, v_b.total_amount_paise, 'INR', 'created',
        'upi_qr', v_acct.id, 'pending', v_expires
      )
      RETURNING * INTO v_payment;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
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
    'existing', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_upi_qr_payment(UUID, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_upi_qr_payment(UUID, TIMESTAMPTZ) TO service_role;

-- ---------------------------------------------------------------------------
-- 5. Authorised staff manual verification (never automatic)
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
    RETURN jsonb_build_object(
      'payment_id', v_p.id,
      'booking_id', v_p.booking_id,
      'status', v_p.status,
      'verification_status', v_p.verification_status,
      'reference', v_p.verification_reference,
      'amount_paise', v_p.amount_paise,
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

  UPDATE public.bookings
  SET status = CASE WHEN status = 'pending_payment' THEN 'confirmed'::public.booking_status ELSE status END,
      payment_status = 'paid',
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
      'amount_paise', v_p.amount_paise
    )
  );

  RETURN jsonb_build_object(
    'payment_id', v_p.id,
    'booking_id', v_p.booking_id,
    'status', 'captured',
    'verification_status', 'verified',
    'reference', v_ref,
    'amount_paise', v_p.amount_paise,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_upi_payment_manually(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_upi_payment_manually(UUID, TEXT, TEXT) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. create_payment_order keeps its contract but records pending UPI QR state
-- ---------------------------------------------------------------------------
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
    RETURN jsonb_build_object(
      'payment_id', v_payment.id,
      'provider_order_id', v_payment.provider_order_id,
      'verification_status', v_payment.verification_status,
      'existing', true
    );
  END IF;

  INSERT INTO public.payments (
    booking_id, provider, provider_order_id, amount_paise, currency, status, idempotency_key,
    payment_method, verification_status, expires_at
  )
  VALUES (
    p_booking_id, p_provider, p_provider_order_id, p_amount_paise, 'INR', 'created', p_idempotency_key,
    CASE WHEN p_provider = 'upi_qr' THEN 'upi_qr' ELSE NULL END,
    CASE WHEN p_provider = 'upi_qr' THEN 'pending' ELSE 'not_required' END,
    CASE WHEN p_provider = 'upi_qr' THEN now() + INTERVAL '15 minutes' ELSE NULL END
  )
  ON CONFLICT (provider, provider_order_id) DO NOTHING
  RETURNING * INTO v_payment;

  IF v_payment.id IS NULL THEN
    SELECT * INTO v_payment FROM public.payments WHERE provider = p_provider AND provider_order_id = p_provider_order_id;
  END IF;

  RETURN jsonb_build_object(
    'payment_id', v_payment.id,
    'provider_order_id', v_payment.provider_order_id,
    'verification_status', v_payment.verification_status,
    'existing', false
  );
END;
$$;
