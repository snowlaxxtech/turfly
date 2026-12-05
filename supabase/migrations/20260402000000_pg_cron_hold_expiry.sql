-- =============================================================================
-- Supabase pg_cron 1-Minute Stale Hold Expiry + Fast Active Slot Index
--
-- Vercel Serverless cannot run sub-minute crons reliably, and Hobby/Pro crons
-- are too coarse for 10-minute UPI slot holds. Running hold expiry inside
-- Postgres via pg_cron guarantees stale holds clear every 60 seconds at ₹0 cost.
-- =============================================================================

-- Fast partial index for Friday-night slot availability scans alongside
-- existing GiST exclusion constraint `exclude_overlapping_court_bookings`.
CREATE INDEX IF NOT EXISTS idx_bookings_active_court_window
  ON public.bookings (court_id, starts_at, ends_at)
  WHERE status IN ('held', 'pending_payment', 'confirmed');

-- Atomic server-side hold reaper (service_role / pg_cron only).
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
  -- 1. Remove expired pre-checkout slot holds immediately
  DELETE FROM public.booking_holds
  WHERE hold_expires_at < now();
  GET DIAGNOSTICS v_deleted_holds = ROW_COUNT;

  -- 2. Release unpaid HELD / pending_payment bookings past their 10-minute window,
  --    while preserving any booking that already has a captured or unexpired PG transaction.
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
    );
  GET DIAGNOSTICS v_expired_bookings = ROW_COUNT;

  -- 3. Mark abandoned PG transactions expired after a 2-minute grace buffer for late webhooks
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

-- Register 1-minute pg_cron schedule when pg_cron is available (Supabase Cloud / Pro).
-- Safely no-ops on local Postgres environments without pg_cron privileges.
DO $$
DECLARE
  v_job_id BIGINT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    BEGIN
      CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
    EXCEPTION WHEN OTHERS THEN
      -- Extension may already live in pg_catalog or require dashboard enablement
      NULL;
    END;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'cron' AND table_name = 'job'
  ) THEN
    SELECT jobid INTO v_job_id
    FROM cron.job
    WHERE jobname = 'bookturfly-expire-stale-holds'
    LIMIT 1;

    IF v_job_id IS NOT NULL THEN
      PERFORM cron.unschedule(v_job_id);
    END IF;

    PERFORM cron.schedule(
      'bookturfly-expire-stale-holds',
      '* * * * *',
      'SELECT public.expire_stale_booking_holds();'
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron job registration skipped: %', SQLERRM;
END;
$$;
