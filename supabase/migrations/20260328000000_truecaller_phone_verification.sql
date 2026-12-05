-- =============================================================================
-- Truecaller & Pluggable Phone Verification Sessions
-- Forward-only migration. Service-role-only so clients cannot forge verified state.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.phone_verification_sessions (
  request_nonce TEXT PRIMARY KEY,
  provider TEXT NOT NULL DEFAULT 'truecaller',
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  expected_phone TEXT,
  verified_phone TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_phone_verification_sessions_expires
  ON public.phone_verification_sessions (expires_at);

CREATE INDEX IF NOT EXISTS idx_phone_verification_sessions_user
  ON public.phone_verification_sessions (user_id)
  WHERE user_id IS NOT NULL;

ALTER TABLE public.phone_verification_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.phone_verification_sessions FROM PUBLIC, anon, authenticated;
