-- =============================================================================
-- Multi-Tenant Direct UPI Payment Gateways (PhonePe Business, Paytm for Business)
-- Keeps existing Razorpay Partner/Aggregator fallback intact.
--
-- Security invariants:
-- 1. Secret merchant keys (PhonePe Salt Key, Paytm Merchant Key) are stored
--    encrypted (AES-256-GCM) exclusively in service-role-only
--    `public.venue_pg_credentials` - NEVER exposed to `public_venues`, anon,
--    or authenticated clients.
-- 2. Webhook idempotency is enforced via `public.venue_pg_webhook_events`.
-- 3. Forward-only migration with RLS enabled on every new table.
-- =============================================================================

ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS payment_provider VARCHAR(20) NOT NULL DEFAULT 'RAZORPAY'
    CHECK (payment_provider IN ('PHONEPE', 'PAYTM', 'RAZORPAY')),
  ADD COLUMN IF NOT EXISTS pg_is_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- Encrypted merchant credentials (strictly service-role-only)
CREATE TABLE IF NOT EXISTS public.venue_pg_credentials (
  venue_id UUID PRIMARY KEY REFERENCES public.venues(id) ON DELETE CASCADE,
  provider VARCHAR(20) NOT NULL CHECK (provider IN ('PHONEPE', 'PAYTM', 'RAZORPAY')),
  merchant_id VARCHAR(120) NOT NULL,
  secret_key_encrypted TEXT NOT NULL,
  salt_index VARCHAR(10) NOT NULL DEFAULT '1',
  environment VARCHAR(20) NOT NULL DEFAULT 'production'
    CHECK (environment IN ('production', 'sandbox')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  last_verified_at TIMESTAMPTZ,
  last_error TEXT,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_venue_pg_credentials_provider
  ON public.venue_pg_credentials (provider, is_verified);

ALTER TABLE public.venue_pg_credentials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.venue_pg_credentials FROM PUBLIC, anon, authenticated;

-- Direct PhonePe / Paytm dynamic QR & UPI Intent transaction ledger
CREATE TABLE IF NOT EXISTS public.venue_pg_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  provider VARCHAR(20) NOT NULL CHECK (provider IN ('PHONEPE', 'PAYTM')),
  merchant_transaction_id VARCHAR(120) NOT NULL UNIQUE,
  provider_transaction_id VARCHAR(120),
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'INR',
  qr_string TEXT,
  upi_intent_url TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'pending', 'captured', 'failed', 'expired', 'closed')),
  raw_status_code VARCHAR(80),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_venue_pg_tx_venue_status
  ON public.venue_pg_transactions (venue_id, status, expires_at);

CREATE INDEX IF NOT EXISTS idx_venue_pg_tx_booking
  ON public.venue_pg_transactions (booking_id)
  WHERE booking_id IS NOT NULL;

ALTER TABLE public.venue_pg_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.venue_pg_transactions FROM PUBLIC, anon, authenticated;

-- Idempotency table for signed PhonePe & Paytm webhooks
CREATE TABLE IF NOT EXISTS public.venue_pg_webhook_events (
  provider VARCHAR(20) NOT NULL CHECK (provider IN ('PHONEPE', 'PAYTM')),
  event_id VARCHAR(180) NOT NULL,
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  merchant_transaction_id VARCHAR(120),
  status VARCHAR(60),
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, event_id)
);

CREATE INDEX IF NOT EXISTS idx_venue_pg_webhooks_venue
  ON public.venue_pg_webhook_events (venue_id, received_at DESC);

ALTER TABLE public.venue_pg_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.venue_pg_webhook_events FROM PUBLIC, anon, authenticated;
