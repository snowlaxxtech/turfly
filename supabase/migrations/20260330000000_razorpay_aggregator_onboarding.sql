-- =============================================================================
-- Razorpay Partner / Aggregator Onboarding API v2 (Linked Accounts + KYC + Bank)
-- Forward-only migration. Strictly service-role-only for write/lookup safety.
-- Never stores raw bank account numbers in plaintext; only last4 + IFSC are kept
-- for display while Razorpay holds the authoritative settlement bank record.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.razorpay_aggregator_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL UNIQUE REFERENCES public.venues(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  razorpay_account_id TEXT NOT NULL,
  razorpay_stakeholder_id TEXT,
  razorpay_product_id TEXT,
  legal_business_name TEXT NOT NULL,
  business_type TEXT NOT NULL DEFAULT 'proprietorship',
  beneficiary_name TEXT,
  bank_account_last4 TEXT,
  bank_ifsc TEXT,
  onboarding_status TEXT NOT NULL DEFAULT 'created' CHECK (
    onboarding_status IN ('created', 'under_review', 'needs_clarification', 'activated', 'suspended')
  ),
  kyc_requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  onboarding_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rzp_agg_account_id
  ON public.razorpay_aggregator_accounts (razorpay_account_id);

CREATE INDEX IF NOT EXISTS idx_rzp_agg_status
  ON public.razorpay_aggregator_accounts (onboarding_status);

ALTER TABLE public.razorpay_aggregator_accounts ENABLE ROW LEVEL SECURITY;

-- Service-role-only access; authenticated server routes verify venue ownership.
REVOKE ALL ON TABLE public.razorpay_aggregator_accounts FROM PUBLIC, anon, authenticated;
