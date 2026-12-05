-- Turfly launch-security fixes.
-- Forward-only. Tightens definer helpers and tenant write paths discovered in
-- the v2 audit without rewriting applied migrations.

-- ---------------------------------------------------------------------------
-- 1. Definer helpers must not disclose another user's/venue's private state
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.owner_phone_status(p_user_id UUID DEFAULT auth.uid())
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_target UUID := COALESCE(p_user_id, auth.uid());
  v_result JSONB;
BEGIN
  IF v_target IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF v_target <> auth.uid() AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT jsonb_build_object(
    'verified', (u.phone IS NOT NULL AND u.phone_confirmed_at IS NOT NULL),
    'phone', u.phone,
    'confirmed_at', u.phone_confirmed_at
  ) INTO v_result
  FROM auth.users u
  WHERE u.id = v_target;

  RETURN v_result;
END;
$$;
REVOKE ALL ON FUNCTION public.owner_phone_status(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_phone_status(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.venue_subscription(p_venue_id UUID)
RETURNS public.subscriptions
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_sub public.subscriptions;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_venue_membership(p_venue_id, auth.uid()) OR public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT s.* INTO v_sub
  FROM public.subscriptions s
  WHERE s.venue_id = p_venue_id
  ORDER BY s.created_at DESC
  LIMIT 1;
  RETURN v_sub;
END;
$$;
REVOKE ALL ON FUNCTION public.venue_subscription(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.venue_subscription(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.venue_admin_by_slug(p_slug TEXT)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', v.id, 'name', v.name, 'slug', v.slug, 'status', v.status
  )
  FROM public.venues v
  WHERE v.slug = public.normalize_venue_slug(p_slug)
    AND auth.uid() IS NOT NULL
    AND (public.has_venue_membership(v.id, auth.uid()) OR public.is_platform_admin())
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.venue_admin_by_slug(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.venue_admin_by_slug(TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.expire_stale_holds() FROM anon;
REVOKE EXECUTE ON FUNCTION public.expire_stale_holds() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.expire_stale_holds() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Owner trial creation without exposing subscription INSERT to clients
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.start_venue_trial(p_venue_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_owner UUID;
  v_plan public.subscription_plans%ROWTYPE;
  v_existing public.subscriptions%ROWTYPE;
  v_start TIMESTAMPTZ := now();
  v_end TIMESTAMPTZ;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT owner_user_id INTO v_owner FROM public.venues WHERE id = p_venue_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  IF v_owner <> auth.uid() AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT * INTO v_existing FROM public.subscriptions WHERE venue_id = p_venue_id;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'id', v_existing.id, 'status', v_existing.status, 'existing', true);
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans
  WHERE code = 'starter' AND is_active ORDER BY sort_order LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'subscription_plan_missing'; END IF;

  v_end := v_start + make_interval(days => GREATEST(v_plan.trial_days, 1));
  INSERT INTO public.subscriptions (
    venue_id, plan, status, monthly_price_paise,
    current_period_start, current_period_end, trial_ends_at
  ) VALUES (
    p_venue_id, v_plan.code, 'trialing', v_plan.monthly_price_paise,
    v_start, v_end, v_end
  ) RETURNING * INTO v_existing;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (auth.uid(), 'subscription.trial_started', 'subscriptions', v_existing.id::TEXT, p_venue_id,
    jsonb_build_object('plan', v_plan.code, 'trial_ends_at', v_end));

  RETURN jsonb_build_object(
    'ok', true, 'id', v_existing.id, 'status', v_existing.status,
    'plan', v_existing.plan, 'trial_ends_at', v_existing.trial_ends_at, 'existing', false
  );
END;
$$;
REVOKE ALL ON FUNCTION public.start_venue_trial(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_venue_trial(UUID) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Tenant write policies: settings/resources/finance are owner/manager only
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS venues_member_update ON public.venues;
CREATE POLICY venues_manager_update ON public.venues FOR UPDATE
  USING (
    public.has_venue_role(id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  )
  WITH CHECK (
    public.has_venue_role(id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS courts_member_all ON public.courts;
CREATE POLICY courts_manager_all ON public.courts FOR ALL
  USING (
    public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  )
  WITH CHECK (
    public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS expenses_member_all ON public.expenses;
CREATE POLICY expenses_manager_all ON public.expenses FOR ALL
  USING (
    public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  )
  WITH CHECK (
    public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS accounts_member_manage ON public.venue_payment_accounts;
CREATE POLICY accounts_owner_manage ON public.venue_payment_accounts FOR ALL
  USING (
    public.has_venue_role(venue_id, ARRAY['owner'])
    OR public.is_platform_admin()
  )
  WITH CHECK (
    public.has_venue_role(venue_id, ARRAY['owner'])
    OR public.is_platform_admin()
  );

-- A manager/receptionist cannot mint another manager or owner. Only an owner
-- may assign manager; everyone else may add operational staff roles.
DROP POLICY IF EXISTS members_insert_manager ON public.venue_members;
CREATE POLICY members_insert_scoped ON public.venue_members FOR INSERT
  WITH CHECK (
    public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    AND role <> 'owner'
    AND (
      public.has_venue_role(venue_id, ARRAY['owner'])
      OR role IN ('staff', 'bookings_only')
    )
  );

-- Reviews: never let a venue member rewrite rating/comment/customer identity.
REVOKE UPDATE ON TABLE public.reviews FROM authenticated;
GRANT UPDATE (owner_reply, is_public) ON TABLE public.reviews TO authenticated;

CREATE OR REPLACE FUNCTION public.reviews_guard_non_admin_updates()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.is_platform_admin() THEN RETURN NEW; END IF;
  IF NEW.rating IS DISTINCT FROM OLD.rating
     OR NEW.comment IS DISTINCT FROM OLD.comment
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.customer_name IS DISTINCT FROM OLD.customer_name
     OR NEW.booking_id IS DISTINCT FROM OLD.booking_id
     OR NEW.venue_id IS DISTINCT FROM OLD.venue_id
     OR NEW.is_public IS DISTINCT FROM OLD.is_public THEN
    RAISE EXCEPTION 'review_fields_immutable';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS reviews_guard_non_admin_updates ON public.reviews;
CREATE TRIGGER reviews_guard_non_admin_updates BEFORE UPDATE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.reviews_guard_non_admin_updates();

COMMENT ON FUNCTION public.start_venue_trial(UUID) IS
  'Creates the starter trial subscription for the venue owner exactly once. Clients cannot INSERT subscriptions directly.';

-- ---------------------------------------------------------------------------
-- 4. Public column projections: anon must never read owner/internal fields
-- ---------------------------------------------------------------------------
REVOKE SELECT ON TABLE public.venues FROM anon;
GRANT SELECT (
  id, slug, name, status, tagline, about, locality, city, state, address,
  google_maps_url, lat, lng, rating, review_count, starting_price_paise,
  cover_image, gallery_images, public_phone, public_email, amenities,
  whatsapp_greeting, sports, cancellation_hours, refund_percentage, rain_policy,
  timezone, verified, featured, theme_color, logo_url, social_links, seo_title,
  seo_description, published_at, created_at
) ON TABLE public.venues TO anon;

REVOKE SELECT ON TABLE public.reviews FROM anon;
GRANT SELECT (
  id, venue_id, customer_name, rating, comment, sport_slug, verified_booking,
  owner_reply, is_public, created_at
) ON TABLE public.reviews TO anon;
