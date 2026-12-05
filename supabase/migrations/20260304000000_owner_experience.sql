-- Turfly owner experience v9: six-step onboarding, subdomain reservations,
-- mandatory owner phone verification, versioned branding, promotions,
-- booking events, host-based owner admin support and security hardening.

CREATE EXTENSION IF NOT EXISTS citext;

CREATE OR REPLACE FUNCTION public.has_venue_role(p_venue_id UUID, p_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.venues v WHERE v.id = p_venue_id AND v.owner_user_id = auth.uid()
      AND 'owner' = ANY(p_roles)
  ) OR EXISTS (
    SELECT 1 FROM public.venue_members m
    WHERE m.venue_id = p_venue_id AND m.user_id = auth.uid() AND m.role::text = ANY(p_roles)
  );
$$;


-- ---------------------------------------------------------------------------
-- 1. Owner business workspace + business members (compatibility view)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.owner_businesses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT,
  legal_name TEXT,
  business_type TEXT,
  contact_phone TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO public.owner_businesses (user_id, business_name, business_type, contact_phone, status)
SELECT user_id, business_name, business_type, phone, status
FROM public.owner_accounts
ON CONFLICT (user_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.sync_owner_business()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.owner_businesses (user_id, business_name, business_type, contact_phone, status, updated_at)
  VALUES (NEW.user_id, NEW.business_name, NEW.business_type, NEW.phone, NEW.status, now())
  ON CONFLICT (user_id) DO UPDATE
    SET business_name = COALESCE(EXCLUDED.business_name, owner_businesses.business_name),
        business_type = COALESCE(EXCLUDED.business_type, owner_businesses.business_type),
        contact_phone = COALESCE(EXCLUDED.contact_phone, owner_businesses.contact_phone),
        status = EXCLUDED.status,
        updated_at = now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS owner_accounts_sync_business ON public.owner_accounts;
CREATE TRIGGER owner_accounts_sync_business
AFTER INSERT OR UPDATE ON public.owner_accounts
FOR EACH ROW EXECUTE FUNCTION public.sync_owner_business();

CREATE OR REPLACE VIEW public.business_members
WITH (security_invoker = true) AS
SELECT v.owner_user_id AS business_user_id, m.user_id, m.role::TEXT AS role, m.venue_id
FROM public.venue_members m
JOIN public.venues v ON v.id = m.venue_id
UNION
SELECT v.owner_user_id, v.owner_user_id, 'owner', v.id
FROM public.venues v
WHERE v.owner_user_id IS NOT NULL;

ALTER TABLE public.owner_businesses ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.owner_businesses TO authenticated;
DROP POLICY IF EXISTS owner_businesses_self ON public.owner_businesses;
CREATE POLICY owner_businesses_self ON public.owner_businesses FOR ALL
  USING (user_id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- 2. Onboarding drafts (Supabase-persisted, resumable, RLS-protected)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_onboarding_drafts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  current_step INT NOT NULL DEFAULT 1 CHECK (current_step BETWEEN 1 AND 6),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'published', 'abandoned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_onboarding_one_active
  ON public.venue_onboarding_drafts(user_id) WHERE status = 'in_progress';
CREATE INDEX IF NOT EXISTS idx_onboarding_venue ON public.venue_onboarding_drafts(venue_id);

ALTER TABLE public.venue_onboarding_drafts ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.venue_onboarding_drafts TO authenticated;
DROP POLICY IF EXISTS onboarding_owner_all ON public.venue_onboarding_drafts;
CREATE POLICY onboarding_owner_all ON public.venue_onboarding_drafts FOR ALL
  USING (user_id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- 3. Subdomain reservations and lifecycle
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_slug_reservations (
  slug CITEXT PRIMARY KEY,
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  draft_id UUID REFERENCES public.venue_onboarding_drafts(id) ON DELETE SET NULL,
  state TEXT NOT NULL DEFAULT 'reserved'
    CHECK (state IN ('reserved', 'pending_approval', 'active', 'suspended', 'release_pending', 'released')),
  reserved_until TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '24 hours',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_slug_reservations_owner ON public.venue_slug_reservations(owner_user_id, state);
CREATE INDEX IF NOT EXISTS idx_slug_reservations_expiry ON public.venue_slug_reservations(state, reserved_until);

ALTER TABLE public.venue_slug_reservations ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.venue_slug_reservations TO authenticated;
DROP POLICY IF EXISTS slug_reservations_owner_read ON public.venue_slug_reservations;
CREATE POLICY slug_reservations_owner_read ON public.venue_slug_reservations FOR SELECT
  USING (owner_user_id = auth.uid() OR public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.venue_slug_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  old_slug CITEXT NOT NULL,
  new_slug CITEXT NOT NULL,
  changed_by UUID REFERENCES auth.users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.venue_slug_history ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.venue_slug_history TO authenticated;
CREATE POLICY slug_history_member_read ON public.venue_slug_history FOR SELECT
  USING (public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());

CREATE OR REPLACE FUNCTION public.normalize_venue_slug(p_slug TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(trim(both '-' from trim(p_slug)));
$$;

CREATE OR REPLACE FUNCTION public.venue_slug_available(p_slug TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_slug CITEXT := public.normalize_venue_slug(p_slug);
  v_res RECORD;
  v_venue UUID;
BEGIN
  IF v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' OR length(v_slug) < 3 OR length(v_slug) > 60 THEN
    RETURN FALSE;
  END IF;
  IF EXISTS (SELECT 1 FROM public.reserved_slugs rs WHERE rs.slug = v_slug) THEN
    RETURN FALSE;
  END IF;
  SELECT id INTO v_venue FROM public.venues WHERE slug = v_slug LIMIT 1;
  IF v_venue IS NOT NULL THEN RETURN FALSE; END IF;
  SELECT * INTO v_res FROM public.venue_slug_reservations WHERE slug = v_slug LIMIT 1;
  IF NOT FOUND THEN RETURN TRUE; END IF;
  IF v_res.state IN ('reserved', 'pending_approval', 'active') AND v_res.reserved_until > now() THEN
    RETURN FALSE;
  END IF;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.suggest_venue_slugs(p_slug TEXT, p_city TEXT DEFAULT NULL)
RETURNS TEXT[]
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  base TEXT := left(public.normalize_venue_slug(p_slug), 24);
  city TEXT := lower(regexp_replace(COALESCE(p_city, ''), '[^a-z0-9]+', '-', 'gi'));
  candidates TEXT[] := ARRAY[]::TEXT[];
  c TEXT;
BEGIN
  city := trim(both '-' from city);
  IF length(city) > 0 AND NOT public.venue_slug_available(base || '-' || city) THEN
    NULL;
  ELSIF length(city) > 0 THEN
    candidates := array_append(candidates, base || '-' || city);
  END IF;
  IF public.venue_slug_available(base || '-arena') THEN candidates := array_append(candidates, base || '-arena'); END IF;
  IF public.venue_slug_available(base || '-turf') THEN candidates := array_append(candidates, base || '-turf'); END IF;
  FOR c IN SELECT base || '-' || (100 + floor(random() * 900))::int::text
           UNION SELECT base || '-' || (1000 + floor(random() * 9000))::int::text LOOP
    EXIT WHEN cardinality(candidates) >= 4;
    IF public.venue_slug_available(c) THEN candidates := array_append(candidates, c); END IF;
  END LOOP;
  RETURN candidates[1:4];
END;
$$;

CREATE OR REPLACE FUNCTION public.check_venue_slug(p_slug TEXT, p_city TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'slug', public.normalize_venue_slug(p_slug),
    'available', public.venue_slug_available(p_slug),
    'suggestions', CASE WHEN public.venue_slug_available(p_slug) THEN '[]'::jsonb
                        ELSE to_jsonb(public.suggest_venue_slugs(p_slug, p_city)) END
  );
$$;

CREATE OR REPLACE FUNCTION public.reserve_venue_slug(p_slug TEXT, p_draft_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user UUID := auth.uid();
  v_slug CITEXT := public.normalize_venue_slug(p_slug);
  v_res RECORD;
  v_draft RECORD;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.venue_slug_available(v_slug) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'unavailable', 'suggestions', public.suggest_venue_slugs(v_slug, NULL));
  END IF;
  IF p_draft_id IS NOT NULL THEN
    SELECT * INTO v_draft FROM public.venue_onboarding_drafts WHERE id = p_draft_id AND user_id = v_user;
    IF NOT FOUND THEN RAISE EXCEPTION 'draft_not_found'; END IF;
  END IF;
  SELECT * INTO v_res FROM public.venue_slug_reservations WHERE slug = v_slug FOR UPDATE;
  IF FOUND THEN
    IF v_res.owner_user_id <> v_user THEN RAISE EXCEPTION 'slug_taken'; END IF;
    UPDATE public.venue_slug_reservations
    SET state = 'reserved', reserved_until = now() + INTERVAL '24 hours',
        draft_id = COALESCE(p_draft_id, draft_id), updated_at = now()
    WHERE slug = v_slug;
  ELSE
    INSERT INTO public.venue_slug_reservations (slug, owner_user_id, draft_id)
    VALUES (v_slug, v_user, p_draft_id);
  END IF;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, metadata)
  VALUES (v_user, 'reserve_venue_slug', 'venue_slug_reservations', v_slug::text, jsonb_build_object('slug', v_slug));
  RETURN jsonb_build_object('ok', true, 'slug', v_slug, 'reserved_until', now() + INTERVAL '24 hours');
END;
$$;

CREATE OR REPLACE FUNCTION public.release_venue_slug(p_slug TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.venue_slug_reservations
  SET state = 'released', updated_at = now()
  WHERE slug = public.normalize_venue_slug(p_slug) AND owner_user_id = auth.uid()
    AND state IN ('reserved', 'release_pending');
  IF NOT FOUND THEN RAISE EXCEPTION 'not_authorized'; END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ---------------------------------------------------------------------------
-- 4. Owner phone verification (trusted Supabase Auth state only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.owner_phone_status(p_user_id UUID DEFAULT auth.uid())
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'verified', (u.phone IS NOT NULL AND u.phone_confirmed_at IS NOT NULL),
    'phone', u.phone,
    'confirmed_at', u.phone_confirmed_at
  )
  FROM auth.users u WHERE u.id = p_user_id;
$$;

CREATE OR REPLACE FUNCTION public.owner_phone_verified(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = p_user_id AND u.phone IS NOT NULL AND u.phone_confirmed_at IS NOT NULL
  );
$$;

-- ---------------------------------------------------------------------------
-- 5. Branding versions (draft vs published)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_branding_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  version INT NOT NULL CHECK (version > 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'superseded')),
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ,
  UNIQUE (venue_id, version)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_branding_one_published
  ON public.venue_branding_versions(venue_id) WHERE status = 'published';
ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS published_branding_version_id UUID REFERENCES public.venue_branding_versions(id) ON DELETE SET NULL;

ALTER TABLE public.venue_branding_versions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.venue_branding_versions TO authenticated;
GRANT SELECT ON public.venue_branding_versions TO anon;

DROP POLICY IF EXISTS branding_member_all ON public.venue_branding_versions;
CREATE POLICY branding_member_all ON public.venue_branding_versions FOR ALL
  USING (public.has_venue_role(venue_id, ARRAY['owner', 'manager']) OR public.is_platform_admin())
  WITH CHECK (public.has_venue_role(venue_id, ARRAY['owner', 'manager']) OR public.is_platform_admin());
DROP POLICY IF EXISTS branding_public_published ON public.venue_branding_versions;
CREATE POLICY branding_public_published ON public.venue_branding_versions FOR SELECT
  USING (status = 'published' AND public.venue_is_public(venue_id));

CREATE OR REPLACE FUNCTION public.save_branding_draft(p_venue_id UUID, p_config JSONB)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user UUID := auth.uid();
  v_version INT;
  v_id UUID;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.has_venue_role(p_venue_id, ARRAY['owner', 'manager']) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT COALESCE(max(version), 0) + 1 INTO v_version FROM public.venue_branding_versions WHERE venue_id = p_venue_id;
  INSERT INTO public.venue_branding_versions (venue_id, version, status, config, created_by)
  VALUES (p_venue_id, v_version, 'draft', p_config, v_user)
  RETURNING id INTO v_id;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_user, 'save_branding_draft', 'venue_branding_versions', v_id::text, p_venue_id, jsonb_build_object('version', v_version));
  RETURN jsonb_build_object('id', v_id, 'version', v_version, 'status', 'draft');
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_branding(p_venue_id UUID, p_version_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user UUID := auth.uid();
  v_version RECORD;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.has_venue_role(p_venue_id, ARRAY['owner', 'manager']) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF NOT public.owner_phone_verified(v_user) THEN RAISE EXCEPTION 'phone_verification_required'; END IF;
  SELECT * INTO v_version FROM public.venue_branding_versions WHERE id = p_version_id AND venue_id = p_venue_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'version_not_found'; END IF;
  UPDATE public.venue_branding_versions SET status = 'superseded' WHERE venue_id = p_venue_id AND status = 'published';
  UPDATE public.venue_branding_versions SET status = 'published', published_at = now() WHERE id = p_version_id;
  UPDATE public.venues
  SET published_branding_version_id = p_version_id,
      theme_color = COALESCE(p_config_theme(p_version_id), theme_color),
      updated_at = now()
  WHERE id = p_venue_id;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_user, 'publish_branding', 'venue_branding_versions', p_version_id::text, p_venue_id, jsonb_build_object('version', v_version.version));
  RETURN jsonb_build_object('ok', true, 'version_id', p_version_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.p_config_theme(p_version_id UUID)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NULLIF(config->>'accent', '') FROM public.venue_branding_versions WHERE id = p_version_id;
$$;

CREATE OR REPLACE VIEW public.public_venue_branding
WITH (security_invoker = true) AS
SELECT b.venue_id, b.version, b.config, b.published_at
FROM public.venue_branding_versions b
WHERE b.status = 'published' AND public.venue_is_public(b.venue_id);
GRANT SELECT ON public.public_venue_branding TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Promotions + server-authoritative promotional pricing
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.promotions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  court_id UUID REFERENCES public.courts(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Happy hour',
  discount_percent INT NOT NULL CHECK (discount_percent BETWEEN 1 AND 90),
  max_discount_paise BIGINT CHECK (max_discount_paise IS NULL OR max_discount_paise > 0),
  start_date DATE,
  end_date DATE,
  start_time TIME,
  end_time TIME,
  days_of_week INT[],
  is_active BOOLEAN NOT NULL DEFAULT true,
  priority INT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  CHECK (end_time IS NULL OR start_time IS NULL OR end_time > start_time)
);
CREATE INDEX IF NOT EXISTS idx_promotions_venue_active ON public.promotions(venue_id, is_active, start_date, end_date);

ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.promotions TO authenticated;
DROP POLICY IF EXISTS promotions_member_manage ON public.promotions;
CREATE POLICY promotions_member_manage ON public.promotions FOR ALL
  USING (public.has_venue_role(venue_id, ARRAY['owner', 'manager']) OR public.is_platform_admin())
  WITH CHECK (public.has_venue_role(venue_id, ARRAY['owner', 'manager']) OR public.is_platform_admin());

ALTER TABLE public.booking_holds
  ADD COLUMN IF NOT EXISTS original_amount_paise BIGINT,
  ADD COLUMN IF NOT EXISTS promotion_id UUID REFERENCES public.promotions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS promotion_label TEXT,
  ADD COLUMN IF NOT EXISTS promotion_discount_paise BIGINT NOT NULL DEFAULT 0;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS original_amount_paise BIGINT,
  ADD COLUMN IF NOT EXISTS promotion_id UUID REFERENCES public.promotions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS promotion_label TEXT,
  ADD COLUMN IF NOT EXISTS promotion_discount_paise BIGINT NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.resolve_booking_promotion(
  p_venue_id UUID,
  p_court_id UUID,
  p_date DATE,
  p_start_time TIME,
  p_duration_minutes INT,
  p_amount_paise BIGINT
)
RETURNS TABLE (promotion_id UUID, label TEXT, discount_paise BIGINT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_promo RECORD;
  v_best RECORD;
  v_best_discount BIGINT := 0;
  v_discount BIGINT;
  v_weekday INT := EXTRACT(DOW FROM p_date)::INT;
BEGIN
  FOR v_promo IN
    SELECT * FROM public.promotions
    WHERE venue_id = p_venue_id AND is_active
      AND (court_id IS NULL OR court_id = p_court_id)
      AND (start_date IS NULL OR start_date <= p_date)
      AND (end_date IS NULL OR end_date >= p_date)
      AND (days_of_week IS NULL OR cardinality(days_of_week) = 0 OR v_weekday = ANY(days_of_week))
      AND (start_time IS NULL OR start_time <= p_start_time)
      AND (end_time IS NULL OR end_time > p_start_time)
  LOOP
    v_discount := LEAST(
      round(p_amount_paise * v_promo.discount_percent / 100.0)::BIGINT,
      COALESCE(v_promo.max_discount_paise, p_amount_paise)
    );
    IF v_discount > v_best_discount OR (v_discount = v_best_discount AND v_promo.priority > COALESCE(v_best.priority, -1)) THEN
      v_best := v_promo;
      v_best_discount := v_discount;
    END IF;
  END LOOP;
  IF v_best_discount = 0 THEN RETURN; END IF;
  RETURN QUERY SELECT v_best.id, v_best.label, v_best_discount;
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_promotion_to_hold()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_promo RECORD;
  v_date DATE;
  v_time TIME;
BEGIN
  v_date := (NEW.starts_at AT TIME ZONE COALESCE((SELECT timezone FROM public.venues WHERE id = NEW.venue_id), 'Asia/Kolkata'))::date;
  v_time := (NEW.starts_at AT TIME ZONE COALESCE((SELECT timezone FROM public.venues WHERE id = NEW.venue_id), 'Asia/Kolkata'))::time;
  SELECT * INTO v_promo FROM public.resolve_booking_promotion(
    NEW.venue_id, NEW.court_id, v_date, v_time,
    EXTRACT(EPOCH FROM (NEW.ends_at - NEW.starts_at)) / 60, COALESCE(NEW.amount_paise, 0)
  );
  IF FOUND AND v_promo.promotion_id IS NOT NULL THEN
    NEW.original_amount_paise := COALESCE(NEW.original_amount_paise, NEW.amount_paise);
    NEW.promotion_id := v_promo.promotion_id;
    NEW.promotion_label := v_promo.label;
    NEW.promotion_discount_paise := v_promo.discount_paise;
    NEW.amount_paise := GREATEST(0, NEW.amount_paise - v_promo.discount_paise);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS holds_apply_promotion ON public.booking_holds;
CREATE TRIGGER holds_apply_promotion BEFORE INSERT ON public.booking_holds
FOR EACH ROW EXECUTE FUNCTION public.apply_promotion_to_hold();

CREATE OR REPLACE FUNCTION public.apply_promotion_to_booking()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_hold RECORD;
  v_promo RECORD;
  v_date DATE;
  v_time TIME;
BEGIN
  IF NEW.hold_id IS NOT NULL THEN
    SELECT * INTO v_hold FROM public.booking_holds WHERE id = NEW.hold_id;
    IF FOUND THEN
      NEW.original_amount_paise := COALESCE(v_hold.original_amount_paise, NEW.original_amount_paise);
      NEW.promotion_id := COALESCE(v_hold.promotion_id, NEW.promotion_id);
      NEW.promotion_label := COALESCE(v_hold.promotion_label, NEW.promotion_label);
      NEW.promotion_discount_paise := COALESCE(v_hold.promotion_discount_paise, NEW.promotion_discount_paise);
    END IF;
    RETURN NEW;
  END IF;

  IF COALESCE(NEW.promotion_id, NULL) IS NULL AND COALESCE(NEW.total_amount_paise, 0) > 0 THEN
    v_date := (NEW.starts_at AT TIME ZONE COALESCE((SELECT timezone FROM public.venues WHERE id = NEW.venue_id), 'Asia/Kolkata'))::date;
    v_time := (NEW.starts_at AT TIME ZONE COALESCE((SELECT timezone FROM public.venues WHERE id = NEW.venue_id), 'Asia/Kolkata'))::time;
    SELECT * INTO v_promo FROM public.resolve_booking_promotion(
      NEW.venue_id, NEW.court_id, v_date, v_time,
      EXTRACT(EPOCH FROM (NEW.ends_at - NEW.starts_at)) / 60, NEW.total_amount_paise
    );
    IF FOUND AND v_promo.promotion_id IS NOT NULL THEN
      NEW.original_amount_paise := NEW.total_amount_paise;
      NEW.promotion_id := v_promo.promotion_id;
      NEW.promotion_label := v_promo.label;
      NEW.promotion_discount_paise := v_promo.discount_paise;
      NEW.amount_paise := GREATEST(0, NEW.amount_paise - v_promo.discount_paise);
      NEW.total_amount_paise := GREATEST(0, NEW.total_amount_paise - v_promo.discount_paise);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS bookings_apply_promotion ON public.bookings;
CREATE TRIGGER bookings_apply_promotion BEFORE INSERT ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.apply_promotion_to_booking();

CREATE OR REPLACE FUNCTION public.venue_active_promotions(p_slug TEXT)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', p.id, 'court_id', p.court_id, 'label', p.label,
    'discount_percent', p.discount_percent, 'max_discount_paise', p.max_discount_paise,
    'start_date', p.start_date, 'end_date', p.end_date,
    'start_time', p.start_time, 'end_time', p.end_time,
    'days_of_week', p.days_of_week, 'priority', p.priority
  )), '[]'::jsonb)
  FROM public.promotions p
  JOIN public.venues v ON v.id = p.venue_id
  WHERE v.slug = p_slug AND v.status = 'approved' AND public.venue_is_public(v.id)
    AND p.is_active AND (p.end_date IS NULL OR p.end_date >= CURRENT_DATE);
$$;

-- ---------------------------------------------------------------------------
-- 7. Booking events and admin/owner support views
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor UUID REFERENCES auth.users(id),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_booking_events_booking ON public.booking_events(booking_id, created_at DESC);
ALTER TABLE public.booking_events ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.booking_events TO authenticated;
CREATE POLICY booking_events_member_read ON public.booking_events FOR SELECT
  USING (
    public.is_platform_admin()
    OR EXISTS (SELECT 1 FROM public.bookings b WHERE b.id = booking_events.booking_id AND (b.user_id = auth.uid() OR public.has_venue_membership(b.venue_id, auth.uid())))
  );

CREATE OR REPLACE FUNCTION public.log_booking_event()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.booking_events (booking_id, event_type, actor, metadata)
  VALUES (NEW.id, CASE WHEN TG_OP = 'INSERT' THEN 'created' ELSE 'status_' || NEW.status::text END,
          auth.uid(), jsonb_build_object('status', NEW.status, 'payment_status', NEW.payment_status));
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS bookings_log_event ON public.bookings;
CREATE TRIGGER bookings_log_event AFTER INSERT OR UPDATE OF status ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.log_booking_event();

CREATE OR REPLACE VIEW public.availability_blocks
WITH (security_invoker = true) AS
SELECT id, venue_id, court_id, starts_at, ends_at, reason, created_by, created_at
FROM public.venue_closures;
GRANT SELECT ON public.availability_blocks TO authenticated, anon;

CREATE OR REPLACE VIEW public.business_members_public
WITH (security_invoker = true) AS
SELECT business_user_id, user_id, role, venue_id FROM public.business_members;
GRANT SELECT ON public.business_members_public TO authenticated;

-- ---------------------------------------------------------------------------
-- 8. Role helper + RLS hardening
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_venue_role(p_venue_id UUID, p_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.venues v WHERE v.id = p_venue_id AND v.owner_user_id = auth.uid()
      AND 'owner' = ANY(p_roles)
  ) OR EXISTS (
    SELECT 1 FROM public.venue_members m
    WHERE m.venue_id = p_venue_id AND m.user_id = auth.uid() AND m.role::text = ANY(p_roles)
  );
$$;

DROP POLICY IF EXISTS coupons_member_all ON public.coupons;
CREATE POLICY coupons_member_manage ON public.coupons FOR ALL
  USING (public.has_venue_role(venue_id, ARRAY['owner','manager']) OR public.is_platform_admin())
  WITH CHECK (public.has_venue_role(venue_id, ARRAY['owner','manager']) OR public.is_platform_admin());

DROP POLICY IF EXISTS partners_member_all ON public.partners;
CREATE POLICY partners_member_manage ON public.partners FOR ALL
  USING (public.has_venue_role(venue_id, ARRAY['owner','manager']) OR public.is_platform_admin())
  WITH CHECK (public.has_venue_role(venue_id, ARRAY['owner','manager']) OR public.is_platform_admin());

DROP POLICY IF EXISTS staff_invites_manage ON public.staff_invitations;
CREATE POLICY staff_invites_manage ON public.staff_invitations FOR ALL
  USING (public.has_venue_role(venue_id, ARRAY['owner','manager']) OR public.is_platform_admin())
  WITH CHECK (public.has_venue_role(venue_id, ARRAY['owner','manager']) OR public.is_platform_admin());

-- Custom domains: no anon token read; status changes only through the admin RPC.
DROP POLICY IF EXISTS domains_public_verified ON public.venue_domains;
DROP POLICY IF EXISTS domains_member_manage ON public.venue_domains;
REVOKE SELECT ON public.venue_domains FROM anon;
GRANT SELECT, INSERT, DELETE ON public.venue_domains TO authenticated;
CREATE POLICY domains_member_read ON public.venue_domains FOR SELECT
  USING (public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());
CREATE POLICY domains_member_insert ON public.venue_domains FOR INSERT
  WITH CHECK (public.has_venue_membership(venue_id, auth.uid()) AND status = 'pending');
CREATE POLICY domains_member_delete ON public.venue_domains FOR DELETE
  USING (public.has_venue_membership(venue_id, auth.uid()) AND status = 'pending');

CREATE OR REPLACE FUNCTION public.guard_venue_domain_status()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT public.is_platform_admin() AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'domain_status_admin_only';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS venue_domains_guard_status ON public.venue_domains;
CREATE TRIGGER venue_domains_guard_status BEFORE UPDATE ON public.venue_domains
FOR EACH ROW EXECUTE FUNCTION public.guard_venue_domain_status();

-- ---------------------------------------------------------------------------
-- 9. Submission / approval / publish gates
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_venue_for_review(p_venue_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user UUID := auth.uid();
  v_venue RECORD;
  v_courts INT;
  v_hours INT;
  v_rules INT;
  v_res RECORD;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.has_venue_role(p_venue_id, ARRAY['owner']) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF NOT public.owner_phone_verified(v_user) THEN RAISE EXCEPTION 'phone_verification_required'; END IF;
  SELECT * INTO v_venue FROM public.venues WHERE id = p_venue_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  IF v_venue.name IS NULL OR v_venue.address IS NULL OR v_venue.locality IS NULL OR v_venue.city IS NULL OR v_venue.state IS NULL OR v_venue.public_phone IS NULL OR COALESCE(v_venue.cover_image, '') = '' THEN
    RAISE EXCEPTION 'venue_incomplete';
  END IF;
  SELECT count(*) INTO v_courts FROM public.courts WHERE venue_id = p_venue_id AND is_active;
  SELECT count(*) INTO v_hours FROM public.operating_hours WHERE venue_id = p_venue_id;
  SELECT count(*) INTO v_rules FROM public.price_rules WHERE venue_id = p_venue_id AND is_active;
  IF v_courts = 0 OR v_hours = 0 OR v_rules = 0 THEN RAISE EXCEPTION 'venue_setup_incomplete'; END IF;
  SELECT * INTO v_res FROM public.venue_slug_reservations WHERE venue_id = p_venue_id AND slug = v_venue.slug AND owner_user_id = v_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'subdomain_not_reserved';
  END IF;
  UPDATE public.venues SET status = 'pending_review', submitted_at = now(), updated_at = now() WHERE id = p_venue_id;
  UPDATE public.venue_slug_reservations SET state = 'pending_approval', updated_at = now(), draft_id = NULL WHERE slug = v_venue.slug;
  UPDATE public.venue_onboarding_drafts SET status = 'submitted', current_step = 6, updated_at = now()
  WHERE user_id = v_user AND venue_id = p_venue_id AND status = 'in_progress';
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_user, 'submit_venue_for_review', 'venues', p_venue_id::text, p_venue_id, jsonb_build_object('slug', v_venue.slug));
  RETURN jsonb_build_object('ok', true, 'status', 'pending_review', 'slug', v_venue.slug);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_venue_status(p_venue_id UUID, p_status public.venue_status)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_admin UUID := auth.uid();
  v_owner UUID;
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT owner_user_id INTO v_owner FROM public.venues WHERE id = p_venue_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  IF p_status = 'approved' THEN
    IF NOT public.owner_phone_verified(v_owner) THEN RAISE EXCEPTION 'owner_phone_not_verified'; END IF;
    UPDATE public.venue_slug_reservations SET state = 'active', updated_at = now()
    WHERE venue_id = p_venue_id AND state IN ('reserved', 'pending_approval');
  ELSIF p_status = 'suspended' THEN
    UPDATE public.venue_slug_reservations SET state = 'suspended', updated_at = now() WHERE venue_id = p_venue_id;
  ELSIF p_status = 'rejected' THEN
    UPDATE public.venue_slug_reservations SET state = 'reserved', updated_at = now() WHERE venue_id = p_venue_id;
  END IF;
  UPDATE public.venues SET status = p_status, updated_at = now() WHERE id = p_venue_id;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_admin, 'admin_set_venue_status', 'venues', p_venue_id::text, p_venue_id, jsonb_build_object('status', p_status));
  RETURN jsonb_build_object('ok', true, 'status', p_status);
END;
$$;

-- ---------------------------------------------------------------------------
-- 10. Grants
-- ---------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.venue_slug_available(TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.check_venue_slug(TEXT, TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.reserve_venue_slug(TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_venue_slug(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owner_phone_status(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owner_phone_verified(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_venue_role(UUID, TEXT[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_branding_draft(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_branding(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_booking_promotion(UUID, UUID, DATE, TIME, INT, BIGINT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.venue_active_promotions(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_venue_for_review(UUID) TO authenticated;
