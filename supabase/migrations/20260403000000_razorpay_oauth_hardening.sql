-- =============================================================================
-- Razorpay Technology Partner OAuth Hardening
-- Adds:
-- 1. Proactive 90-day refresh tracking columns & partial index on
--    sub_merchant_razorpay_accounts.
-- 2. Standard Checkout flow ('standard_checkout') + refund statuses on
--    razorpay_upi_transactions.
-- 3. Service-role-only razorpay_refunds table for refund.processed,
--    refund.failed, and Fetch Refund API fallback reconciliation.
-- 4. Protects captured/in-flight razorpay_upi_transactions inside
--    expire_stale_booking_holds().
-- =============================================================================

ALTER TABLE public.sub_merchant_razorpay_accounts
  ADD COLUMN IF NOT EXISTS last_refreshed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_refresh_error TEXT;

CREATE INDEX IF NOT EXISTS idx_sub_merchant_rzp_expiring
  ON public.sub_merchant_razorpay_accounts (token_expires_at)
  WHERE status = 'active';

-- Expand flow & status constraints on razorpay_upi_transactions safely
DO $$
DECLARE
  c_name TEXT;
BEGIN
  FOR c_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.razorpay_upi_transactions'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%upi_intent%'
        OR pg_get_constraintdef(oid) ILIKE '%captured%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.razorpay_upi_transactions DROP CONSTRAINT IF EXISTS %I', c_name);
  END LOOP;
END;
$$;

ALTER TABLE public.razorpay_upi_transactions
  ADD CONSTRAINT razorpay_upi_transactions_flow_check
    CHECK (flow IN ('standard_checkout', 'upi_intent', 'dynamic_qr')),
  ADD CONSTRAINT razorpay_upi_transactions_status_check
    CHECK (status IN ('created', 'authorized', 'captured', 'failed', 'closed', 'expired', 'refunded', 'partially_refunded'));

-- Sub-merchant OAuth refund ledger (webhooks + Fetch Refund API fallback)
CREATE TABLE IF NOT EXISTS public.razorpay_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  razorpay_account_id TEXT NOT NULL,
  razorpay_refund_id TEXT NOT NULL UNIQUE,
  razorpay_payment_id TEXT NOT NULL,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  speed_processed TEXT,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rzp_refunds_venue
  ON public.razorpay_refunds (venue_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_rzp_refunds_payment
  ON public.razorpay_refunds (razorpay_payment_id);

CREATE INDEX IF NOT EXISTS idx_rzp_refunds_booking
  ON public.razorpay_refunds (booking_id)
  WHERE booking_id IS NOT NULL;

ALTER TABLE public.razorpay_refunds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.razorpay_refunds FROM PUBLIC, anon, authenticated;

-- Update 1-minute pg_cron hold reaper so captured/active Razorpay OAuth
-- transactions are equally protected alongside PhonePe/Paytm transactions.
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
    AND COALESCE(b.payment_expires_at, b.created_at + INTERVAL '10 minutes') < now()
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
    AND COALESCE(expires_at, created_at + INTERVAL '10 minutes') < now() - INTERVAL '2 minutes';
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
