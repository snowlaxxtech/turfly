-- Fix claim_prebuilt_venue so ownership transfer also sets venues.owner_user_id
-- and grants a 14-day trialing subscription when no subscription exists yet,
-- preventing newly claimed prebuilt venues from flipping to 404 (venue_is_public=false).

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
  v_active_courts INT;
  v_plan_code TEXT;
  v_monthly_paise INT;
  v_annual_paise INT;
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

  -- Remove temporary admin placeholder owner if different from claiming user.
  IF v_token.created_by IS NOT NULL AND v_token.created_by <> v_uid THEN
    DELETE FROM public.venue_members
    WHERE venue_id = v_token.venue_id
      AND user_id = v_token.created_by
      AND role = 'owner';
  END IF;

  INSERT INTO public.venue_members (venue_id, user_id, role)
  VALUES (v_token.venue_id, v_uid, 'owner')
  ON CONFLICT (venue_id, user_id) DO UPDATE SET role = 'owner';

  -- Set owner_user_id atomically so owner_account_active() & active-venue gates pass.
  UPDATE public.venues
  SET owner_user_id = v_uid,
      is_claimed = true,
      is_prebuilt_demo = false,
      claimed_at = now(),
      updated_at = now()
  WHERE id = v_token.venue_id;

  -- Ensure newly claimed venue has a 14-day trialing subscription so it stays live immediately.
  IF NOT EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.venue_id = v_token.venue_id) THEN
    SELECT count(*) INTO v_active_courts
    FROM public.courts c
    WHERE c.venue_id = v_token.venue_id AND c.is_active;

    v_plan_code := CASE WHEN v_active_courts > 3 THEN 'growth' ELSE 'starter' END;

    SELECT sp.monthly_price_paise, sp.annual_price_paise
    INTO v_monthly_paise, v_annual_paise
    FROM public.subscription_plans sp
    WHERE sp.code = v_plan_code
    LIMIT 1;

    INSERT INTO public.subscriptions (
      venue_id,
      plan,
      status,
      monthly_price_paise,
      annual_price_paise,
      billing_cycle,
      current_period_start,
      current_period_end,
      trial_ends_at
    ) VALUES (
      v_token.venue_id,
      v_plan_code,
      'trialing',
      COALESCE(v_monthly_paise, 149900),
      v_annual_paise,
      'monthly',
      now(),
      now() + INTERVAL '14 days',
      now() + INTERVAL '14 days'
    );
  END IF;

  UPDATE public.venue_claim_tokens
  SET claimed_by = v_uid,
      claimed_at = now()
  WHERE id = v_token.id;

  RETURN jsonb_build_object(
    'venue_id', v_venue.id,
    'venue_name', v_venue.name,
    'slug', v_venue.slug
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_prebuilt_venue(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_prebuilt_venue(TEXT) TO authenticated;
