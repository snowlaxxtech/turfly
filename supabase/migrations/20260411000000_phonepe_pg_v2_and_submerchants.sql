-- =============================================================================
-- PhonePe Payment Gateway (PG v2) OAuth, UPI-Only Checkout & Sub-Merchant Onboarding
-- Forward-only upgrade from legacy PhonePe Business checksums to PhonePe PG v2:
--   - OAuth 2.0 Client Credentials (`client_id`, `client_secret`, `client_version`)
--   - Partner / TSP Sub-Merchant routing (`X-MERCHANT-ID` + `sub_merchant_phonepe_accounts`)
--   - Standard Checkout v2 (`checkout_url`, `provider_order_id`) & Custom Checkout v2
--   - SHA-256(`username:password`) v2 Webhook Authorization verification
-- =============================================================================

ALTER TABLE public.venue_pg_credentials
  ADD COLUMN IF NOT EXISTS client_id VARCHAR(160),
  ADD COLUMN IF NOT EXISTS client_version VARCHAR(20) NOT NULL DEFAULT '1',
  ADD COLUMN IF NOT EXISTS onboarding_mode VARCHAR(30) NOT NULL DEFAULT 'direct_oauth'
    CHECK (onboarding_mode IN ('direct_oauth', 'partner_submerchant', 'legacy_salt')),
  ADD COLUMN IF NOT EXISTS checkout_flow VARCHAR(20) NOT NULL DEFAULT 'standard_v2'
    CHECK (checkout_flow IN ('standard_v2', 'custom_v2')),
  ADD COLUMN IF NOT EXISTS webhook_username VARCHAR(120),
  ADD COLUMN IF NOT EXISTS webhook_password_encrypted TEXT;

-- Preserve legacy rows cleanly if any existed prior to PG v2 without client_id
UPDATE public.venue_pg_credentials
SET onboarding_mode = 'legacy_salt'
WHERE provider = 'PHONEPE'
  AND client_id IS NULL
  AND secret_key_encrypted IS NOT NULL
  AND secret_key_encrypted <> '';

ALTER TABLE public.venue_pg_transactions
  ADD COLUMN IF NOT EXISTS checkout_url TEXT,
  ADD COLUMN IF NOT EXISTS provider_order_id VARCHAR(120);

CREATE INDEX IF NOT EXISTS idx_venue_pg_tx_provider_order
  ON public.venue_pg_transactions (provider_order_id)
  WHERE provider_order_id IS NOT NULL;

-- Sub-merchant onboarding & Partner X-MERCHANT-ID tracking (strictly service-role-only)
CREATE TABLE IF NOT EXISTS public.sub_merchant_phonepe_accounts (
  venue_id UUID PRIMARY KEY REFERENCES public.venues(id) ON DELETE CASCADE,
  sub_merchant_id VARCHAR(120),
  legal_business_name TEXT NOT NULL,
  business_type VARCHAR(40) NOT NULL DEFAULT 'proprietorship',
  pan_masked VARCHAR(20),
  gstin VARCHAR(20),
  contact_name TEXT,
  contact_email TEXT,
  contact_phone VARCHAR(24),
  bank_account_last4 VARCHAR(8),
  bank_ifsc VARCHAR(20),
  beneficiary_name TEXT,
  onboarding_status VARCHAR(30) NOT NULL DEFAULT 'submitted'
    CHECK (onboarding_status IN ('not_started', 'submitted', 'kyc_pending', 'activated', 'rejected')),
  onboarding_url TEXT,
  notes TEXT,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sub_merchant_phonepe_status
  ON public.sub_merchant_phonepe_accounts (onboarding_status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_sub_merchant_phonepe_mid
  ON public.sub_merchant_phonepe_accounts (sub_merchant_id)
  WHERE sub_merchant_id IS NOT NULL;

ALTER TABLE public.sub_merchant_phonepe_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.sub_merchant_phonepe_accounts FROM PUBLIC, anon, authenticated;
