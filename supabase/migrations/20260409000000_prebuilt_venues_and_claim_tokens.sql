-- Super-Admin Pre-Built Turf Creation + 1-Click Atomic Ownership Transfer (/claim/[token])

ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS is_claimed BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_prebuilt_demo BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS claim_invited_email TEXT;

CREATE TABLE IF NOT EXISTS public.venue_claim_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  invited_email TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  claimed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_venue_claim_tokens_venue ON public.venue_claim_tokens (venue_id, created_at DESC);

ALTER TABLE public.venue_claim_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS venue_claim_tokens_admin_all ON public.venue_claim_tokens;
CREATE POLICY venue_claim_tokens_admin_all
  ON public.venue_claim_tokens
  FOR ALL
  TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- Non-PII preview of a valid, unclaimed token so /claim/[token] can render the turf card before sign-in.
CREATE OR REPLACE FUNCTION public.preview_claim_token(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_hash TEXT;
  v_row JSONB;
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) < 24 THEN
    RETURN NULL;
  END IF;

  v_hash := encode(digest(trim(p_token), 'sha256'), 'hex');

  SELECT jsonb_build_object(
    'venue_id', v.id,
    'venue_name', v.name,
    'slug', v.slug,
    'city', v.city,
    'locality', v.locality,
    'sports', v.sports,
    'expires_at', t.expires_at,
    'is_claimed', v.is_claimed
  )
  INTO v_row
  FROM public.venue_claim_tokens t
  JOIN public.venues v ON v.id = t.venue_id
  WHERE t.token_hash = v_hash
    AND t.claimed_at IS NULL
    AND t.expires_at > now()
  LIMIT 1;

  RETURN v_row;
END;
$$;

-- Atomic single-use ownership transfer into auth.uid().
CREATE OR REPLACE FUNCTION public.claim_prebuilt_venue(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_hash TEXT;
  v_token public.venue_claim_tokens%ROWTYPE;
  v_venue RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'auth_required';
  END IF;
  IF p_token IS NULL OR length(trim(p_token)) < 24 THEN
    RAISE EXCEPTION 'invalid_claim_token';
  END IF;

  v_hash := encode(digest(trim(p_token), 'sha256'), 'hex');

  SELECT *
  INTO v_token
  FROM public.venue_claim_tokens
  WHERE token_hash = v_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid_claim_token';
  END IF;
  IF v_token.claimed_at IS NOT NULL THEN
    RAISE EXCEPTION 'claim_token_used';
  END IF;
  IF v_token.expires_at <= now() THEN
    RAISE EXCEPTION 'claim_token_expired';
  END IF;

  SELECT id, name, slug
  INTO v_venue
  FROM public.venues
  WHERE id = v_token.venue_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'venue_not_found';
  END IF;

  -- Transfer venue ownership atomically: remove temporary admin placeholder owner if different.
  IF v_token.created_by IS NOT NULL AND v_token.created_by <> v_uid THEN
    DELETE FROM public.venue_members
    WHERE venue_id = v_token.venue_id
      AND user_id = v_token.created_by
      AND role = 'owner';
  END IF;

  INSERT INTO public.venue_members (venue_id, user_id, role)
  VALUES (v_token.venue_id, v_uid, 'owner')
  ON CONFLICT (venue_id, user_id) DO UPDATE SET role = 'owner';

  UPDATE public.venues
  SET is_claimed = true,
      is_prebuilt_demo = false,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_token.venue_id;

  UPDATE public.venue_claim_tokens
  SET claimed_by = v_uid,
      claimed_at = now()
  WHERE id = v_token.id;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_uid,
    'venue.prebuilt_claimed',
    'venues',
    v_token.venue_id,
    v_token.venue_id,
    jsonb_build_object('claim_token_id', v_token.id)
  );

  RETURN jsonb_build_object(
    'venue_id', v_venue.id,
    'slug', v_venue.slug,
    'venue_name', v_venue.name
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.preview_claim_token(TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_prebuilt_venue(TEXT) TO authenticated, service_role;
