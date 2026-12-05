-- =============================================================================
-- Razorpay Technology Partner OAuth + Sub-Merchant UPI Intent & Dynamic QR
-- Forward-only migration. Tokens are encrypted at rest by the application
-- (AES-256-GCM) and the token table is strictly service-role-only.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.sub_merchant_razorpay_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL UNIQUE REFERENCES public.venues(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  razorpay_account_id TEXT NOT NULL,
  access_token_enc TEXT NOT NULL,
  refresh_token_enc TEXT NOT NULL,
  public_token TEXT,
  token_expires_at TIMESTAMPTZ NOT NULL,
  scopes TEXT NOT NULL DEFAULT 'read_write',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'expired')),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sub_merchant_rzp_account_id
  ON public.sub_merchant_razorpay_accounts (razorpay_account_id);

CREATE INDEX IF NOT EXISTS idx_sub_merchant_rzp_status
  ON public.sub_merchant_razorpay_accounts (status);

ALTER TABLE public.sub_merchant_razorpay_accounts ENABLE ROW LEVEL SECURITY;

-- Zero client access to encrypted OAuth tokens; server routes use service_role only.
REVOKE ALL ON TABLE public.sub_merchant_razorpay_accounts FROM PUBLIC, anon, authenticated;

-- Safe non-secret status view for authenticated venue owners/members.
CREATE OR REPLACE VIEW public.venue_razorpay_connection_status
WITH (security_invoker = true)
AS
SELECT
  v.id AS venue_id,
  COALESCE(a.status, 'disconnected') AS status,
  a.razorpay_account_id,
  a.scopes,
  a.token_expires_at,
  a.updated_at
FROM public.venues v
LEFT JOIN public.sub_merchant_razorpay_accounts a ON a.venue_id = v.id;

-- Idempotent webhook event log for Razorpay Partner webhooks.
CREATE TABLE IF NOT EXISTS public.razorpay_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  razorpay_account_id TEXT,
  entity_id TEXT,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.razorpay_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.razorpay_webhook_events FROM PUBLIC, anon, authenticated;

-- Sub-merchant UPI Intent & Dynamic UPI QR transaction ledger.
CREATE TABLE IF NOT EXISTS public.razorpay_upi_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  receipt_id TEXT NOT NULL,
  flow TEXT NOT NULL CHECK (flow IN ('upi_intent', 'dynamic_qr')),
  razorpay_account_id TEXT NOT NULL,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  razorpay_qr_id TEXT,
  amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'authorized', 'captured', 'failed', 'closed', 'expired')),
  upi_intent_uri TEXT,
  qr_image_url TEXT,
  close_by TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rzp_upi_tx_venue ON public.razorpay_upi_transactions (venue_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rzp_upi_tx_payment ON public.razorpay_upi_transactions (razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_rzp_upi_tx_qr ON public.razorpay_upi_transactions (razorpay_qr_id) WHERE razorpay_qr_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_rzp_upi_tx_order ON public.razorpay_upi_transactions (razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_rzp_upi_tx_booking ON public.razorpay_upi_transactions (booking_id) WHERE booking_id IS NOT NULL;

ALTER TABLE public.razorpay_upi_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.razorpay_upi_transactions FROM PUBLIC, anon, authenticated;
