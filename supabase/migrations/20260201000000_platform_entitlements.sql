-- Turfly production upgrade v2  -  Phase C
-- Plans/entitlements, publishing gates, booking integrity, RLS repairs,
-- availability RPC, admin/owner RPCs, indexes, owner operations tables.
-- Forward-only. Requires 20250101000000, 20260101000000, 20260102000000.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ---------------------------------------------------------------------------
-- 1. Owner accounts (business identity; venues still keyed by owner_user_id)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.owner_accounts (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  business_name TEXT,
  business_type TEXT,
  billing_email TEXT,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO public.owner_accounts (user_id, billing_email, phone)
SELECT p.id, au.email, p.phone
FROM public.profiles p JOIN auth.users au ON au.id = p.id
ON CONFLICT (user_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Plans & entitlements
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  monthly_price_paise BIGINT NOT NULL CHECK (monthly_price_paise >= 0),
  max_active_venues INT NOT NULL DEFAULT 1 CHECK (max_active_venues >= 0),
  max_courts INT NOT NULL DEFAULT 3 CHECK (max_courts >= 0),
  trial_days INT NOT NULL DEFAULT 14 CHECK (trial_days >= 0),
  features JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.subscription_plans (code, name, monthly_price_paise, max_active_venues, max_courts, trial_days, features, sort_order)
VALUES
  ('starter', 'Starter', 99900, 1, 3, 14,
   '{"advanced_pricing": false, "staff": true, "reports": "basic", "expenses": false, "partners": false, "marketing": "qr-share"}'::jsonb, 10),
  ('growth', 'Growth', 129900, 1, 10, 14,
   '{"advanced_pricing": true, "staff": true, "reports": "advanced", "expenses": true, "partners": true, "marketing": "qr-share-campaigns"}'::jsonb, 20)
ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.subscription_entitlement_overrides (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_id UUID REFERENCES public.venues(id) ON DELETE CASCADE,
  feature TEXT NOT NULL CHECK (feature IN ('max_active_venues', 'max_courts')),
  value_int INT NOT NULL CHECK (value_int >= 0),
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  note TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_entitlement_override_scope
  ON public.subscription_entitlement_overrides(owner_user_id, feature, COALESCE(venue_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- Legacy 'pro' plan becomes 'growth'; widen status set.
-- Drop the old CHECK before rewriting the plan values.
ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_plan_check;
ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_status_check;

UPDATE public.subscriptions SET plan = 'growth' WHERE plan = 'pro';
UPDATE public.subscriptions SET monthly_price_paise = 99900 WHERE plan = 'starter' AND monthly_price_paise = 49900;
UPDATE public.subscriptions SET monthly_price_paise = 129900 WHERE plan = 'growth' AND monthly_price_paise = 99900;

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS grace_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

ALTER TABLE public.subscriptions
  ADD CONSTRAINT subscriptions_status_check
  CHECK (status IN ('trialing', 'active', 'past_due', 'grace', 'suspended', 'cancelled', 'expired'));

-- Add FK only when all values exist in plans (they do after the update above).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'subscriptions_plan_fkey'
  ) THEN
    ALTER TABLE public.subscriptions
      ADD CONSTRAINT subscriptions_plan_fkey FOREIGN KEY (plan) REFERENCES public.subscription_plans(code);
  END IF;
END $$;

ALTER TABLE public.subscriptions ALTER COLUMN monthly_price_paise SET DEFAULT 99900;

-- venue extras used by the website editor / public view
ALTER TABLE public.venues
  ADD COLUMN IF NOT EXISTS amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS seo_title TEXT,
  ADD COLUMN IF NOT EXISTS seo_description TEXT,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS theme_color TEXT NOT NULL DEFAULT '#0B241A',
  ADD COLUMN IF NOT EXISTS logo_url TEXT;

ALTER TABLE public.venues DROP CONSTRAINT IF EXISTS venues_rating_check;
UPDATE public.venues v
SET rating = COALESCE((SELECT round(avg(r.rating)::numeric, 1) FROM public.reviews r WHERE r.venue_id = v.id AND r.is_public), 0),
    review_count = (SELECT count(*) FROM public.reviews r WHERE r.venue_id = v.id AND r.is_public);

ALTER TABLE public.venues ALTER COLUMN rating SET DEFAULT 0;

-- special_hours is referenced by the availability RPC; define it early.
CREATE TABLE IF NOT EXISTS public.special_hours (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  court_id UUID REFERENCES public.courts(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  open_time TIME, close_time TIME, is_closed BOOLEAN NOT NULL DEFAULT false,
  note TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (venue_id, court_id, date)
);

-- ---------------------------------------------------------------------------
-- 3. Entitlement predicate & helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.venue_subscription(p_venue_id UUID)
RETURNS public.subscriptions
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.* FROM public.subscriptions s
  WHERE s.venue_id = p_venue_id
  ORDER BY s.created_at DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.venue_max_courts(p_venue_id UUID)
RETURNS INT
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_owner UUID;
  v_plan INT;
  v_override INT;
BEGIN
  SELECT owner_user_id INTO v_owner FROM public.venues WHERE id = p_venue_id;
  SELECT sp.max_courts INTO v_plan
  FROM public.subscriptions s JOIN public.subscription_plans sp ON sp.code = s.plan
  WHERE s.venue_id = p_venue_id
  ORDER BY s.created_at DESC LIMIT 1;
  SELECT value_int INTO v_override FROM public.subscription_entitlement_overrides o
  WHERE o.owner_user_id = v_owner AND o.feature = 'max_courts'
    AND (o.venue_id = p_venue_id OR o.venue_id IS NULL)
    AND (o.expires_at IS NULL OR o.expires_at > now())
  ORDER BY o.venue_id NULLS LAST LIMIT 1;
  RETURN COALESCE(v_override, v_plan, 3);
END;
$$;

CREATE OR REPLACE FUNCTION public.venue_is_entitled(p_venue_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.subscriptions s
    WHERE s.venue_id = p_venue_id
      AND (
        s.status IN ('trialing', 'active')
        OR (s.status IN ('past_due', 'grace') AND COALESCE(s.grace_until, s.current_period_end, now()) > now())
      )
      AND (s.current_period_end IS NULL OR s.current_period_end > now() - INTERVAL '1 day')
  );
$$;

CREATE OR REPLACE FUNCTION public.venue_is_public(p_venue_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.venues v
    WHERE v.id = p_venue_id
      AND v.status = 'approved'
      AND public.venue_is_entitled(v.id)
      AND (SELECT count(*) FROM public.courts c WHERE c.venue_id = v.id AND c.is_active) <= public.venue_max_courts(v.id)
  );
$$;

-- Legacy alias used by existing policies.
CREATE OR REPLACE FUNCTION public.venue_is_published(p_venue_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.venue_is_public(p_venue_id);
$$;

-- ---------------------------------------------------------------------------
-- 4. Guard triggers (publishing, membership, court limits, slugs, ratings)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.venues_guard_member_changes()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.owner_user_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'owner_mismatch';
    END IF;
    IF NEW.status <> 'draft' OR NEW.verified OR NEW.featured THEN
      RAISE EXCEPTION 'venue_must_start_as_draft';
    END IF;
    IF EXISTS (SELECT 1 FROM public.reserved_slugs rs WHERE rs.slug = NEW.slug) THEN
      RAISE EXCEPTION 'slug_reserved';
    END IF;
    RETURN NEW;
  END IF;

  -- Update path: members may only submit drafts; everything privileged is admin-only.
  IF NOT public.has_venue_membership(OLD.id, auth.uid()) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
    RAISE EXCEPTION 'owner_change_forbidden';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT (OLD.status = 'draft' AND NEW.status = 'pending_review') THEN
    RAISE EXCEPTION 'status_change_requires_admin';
  END IF;

  IF NEW.verified IS DISTINCT FROM OLD.verified
     OR NEW.featured IS DISTINCT FROM OLD.featured
     OR NEW.rating IS DISTINCT FROM OLD.rating
     OR NEW.review_count IS DISTINCT FROM OLD.review_count
     OR NEW.published_at IS DISTINCT FROM OLD.published_at
     OR NEW.review_notes IS DISTINCT FROM OLD.review_notes THEN
    RAISE EXCEPTION 'admin_fields_forbidden';
  END IF;

  IF EXISTS (SELECT 1 FROM public.reserved_slugs rs WHERE rs.slug = NEW.slug) THEN
    RAISE EXCEPTION 'slug_reserved';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS venues_guard_member_changes ON public.venues;
CREATE TRIGGER venues_guard_member_changes
  BEFORE INSERT OR UPDATE ON public.venues
  FOR EACH ROW EXECUTE FUNCTION public.venues_guard_member_changes();

CREATE OR REPLACE FUNCTION public.venues_set_published_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'approved' AND NEW.published_at IS NULL THEN
    NEW.published_at := now();
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS venues_set_published_at ON public.venues;
CREATE TRIGGER venues_set_published_at BEFORE INSERT OR UPDATE ON public.venues
FOR EACH ROW EXECUTE FUNCTION public.venues_set_published_at();

CREATE OR REPLACE FUNCTION public.courts_enforce_plan_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_count INT;
  v_limit INT;
  v_status public.venue_status;
BEGIN
  IF NEW.is_active IS NOT TRUE THEN
    RETURN NEW;
  END IF;
  IF auth.role() = 'service_role' OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;
  -- Drafts may exceed limits; only approved venues are gated.
  SELECT status INTO v_status FROM public.venues WHERE id = NEW.venue_id;
  IF v_status IS DISTINCT FROM 'approved' THEN
    RETURN NEW;
  END IF;
  v_limit := public.venue_max_courts(NEW.venue_id);
  SELECT count(*) INTO v_count FROM public.courts c WHERE c.venue_id = NEW.venue_id AND c.is_active;
  IF v_count >= v_limit THEN
    RAISE EXCEPTION 'plan_court_limit_reached';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS courts_enforce_plan_limit ON public.courts;
CREATE TRIGGER courts_enforce_plan_limit BEFORE INSERT ON public.courts
FOR EACH ROW EXECUTE FUNCTION public.courts_enforce_plan_limit();

CREATE OR REPLACE FUNCTION public.members_guard_role_changes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_callers_roles TEXT[];
  v_owner_count INT;
BEGIN
  IF COALESCE(auth.role(), '') NOT IN ('authenticated', 'anon') OR public.is_platform_admin() THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.user_id = auth.uid() AND NEW.role <> 'owner'
     AND EXISTS (SELECT 1 FROM public.staff_invitations si WHERE si.venue_id = NEW.venue_id
                 AND lower(si.email) = lower(COALESCE(auth.jwt() ->> 'email',''))
                 AND si.status = 'pending' AND si.expires_at > now()) THEN
    RETURN NEW;
  END IF;

  -- A venue creator may insert their own owner membership (first member).
  IF TG_OP = 'INSERT' AND NEW.user_id = auth.uid() AND NEW.role = 'owner'
     AND EXISTS (SELECT 1 FROM public.venues v WHERE v.id = NEW.venue_id AND v.owner_user_id = auth.uid()) THEN
    RETURN NEW;
  END IF;

  SELECT array_agg(m.role::text) INTO v_callers_roles
  FROM public.venue_members m
  WHERE m.venue_id = COALESCE(NEW.venue_id, OLD.venue_id) AND m.user_id = auth.uid();

  IF v_callers_roles IS NULL THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.venues v WHERE v.id = NEW.venue_id AND v.owner_user_id = auth.uid()) THEN
      RETURN NEW;
    END IF;
    IF NEW.role = 'owner' AND NOT ('owner' = ANY(v_callers_roles)) THEN
      RAISE EXCEPTION 'owner_grant_forbidden';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.role <> OLD.role THEN
      IF NEW.role = 'owner' AND NOT ('owner' = ANY(v_callers_roles)) THEN
        RAISE EXCEPTION 'owner_grant_forbidden';
      END IF;
      IF NOT ('owner' = ANY(v_callers_roles) OR 'manager' = ANY(v_callers_roles)) THEN
        RAISE EXCEPTION 'not_authorized';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.role = 'owner' THEN
      SELECT count(*) INTO v_owner_count FROM public.venue_members m
      WHERE m.venue_id = OLD.venue_id AND m.role = 'owner';
      IF v_owner_count <= 1 AND NOT public.is_platform_admin() THEN
        RAISE EXCEPTION 'last_owner_forbidden';
      END IF;
    END IF;
    IF OLD.user_id <> auth.uid() AND NOT ('owner' = ANY(v_callers_roles) OR 'manager' = ANY(v_callers_roles)) THEN
      RAISE EXCEPTION 'not_authorized';
    END IF;
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS members_guard_role_changes ON public.venue_members;
CREATE TRIGGER members_guard_role_changes BEFORE INSERT OR UPDATE OR DELETE ON public.venue_members
FOR EACH ROW EXECUTE FUNCTION public.members_guard_role_changes();

-- ---------------------------------------------------------------------------
-- 5. Booking integrity columns + snapshot
-- ---------------------------------------------------------------------------
ALTER TABLE public.booking_holds
  ADD COLUMN IF NOT EXISTS amount_paise BIGINT CHECK (amount_paise IS NULL OR amount_paise >= 0),
  ADD COLUMN IF NOT EXISTS applied_rule_id UUID,
  ADD COLUMN IF NOT EXISTS applied_rule_name TEXT;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS applied_rule_id UUID,
  ADD COLUMN IF NOT EXISTS applied_rule_name TEXT,
  ADD COLUMN IF NOT EXISTS pricing_snapshot JSONB,
  ADD COLUMN IF NOT EXISTS payment_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id);

-- Holds are now protected even in the check-then-insert race window.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'exclude_overlapping_holds') THEN
    ALTER TABLE public.booking_holds
      ADD CONSTRAINT exclude_overlapping_holds
      EXCLUDE USING gist (court_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_holds_expiry ON public.booking_holds(hold_expires_at);
CREATE INDEX IF NOT EXISTS idx_bookings_venue_time ON public.bookings(venue_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_bookings_court_time ON public.bookings(court_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_bookings_customer_time ON public.bookings(user_id, starts_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_payment_expiry ON public.bookings(payment_expires_at) WHERE status = 'pending_payment';
CREATE INDEX IF NOT EXISTS idx_venues_public_city ON public.venues(city, status) WHERE status = 'approved';
CREATE INDEX IF NOT EXISTS idx_venues_owner ON public.venues(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_members_user ON public.venue_members(user_id);
CREATE INDEX IF NOT EXISTS idx_price_rules_venue_active ON public.price_rules(venue_id, is_active);
CREATE INDEX IF NOT EXISTS idx_closures_court_time ON public.venue_closures(court_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_reviews_venue_created ON public.reviews(venue_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_provider_order ON public.payments(provider, provider_order_id);
CREATE INDEX IF NOT EXISTS idx_refunds_payment ON public.refunds(payment_id);
CREATE INDEX IF NOT EXISTS idx_audit_venue_time ON public.audit_logs(venue_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscriptions_venue_status ON public.subscriptions(venue_id, status) WHERE status IN ('trialing','active','past_due','grace');
CREATE INDEX IF NOT EXISTS idx_venues_name_trgm ON public.venues USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_venues_locality_trgm ON public.venues USING gin (locality gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- 6. Price resolution with rule identity (server-only pricing source)
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.resolve_booking_price(UUID, UUID, DATE, TIME, INT);

CREATE OR REPLACE FUNCTION public.resolve_booking_price(
  p_venue_id UUID,
  p_court_id UUID,
  p_date DATE,
  p_start_time TIME,
  p_duration_minutes INT
)
RETURNS TABLE (
  amount_paise BIGINT,
  rule_id UUID,
  rule_name TEXT,
  is_peak_hour BOOLEAN
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_default BIGINT;
  v_rule RECORD;
  v_best RECORD;
  v_best_score INT := -1;
  v_score INT;
  v_weekday INT := EXTRACT(DOW FROM p_date)::INT;
  v_amount BIGINT;
BEGIN
  SELECT starting_price_paise INTO v_default FROM public.venues WHERE id = p_venue_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'venue_not_found';
  END IF;

  FOR v_rule IN
    SELECT * FROM public.price_rules
    WHERE venue_id = p_venue_id AND is_active
      AND (court_id IS NULL OR court_id = p_court_id)
      AND (days_of_week IS NULL OR cardinality(days_of_week) = 0 OR v_weekday = ANY(days_of_week))
      AND (start_date IS NULL OR start_date <= p_date)
      AND (end_date IS NULL OR end_date >= p_date)
      AND (start_time IS NULL OR start_time <= p_start_time)
      AND (end_time IS NULL OR end_time > p_start_time)
  LOOP
    v_score := 0;
    IF v_rule.court_id = p_court_id THEN v_score := v_score + 1000; END IF;
    IF v_rule.rule_type = 'special_date' THEN v_score := v_score + 500;
    ELSIF v_rule.rule_type = 'peak_hours' THEN v_score := v_score + 300;
    ELSIF v_rule.rule_type IN ('weekend','weekday') THEN v_score := v_score + 100;
    END IF;
    v_score := v_score + COALESCE(v_rule.priority, 0);
    IF v_score > v_best_score THEN
      v_best_score := v_score;
      v_best := v_rule;
    END IF;
  END LOOP;

  IF v_best_score = -1 THEN
    v_amount := COALESCE(v_default, 0) * p_duration_minutes / 60;
    RETURN QUERY SELECT v_amount, NULL::UUID, 'Venue default'::TEXT, FALSE;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    (v_best.price_per_hour_paise * p_duration_minutes / 60),
    v_best.id,
    v_best.name,
    (v_best.rule_type = 'peak_hours' OR (v_best.start_time IS NOT NULL AND v_best.start_time >= '17:00'::time));
END;
$$;

-- ---------------------------------------------------------------------------
-- 7. Availability JSON (no PII) for public + owner slot UIs
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.public_venue_day(p_slug TEXT, p_date DATE)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_venue RECORD;
  v_weekday INT := EXTRACT(DOW FROM p_date)::INT;
  v_tz TEXT;
  v_day_start TIMESTAMPTZ;
  v_day_end TIMESTAMPTZ;
BEGIN
  SELECT id, timezone INTO v_venue
  FROM public.venues
  WHERE slug = p_slug AND public.venue_is_public(id);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'venue_not_found';
  END IF;
  v_tz := COALESCE(v_venue.timezone, 'Asia/Kolkata');
  v_day_start := (p_date - INTERVAL '1 day') AT TIME ZONE v_tz;
  v_day_end := (p_date + INTERVAL '2 days') AT TIME ZONE v_tz;

  RETURN jsonb_build_object(
    'venue_id', v_venue.id,
    'slug', p_slug,
    'date', p_date,
    'timezone', v_tz,
    'server_time', now(),
    'courts', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'supported_sports', c.supported_sports,
        'default_duration_minutes', c.default_duration_minutes,
        'buffer_minutes', c.buffer_minutes
      ) ORDER BY c.name)
      FROM public.courts c WHERE c.venue_id = v_venue.id AND c.is_active
    ), '[]'::jsonb),
    'hours', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'court_id', h.court_id, 'weekday', h.weekday,
        'open_time', h.open_time, 'close_time', h.close_time, 'is_closed', h.is_closed
      ))
      FROM public.operating_hours h
      WHERE h.venue_id = v_venue.id AND h.weekday = v_weekday
    ), '[]'::jsonb),
    'special_hours', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'court_id', sh.court_id, 'open_time', sh.open_time,
        'close_time', sh.close_time, 'is_closed', sh.is_closed, 'note', sh.note
      ))
      FROM public.special_hours sh WHERE sh.venue_id = v_venue.id AND sh.date = p_date
    ), '[]'::jsonb),
    'busy', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'court_id', b.court_id, 'starts_at', b.starts_at, 'ends_at', b.ends_at, 'kind', 'booking'
      ))
      FROM public.bookings b
      WHERE b.venue_id = v_venue.id
        AND b.status IN ('held','pending_payment','confirmed','checked_in','completed')
        AND b.starts_at >= v_day_start AND b.starts_at < v_day_end
    ), '[]'::jsonb) || COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'court_id', h.court_id, 'starts_at', h.starts_at, 'ends_at', h.ends_at, 'kind', 'hold'
      ))
      FROM public.booking_holds h
      WHERE h.venue_id = v_venue.id AND h.hold_expires_at > now()
        AND h.starts_at >= v_day_start AND h.starts_at < v_day_end
    ), '[]'::jsonb) || COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'court_id', c.court_id, 'starts_at', c.starts_at, 'ends_at', c.ends_at, 'kind', 'closure'
      ))
      FROM public.venue_closures c
      WHERE c.venue_id = v_venue.id
        AND c.starts_at >= v_day_start AND c.starts_at < v_day_end
    ), '[]'::jsonb),
    'price_rules', COALESCE((
      SELECT jsonb_agg(to_jsonb(r) - 'created_at' - 'venue_id')
      FROM public.price_rules r WHERE r.venue_id = v_venue.id AND r.is_active
    ), '[]'::jsonb)
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 8. Booking RPCs (v2): advisory lock, snapshots, hold amount, safe inserts
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_booking_hold(
  p_slug TEXT,
  p_court_id UUID,
  p_sport_slug TEXT,
  p_date DATE,
  p_start_time TIME,
  p_duration_minutes INT
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_venue RECORD;
  v_court RECORD;
  v_hours RECORD;
  v_weekday INT;
  v_ts_start TIMESTAMPTZ;
  v_ts_end TIMESTAMPTZ;
  v_hold_id UUID;
  v_price RECORD;
  v_conflict BOOLEAN;
BEGIN
  SELECT * INTO v_venue FROM public.venues WHERE slug = p_slug;
  IF NOT FOUND OR NOT public.venue_is_public(v_venue.id) THEN
    RAISE EXCEPTION 'venue_not_published';
  END IF;

  SELECT * INTO v_court FROM public.courts
  WHERE id = p_court_id AND venue_id = v_venue.id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'court_not_found'; END IF;
  IF NOT (v_court.supported_sports @> ARRAY[p_sport_slug]) THEN
    RAISE EXCEPTION 'sport_not_supported';
  END IF;

  v_weekday := EXTRACT(DOW FROM p_date)::INT;
  SELECT * INTO v_hours FROM public.operating_hours
  WHERE venue_id = v_venue.id AND (court_id = p_court_id OR court_id IS NULL) AND weekday = v_weekday AND NOT is_closed
  ORDER BY court_id NULLS LAST LIMIT 1;
  IF NOT FOUND OR p_start_time < v_hours.open_time
     OR (p_start_time + make_interval(mins => p_duration_minutes))::time > v_hours.close_time THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  v_ts_start := (p_date + p_start_time) AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata');
  v_ts_end := v_ts_start + make_interval(mins => p_duration_minutes);
  IF v_ts_start <= now() OR p_duration_minutes < 15 OR p_duration_minutes > 300 THEN
    RAISE EXCEPTION 'invalid_time_window';
  END IF;

  -- Serialize hold creation per physical resource.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_court_id::TEXT, 0));
  DELETE FROM public.booking_holds WHERE hold_expires_at < now() AND court_id = p_court_id;

  SELECT EXISTS (
    SELECT 1 FROM (
      SELECT 1 FROM public.bookings b
      WHERE b.court_id = p_court_id AND b.status IN ('held','pending_payment','confirmed','checked_in','completed')
        AND b.time_range && tstzrange(v_ts_start, v_ts_end, '[)')
      UNION ALL
      SELECT 1 FROM public.booking_holds h
      WHERE h.court_id = p_court_id AND h.hold_expires_at > now()
        AND tstzrange(h.starts_at, h.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
      UNION ALL
      SELECT 1 FROM public.venue_closures c
      WHERE (c.court_id = p_court_id OR c.court_id IS NULL)
        AND tstzrange(c.starts_at, c.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
    ) x
  ) INTO v_conflict;
  IF v_conflict THEN RAISE EXCEPTION 'slot_not_available'; END IF;

  SELECT * INTO v_price FROM public.resolve_booking_price(v_venue.id, p_court_id, p_date, p_start_time, p_duration_minutes);

  INSERT INTO public.booking_holds (court_id, venue_id, sport_slug, starts_at, ends_at, created_by, hold_expires_at, amount_paise, applied_rule_id, applied_rule_name)
  VALUES (p_court_id, v_venue.id, p_sport_slug, v_ts_start, v_ts_end, auth.uid(), now() + INTERVAL '10 minutes', v_price.amount_paise, v_price.rule_id, v_price.rule_name)
  RETURNING id INTO v_hold_id;

  RETURN jsonb_build_object(
    'hold_id', v_hold_id,
    'expires_at', now() + INTERVAL '10 minutes',
    'amount_paise', v_price.amount_paise,
    'applied_rule_id', v_price.rule_id,
    'applied_rule_name', v_price.rule_name,
    'venue_id', v_venue.id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_booking_from_hold(
  p_hold_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT,
  p_team_size INT,
  p_special_requests TEXT,
  p_payment_method public.payment_method,
  p_booking_source TEXT,
  p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_hold RECORD;
  v_venue RECORD;
  v_code TEXT;
  v_booking_id UUID;
  v_amount BIGINT;
  v_status public.booking_status;
  v_pay_status public.payment_status;
  v_attempts INT := 0;
  v_lookup_token TEXT;
  v_lookup_hash TEXT;
  v_expires TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_hold FROM public.booking_holds WHERE id = p_hold_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'hold_not_found'; END IF;
  IF v_hold.hold_expires_at < now() THEN
    DELETE FROM public.booking_holds WHERE id = p_hold_id;
    RAISE EXCEPTION 'hold_expired';
  END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = v_hold.venue_id;
  IF NOT public.venue_is_public(v_venue.id) THEN
    DELETE FROM public.booking_holds WHERE id = p_hold_id;
    RAISE EXCEPTION 'venue_not_published';
  END IF;

  IF p_payment_method = 'pay_at_venue' THEN
    v_status := 'confirmed';
    v_pay_status := 'pay_at_venue';
    v_expires := NULL;
  ELSE
    v_status := 'pending_payment';
    v_pay_status := 'pending';
    v_expires := now() + INTERVAL '30 minutes';
  END IF;

  IF p_user_id IS NOT NULL AND v_hold.created_by IS NOT NULL AND v_hold.created_by <> p_user_id THEN
    RAISE EXCEPTION 'hold_user_mismatch';
  END IF;

  v_amount := v_hold.amount_paise;
  IF v_amount IS NULL THEN
    SELECT COALESCE(rp.amount_paise, 0) INTO v_amount FROM public.resolve_booking_price(
      v_hold.venue_id, v_hold.court_id,
      (v_hold.starts_at AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata'))::date,
      (v_hold.starts_at AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata'))::time,
      EXTRACT(EPOCH FROM (v_hold.ends_at - v_hold.starts_at)) / 60
    ) rp;
  END IF;

  <<code_loop>>
  LOOP
    v_attempts := v_attempts + 1;
    IF v_attempts > 5 THEN RAISE EXCEPTION 'code_generation_failed'; END IF;
    v_code := 'TRF-' || substr(upper(md5(random()::TEXT || clock_timestamp()::TEXT)), 1, 6);
    BEGIN
      INSERT INTO public.bookings (
        public_code, venue_id, court_id, sport_slug, starts_at, ends_at,
        customer_name, customer_phone, customer_email, team_size, special_requests,
        amount_paise, total_amount_paise,
        status, payment_status, payment_method, booking_source, user_id, hold_id,
        applied_rule_id, applied_rule_name, pricing_snapshot, payment_expires_at,
        lookup_created_at
      ) VALUES (
        v_code, v_hold.venue_id, v_hold.court_id, v_hold.sport_slug, v_hold.starts_at, v_hold.ends_at,
        p_customer_name, p_customer_phone, p_customer_email, p_team_size, p_special_requests,
        v_amount, v_amount,
        v_status, v_pay_status, p_payment_method, p_booking_source, p_user_id, p_hold_id,
        v_hold.applied_rule_id, v_hold.applied_rule_name,
        jsonb_build_object('amount_paise', v_amount, 'rule_id', v_hold.applied_rule_id, 'rule_name', v_hold.applied_rule_name, 'priced_at', now()),
        v_expires, now()
      )
      RETURNING id INTO v_booking_id;
      EXIT code_loop;
    EXCEPTION WHEN unique_violation OR exclusion_violation THEN
      v_booking_id := NULL;
    END;
  END LOOP code_loop;

  DELETE FROM public.booking_holds WHERE id = p_hold_id;

  v_lookup_token := encode(gen_random_bytes(24), 'hex');
  v_lookup_hash := encode(digest(v_lookup_token, 'sha256'), 'hex');
  UPDATE public.bookings SET lookup_token_hash = v_lookup_hash WHERE id = v_booking_id;

  RETURN jsonb_build_object(
    'booking_id', v_booking_id,
    'public_code', v_code,
    'amount_paise', v_amount,
    'status', v_status,
    'payment_status', v_pay_status,
    'lookup_token', v_lookup_token,
    'payment_expires_at', v_expires
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.create_manual_booking(
  p_venue_id UUID,
  p_court_id UUID,
  p_sport_slug TEXT,
  p_date DATE,
  p_start_time TIME,
  p_duration_minutes INT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_notes TEXT DEFAULT NULL,
  p_source TEXT DEFAULT 'manual_phone'
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_venue RECORD;
  v_court RECORD;
  v_hours RECORD;
  v_ts_start TIMESTAMPTZ;
  v_ts_end TIMESTAMPTZ;
  v_price RECORD;
  v_code TEXT;
  v_booking_id UUID;
  v_conflict BOOLEAN;
  v_attempts INT := 0;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.has_venue_membership(p_venue_id, v_caller) THEN RAISE EXCEPTION 'not_authorized'; END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = p_venue_id;
  SELECT * INTO v_court FROM public.courts WHERE id = p_court_id AND venue_id = p_venue_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'court_not_found'; END IF;
  IF NOT (v_court.supported_sports @> ARRAY[p_sport_slug]) THEN RAISE EXCEPTION 'sport_not_supported'; END IF;

  SELECT * INTO v_hours FROM public.operating_hours
  WHERE venue_id = p_venue_id AND (court_id = p_court_id OR court_id IS NULL)
    AND weekday = EXTRACT(DOW FROM p_date)::INT AND NOT is_closed
  ORDER BY court_id NULLS LAST LIMIT 1;
  IF NOT FOUND OR p_start_time < v_hours.open_time
     OR (p_start_time + make_interval(mins => p_duration_minutes))::time > v_hours.close_time THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  v_ts_start := (p_date + p_start_time) AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata');
  v_ts_end := v_ts_start + make_interval(mins => p_duration_minutes);
  IF p_duration_minutes < 15 OR p_duration_minutes > 300 THEN RAISE EXCEPTION 'invalid_time_window'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_court_id::TEXT, 0));
  DELETE FROM public.booking_holds WHERE hold_expires_at < now() AND court_id = p_court_id;

  SELECT EXISTS (
    SELECT 1 FROM (
      SELECT 1 FROM public.bookings b
      WHERE b.court_id = p_court_id AND b.status IN ('held','pending_payment','confirmed','checked_in','completed')
        AND b.time_range && tstzrange(v_ts_start, v_ts_end, '[)')
      UNION ALL
      SELECT 1 FROM public.booking_holds h
      WHERE h.court_id = p_court_id AND h.hold_expires_at > now()
        AND tstzrange(h.starts_at, h.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
      UNION ALL
      SELECT 1 FROM public.venue_closures c
      WHERE (c.court_id = p_court_id OR c.court_id IS NULL)
        AND tstzrange(c.starts_at, c.ends_at, '[)') && tstzrange(v_ts_start, v_ts_end, '[)')
    ) x
  ) INTO v_conflict;
  IF v_conflict THEN RAISE EXCEPTION 'slot_not_available'; END IF;

  SELECT * INTO v_price FROM public.resolve_booking_price(p_venue_id, p_court_id, p_date, p_start_time, p_duration_minutes);

  <<code_loop>>
  LOOP
    v_attempts := v_attempts + 1;
    IF v_attempts > 5 THEN RAISE EXCEPTION 'code_generation_failed'; END IF;
    v_code := 'TRF-' || substr(upper(md5(random()::TEXT || clock_timestamp()::TEXT)), 1, 6);
    BEGIN
      INSERT INTO public.bookings (
        public_code, venue_id, court_id, sport_slug, starts_at, ends_at, customer_name, customer_phone,
        special_requests, amount_paise, total_amount_paise,
        status, payment_status, payment_method, booking_source,
        applied_rule_id, applied_rule_name, pricing_snapshot, updated_by
      ) VALUES (
        v_code, p_venue_id, p_court_id, p_sport_slug, v_ts_start, v_ts_end,
        p_customer_name, p_customer_phone, p_notes, v_price.amount_paise, v_price.amount_paise,
        'confirmed', 'pay_at_venue', 'pay_at_venue'::public.payment_method, p_source,
        v_price.rule_id, v_price.rule_name,
        jsonb_build_object('amount_paise', v_price.amount_paise, 'rule_id', v_price.rule_id, 'rule_name', v_price.rule_name, 'priced_at', now(), 'manual', true),
        v_caller
      ) RETURNING id INTO v_booking_id;
      EXIT code_loop;
    EXCEPTION WHEN unique_violation OR exclusion_violation THEN
      v_booking_id := NULL;
    END;
  END LOOP code_loop;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_caller, 'create_manual_booking', 'bookings', v_booking_id, p_venue_id,
          jsonb_build_object('source', p_source, 'amount', v_price.amount_paise));

  RETURN jsonb_build_object('booking_id', v_booking_id, 'public_code', v_code, 'amount_paise', v_price.amount_paise);
END;
$$;

-- expire holds and stale pending-payment bookings
CREATE OR REPLACE FUNCTION public.expire_stale_holds()
RETURNS INT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_count INT;
BEGIN
  DELETE FROM public.booking_holds WHERE hold_expires_at < now() - INTERVAL '1 minute';
  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE public.bookings
  SET status = 'expired', updated_at = now()
  WHERE status = 'pending_payment' AND payment_expires_at IS NOT NULL AND payment_expires_at < now();

  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- 9. Cancellation, guest cancellation, owner status ops
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_own_booking(p_booking_id UUID, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_b RECORD;
  v_hours DOUBLE PRECISION;
  v_refund BIGINT := 0;
  v_eligible BOOLEAN;
  v_payment RECORD;
  v_venue RECORD;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;

  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id AND user_id = v_caller FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF v_b.status NOT IN ('confirmed', 'pending_payment', 'held') THEN RAISE EXCEPTION 'invalid_state'; END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = v_b.venue_id;
  v_hours := EXTRACT(EPOCH FROM (v_b.starts_at - now())) / 3600.0;
  v_eligible := v_hours >= COALESCE(v_venue.cancellation_hours, 4);

  IF v_b.payment_method <> 'pay_at_venue' AND v_b.payment_status = 'paid' AND v_eligible THEN
    v_refund := (v_b.total_amount_paise * COALESCE(v_venue.refund_percentage, 100) / 100)::BIGINT;
  END IF;

  UPDATE public.bookings
  SET status = 'cancelled_by_customer',
      payment_status = CASE WHEN v_refund > 0 THEN 'refunded'::public.payment_status ELSE payment_status END,
      cancellation_reason = p_reason,
      cancelled_at = now(),
      updated_at = now()
  WHERE id = p_booking_id AND status IN ('confirmed', 'pending_payment', 'held');

  IF v_refund > 0 THEN
    SELECT * INTO v_payment FROM public.payments
    WHERE booking_id = p_booking_id AND status = 'captured'
    ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN
      INSERT INTO public.refunds (payment_id, amount_paise, status, reason, created_by)
      VALUES (v_payment.id, v_refund, 'initiated', p_reason, v_caller);
    END IF;
  END IF;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_caller, 'cancel_booking', 'bookings', p_booking_id, v_b.venue_id,
          jsonb_build_object('reason', p_reason, 'refund_paise', v_refund, 'eligible', v_eligible));

  RETURN jsonb_build_object('cancelled', TRUE, 'refund_paise', v_refund, 'eligible', v_eligible);
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_booking_by_token(p_lookup_token TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_b RECORD;
  v_venue RECORD;
  v_hash TEXT;
  v_hours DOUBLE PRECISION;
  v_refund BIGINT := 0;
  v_payment RECORD;
BEGIN
  v_hash := encode(digest(p_lookup_token, 'sha256'), 'hex');
  SELECT * INTO v_b FROM public.bookings WHERE lookup_token_hash = v_hash FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF v_b.status NOT IN ('confirmed', 'pending_payment', 'held') THEN RAISE EXCEPTION 'invalid_state'; END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = v_b.venue_id;
  v_hours := EXTRACT(EPOCH FROM (v_b.starts_at - now())) / 3600.0;
  IF v_b.payment_method <> 'pay_at_venue' AND v_b.payment_status = 'paid' AND v_hours >= COALESCE(v_venue.cancellation_hours, 4) THEN
    v_refund := (v_b.total_amount_paise * COALESCE(v_venue.refund_percentage, 100) / 100)::BIGINT;
  END IF;

  UPDATE public.bookings
  SET status = 'cancelled_by_customer',
      payment_status = CASE WHEN v_refund > 0 THEN 'refunded'::public.payment_status ELSE payment_status END,
      cancellation_reason = p_reason,
      cancelled_at = now(),
      updated_at = now()
  WHERE id = v_b.id AND status IN ('confirmed', 'pending_payment', 'held');

  IF v_refund > 0 THEN
    SELECT * INTO v_payment FROM public.payments WHERE booking_id = v_b.id AND status = 'captured' ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN
      INSERT INTO public.refunds (payment_id, amount_paise, status, reason)
      VALUES (v_payment.id, v_refund, 'initiated', p_reason);
    END IF;
  END IF;

  RETURN jsonb_build_object('cancelled', TRUE, 'refund_paise', v_refund);
END;
$$;

CREATE OR REPLACE FUNCTION public.owner_set_booking_status(
  p_booking_id UUID,
  p_status public.booking_status,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_b RECORD;
  v_venue RECORD;
  v_payment RECORD;
  v_refund BIGINT := 0;
  v_allowed public.booking_status[];
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF NOT public.has_venue_membership(v_b.venue_id, v_caller) THEN RAISE EXCEPTION 'not_authorized'; END IF;

  v_allowed := CASE
    WHEN v_b.status IN ('pending_payment', 'held') THEN ARRAY['confirmed','cancelled_by_venue','expired']::public.booking_status[]
    WHEN v_b.status = 'confirmed' THEN ARRAY['checked_in','completed','cancelled_by_venue','no_show']::public.booking_status[]
    WHEN v_b.status = 'checked_in' THEN ARRAY['completed','no_show']::public.booking_status[]
    ELSE ARRAY[]::public.booking_status[]
  END;
  IF NOT (p_status = ANY(v_allowed)) THEN RAISE EXCEPTION 'invalid_transition'; END IF;

  IF p_status = 'cancelled_by_venue' AND v_b.payment_status = 'paid' THEN
    SELECT * INTO v_venue FROM public.venues WHERE id = v_b.venue_id;
    v_refund := v_b.total_amount_paise;
    SELECT * INTO v_payment FROM public.payments WHERE booking_id = p_booking_id AND status = 'captured' ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN
      INSERT INTO public.refunds (payment_id, amount_paise, status, reason, created_by)
      VALUES (v_payment.id, v_refund, 'initiated', COALESCE(p_reason, 'venue cancellation'), v_caller);
    END IF;
  END IF;

  UPDATE public.bookings
  SET status = p_status,
      payment_status = CASE WHEN p_status = 'cancelled_by_venue' AND v_refund > 0 THEN 'refunded'::public.payment_status ELSE payment_status END,
      cancelled_at = CASE WHEN p_status = 'cancelled_by_venue' THEN now() ELSE cancelled_at END,
      cancellation_reason = CASE WHEN p_status = 'cancelled_by_venue' THEN COALESCE(p_reason, cancellation_reason) ELSE cancellation_reason END,
      checked_in_at = CASE WHEN p_status = 'checked_in' THEN now() ELSE checked_in_at END,
      completed_at = CASE WHEN p_status = 'completed' THEN now() ELSE completed_at END,
      updated_by = v_caller,
      updated_at = now()
  WHERE id = p_booking_id;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_caller, 'owner_set_booking_status', 'bookings', p_booking_id, v_b.venue_id,
          jsonb_build_object('from', v_b.status, 'to', p_status, 'refund_paise', v_refund));

  RETURN jsonb_build_object('status', p_status, 'refund_paise', v_refund);
END;
$$;

-- ---------------------------------------------------------------------------
-- 10. RLS repairs
-- ---------------------------------------------------------------------------
-- remove blanket member update on bookings (money/ownership)
DROP POLICY IF EXISTS bookings_member_update ON public.bookings;
-- audit writes: admins may insert their own entries; never regular members
DROP POLICY IF EXISTS audit_service_write ON public.audit_logs;
DROP POLICY IF EXISTS audit_admin_insert ON public.audit_logs;
CREATE POLICY audit_admin_insert ON public.audit_logs FOR INSERT WITH CHECK (public.is_platform_admin());
-- replace membership policies with role-guarded versions
DROP POLICY IF EXISTS members_insert_owner ON public.venue_members;
DROP POLICY IF EXISTS members_delete_owner ON public.venue_members;
CREATE POLICY members_insert_manager ON public.venue_members FOR INSERT
  WITH CHECK (
    public.has_venue_membership(venue_id, auth.uid())
    AND (role <> 'owner' OR EXISTS (
      SELECT 1 FROM public.venue_members m WHERE m.venue_id = venue_members.venue_id AND m.user_id = auth.uid() AND m.role = 'owner'
    ) OR EXISTS (
      SELECT 1 FROM public.venues v WHERE v.id = venue_members.venue_id AND v.owner_user_id = auth.uid()
    ))
  );
CREATE POLICY members_delete_manager ON public.venue_members FOR DELETE
  USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.venue_members m WHERE m.venue_id = venue_members.venue_id AND m.user_id = auth.uid() AND m.role IN ('owner','manager'))
    OR public.is_platform_admin()
  );

-- public reads gated by entitlement now
DROP POLICY IF EXISTS venues_public_read ON public.venues;
CREATE POLICY venues_public_read ON public.venues FOR SELECT
  USING (public.venue_is_public(id) OR public.has_venue_membership(id, auth.uid()) OR public.is_platform_admin());

-- owners start drafts; prevent self-approve on insert
DROP POLICY IF EXISTS venues_member_insert ON public.venues;
CREATE POLICY venues_member_insert ON public.venues FOR INSERT
  WITH CHECK (owner_user_id = auth.uid() AND status = 'draft' AND verified = false AND featured = false);

-- verified reviews only (policy references bookings; no PII leak)
DROP POLICY IF EXISTS reviews_insert_verified ON public.reviews;
CREATE POLICY reviews_insert_verified ON public.reviews FOR INSERT
  WITH CHECK (
    customer_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id AND b.user_id = auth.uid()
        AND b.venue_id = venue_id AND b.status = 'completed'
    )
  );

DROP POLICY IF EXISTS reviews_admin_all ON public.reviews;
CREATE POLICY reviews_admin_all ON public.reviews FOR ALL USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_one_per_booking
  ON public.reviews(booking_id) WHERE booking_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.reviews_recalc_venue_rating()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_venue UUID;
BEGIN
  v_venue := COALESCE(NEW.venue_id, OLD.venue_id);
  UPDATE public.venues v SET
    rating = COALESCE((SELECT round(avg(r.rating)::numeric, 1) FROM public.reviews r WHERE r.venue_id = v_venue AND r.is_public), 0),
    review_count = (SELECT count(*) FROM public.reviews r WHERE r.venue_id = v_venue AND r.is_public)
  WHERE v.id = v_venue;
  RETURN COALESCE(NEW, OLD);
END;
$$;
DROP TRIGGER IF EXISTS reviews_recalc_venue_rating ON public.reviews;
CREATE TRIGGER reviews_recalc_venue_rating
AFTER INSERT OR UPDATE OR DELETE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.reviews_recalc_venue_rating();

-- ---------------------------------------------------------------------------
-- 11. Owner ops tables: special hours, favorites, expenses, staff, support
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.special_hours (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  court_id UUID REFERENCES public.courts(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  open_time TIME,
  close_time TIME,
  is_closed BOOLEAN NOT NULL DEFAULT false,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (venue_id, court_id, date)
);
CREATE INDEX IF NOT EXISTS idx_special_hours_venue_date ON public.special_hours(venue_id, date);

CREATE TABLE IF NOT EXISTS public.venue_favorites (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, venue_id)
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  spent_on DATE NOT NULL DEFAULT CURRENT_DATE,
  category TEXT NOT NULL,
  description TEXT,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  paid_via TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_expenses_venue_date ON public.expenses(venue_id, spent_on DESC);

CREATE TABLE IF NOT EXISTS public.staff_invitations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role public.venue_role NOT NULL DEFAULT 'staff' CHECK (role <> 'owner'),
  token_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','revoked','expired')),
  invited_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '7 days',
  UNIQUE (venue_id, email)
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  opened_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  venue_id UUID REFERENCES public.venues(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','waiting','resolved','closed')),
  admin_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_support_status ON public.support_tickets(status, created_at DESC);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS booking_updates BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS email_updates BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.owner_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_entitlement_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.special_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venue_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.subscription_plans TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.owner_accounts TO authenticated;
GRANT INSERT, DELETE ON public.venue_favorites TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.special_hours TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_invitations TO authenticated;
GRANT SELECT, INSERT ON public.support_tickets TO authenticated;

CREATE POLICY plans_public_read ON public.subscription_plans FOR SELECT
  USING (is_active OR public.is_platform_admin());
CREATE POLICY plans_admin_all ON public.subscription_plans FOR ALL USING (public.is_platform_admin());

CREATE POLICY owner_accounts_self ON public.owner_accounts FOR ALL
  USING (user_id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_platform_admin());

CREATE POLICY overrides_owner_read ON public.subscription_entitlement_overrides FOR SELECT
  USING (owner_user_id = auth.uid() OR public.is_platform_admin());
CREATE POLICY overrides_admin_all ON public.subscription_entitlement_overrides FOR ALL
  USING (public.is_platform_admin());

CREATE POLICY special_hours_select ON public.special_hours FOR SELECT
  USING (public.venue_is_public(venue_id) OR public.has_venue_membership(venue_id, auth.uid()) OR public.is_platform_admin());
CREATE POLICY special_hours_member_all ON public.special_hours FOR ALL
  USING (public.has_venue_membership(venue_id, auth.uid()))
  WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));

CREATE POLICY favorites_self ON public.venue_favorites FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY expenses_member_all ON public.expenses FOR ALL
  USING (public.has_venue_membership(venue_id, auth.uid()))
  WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));

CREATE POLICY staff_invites_select ON public.staff_invitations FOR SELECT
  USING (
    public.has_venue_membership(venue_id, auth.uid())
    OR public.is_platform_admin()
    OR lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );
CREATE POLICY staff_invites_manage ON public.staff_invitations FOR ALL
  USING (public.has_venue_membership(venue_id, auth.uid()))
  WITH CHECK (public.has_venue_membership(venue_id, auth.uid()));

CREATE POLICY support_insert_self ON public.support_tickets FOR INSERT
  WITH CHECK (opened_by = auth.uid() AND (venue_id IS NULL OR public.has_venue_membership(venue_id, auth.uid())));
CREATE POLICY support_select_scope ON public.support_tickets FOR SELECT
  USING (opened_by = auth.uid() OR (venue_id IS NOT NULL AND public.has_venue_membership(venue_id, auth.uid())) OR public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- 12. Public safe projection (no internal notes / owner ids)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_venues
WITH (security_invoker = true) AS
SELECT
  v.id, v.slug, v.name, v.status, v.tagline, v.about, v.locality, v.city, v.state,
  v.address, v.google_maps_url, v.lat, v.lng, v.rating, v.review_count,
  v.starting_price_paise, v.cover_image, v.gallery_images, v.amenities,
  v.public_phone, v.public_email, v.sports, v.whatsapp_greeting,
  v.cancellation_hours, v.refund_percentage, v.rain_policy, v.timezone,
  v.verified, v.featured, v.theme_color, v.logo_url, v.social_links,
  v.seo_title, v.seo_description, v.published_at, v.created_at
FROM public.venues v
WHERE public.venue_is_public(v.id);
GRANT SELECT ON public.public_venues TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 13. Admin RPCs (audited; no unrelated bypasses)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_venue_status(p_venue_id UUID, p_status public.venue_status)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin UUID := auth.uid();
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  UPDATE public.venues SET status = p_status, updated_at = now() WHERE id = p_venue_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_admin, 'admin_set_venue_status', 'venues', p_venue_id, p_venue_id, jsonb_build_object('status', p_status));
  RETURN jsonb_build_object('ok', true, 'status', p_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_subscription(
  p_venue_id UUID,
  p_plan TEXT,
  p_status TEXT,
  p_period_end TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_admin UUID := auth.uid();
  v_price BIGINT;
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  SELECT monthly_price_paise INTO v_price FROM public.subscription_plans WHERE code = p_plan AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'plan_not_found'; END IF;
  INSERT INTO public.subscriptions (venue_id, plan, status, monthly_price_paise, current_period_start, current_period_end)
  VALUES (p_venue_id, p_plan, p_status, v_price, now(), COALESCE(p_period_end, now() + INTERVAL '1 month'))
  ON CONFLICT (venue_id) DO UPDATE
    SET plan = EXCLUDED.plan, status = EXCLUDED.status, monthly_price_paise = EXCLUDED.monthly_price_paise,
        current_period_start = EXCLUDED.current_period_start,
        current_period_end = COALESCE(p_period_end, EXCLUDED.current_period_end),
        updated_at = now();
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_admin, 'admin_set_subscription', 'subscriptions', p_venue_id, p_venue_id,
          jsonb_build_object('plan', p_plan, 'status', p_status));
  RETURN jsonb_build_object('ok', true, 'plan', p_plan, 'status', p_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_booking_status(p_booking_id UUID, p_status public.booking_status)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin UUID := auth.uid();
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  UPDATE public.bookings SET status = p_status, updated_at = now() WHERE id = p_booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, metadata)
  VALUES (v_admin, 'admin_set_booking_status', 'bookings', p_booking_id, jsonb_build_object('status', p_status));
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_plan(
  p_code TEXT,
  p_name TEXT,
  p_price_paise BIGINT,
  p_max_venues INT,
  p_max_courts INT,
  p_features JSONB,
  p_is_active BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin UUID := auth.uid();
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  INSERT INTO public.subscription_plans (code, name, monthly_price_paise, max_active_venues, max_courts, features, is_active)
  VALUES (p_code, p_name, p_price_paise, p_max_venues, p_max_courts, p_features, p_is_active)
  ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name, monthly_price_paise = EXCLUDED.monthly_price_paise,
    max_active_venues = EXCLUDED.max_active_venues, max_courts = EXCLUDED.max_courts,
    features = EXCLUDED.features, is_active = EXCLUDED.is_active, updated_at = now();
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, metadata)
  VALUES (v_admin, 'admin_upsert_plan', 'subscription_plans', p_code, jsonb_build_object('price', p_price_paise));
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_support_status(p_ticket_id UUID, p_status TEXT, p_reply TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_admin UUID := auth.uid();
BEGIN
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  UPDATE public.support_tickets SET status = p_status, admin_reply = COALESCE(p_reply, admin_reply), updated_at = now()
  WHERE id = p_ticket_id;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, metadata)
  VALUES (v_admin, 'admin_set_support_status', 'support_tickets', p_ticket_id, jsonb_build_object('status', p_status));
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ---------------------------------------------------------------------------
-- 14. Owner operations RPCs
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.owner_request_upgrade(p_venue_id UUID, p_target_plan TEXT, p_note TEXT DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user UUID := auth.uid(); v_ticket UUID;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.has_venue_membership(p_venue_id, v_user) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  INSERT INTO public.support_tickets (opened_by, venue_id, subject, message, status)
  VALUES (v_user, p_venue_id, 'Plan change request',
          COALESCE(p_note, 'Requested plan: ' || p_target_plan), 'open')
  RETURNING id INTO v_ticket;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_user, 'owner_request_upgrade', 'support_tickets', v_ticket, p_venue_id, jsonb_build_object('plan', p_target_plan));
  RETURN v_ticket;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_staff_invitation(p_lookup_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_email TEXT := lower(COALESCE(auth.jwt() ->> 'email', ''));
  v_hash TEXT := encode(digest(p_lookup_token, 'sha256'), 'hex');
  v_inv RECORD;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO v_inv FROM public.staff_invitations
  WHERE token_hash = v_hash AND status = 'pending' AND expires_at > now() FOR UPDATE;
  IF NOT FOUND OR lower(v_inv.email) <> v_email THEN RAISE EXCEPTION 'invitation_invalid'; END IF;
  INSERT INTO public.venue_members (venue_id, user_id, role)
  VALUES (v_inv.venue_id, auth.uid(), v_inv.role)
  ON CONFLICT (venue_id, user_id) DO UPDATE SET role = EXCLUDED.role;
  UPDATE public.staff_invitations SET status = 'accepted', accepted_at = now() WHERE id = v_inv.id;
  RETURN jsonb_build_object('ok', true, 'venue_id', v_inv.venue_id, 'role', v_inv.role);
END;
$$;

CREATE OR REPLACE FUNCTION public.owner_entitlements(p_venue_id UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_owner UUID;
  v_plan_code TEXT;
  v_sub_status TEXT;
  v_period_end TIMESTAMPTZ;
  v_plan_name TEXT := 'No plan';
  v_plan_courts INT := 3;
  v_plan_venues INT := 1;
  v_plan_features JSONB := '{}'::jsonb;
  v_courts INT;
  v_override INT;
BEGIN
  SELECT owner_user_id INTO v_owner FROM public.venues WHERE id = p_venue_id;
  IF v_owner IS NULL OR NOT (public.has_venue_membership(p_venue_id, auth.uid()) OR public.is_platform_admin()) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT s.plan, s.status, s.current_period_end
  INTO v_plan_code, v_sub_status, v_period_end
  FROM public.subscriptions s WHERE s.venue_id = p_venue_id ORDER BY s.created_at DESC LIMIT 1;

  IF v_plan_code IS NOT NULL THEN
    SELECT sp.name, sp.max_courts, sp.max_active_venues, sp.features
    INTO v_plan_name, v_plan_courts, v_plan_venues, v_plan_features
    FROM public.subscription_plans sp WHERE sp.code = v_plan_code;
  END IF;

  SELECT count(*) INTO v_courts FROM public.courts WHERE venue_id = p_venue_id AND is_active;

  SELECT value_int INTO v_override FROM public.subscription_entitlement_overrides o
  WHERE o.owner_user_id = v_owner AND o.feature = 'max_courts'
    AND (o.venue_id = p_venue_id OR o.venue_id IS NULL)
    AND (o.expires_at IS NULL OR o.expires_at > now())
  ORDER BY o.venue_id NULLS LAST LIMIT 1;

  RETURN jsonb_build_object(
    'plan', COALESCE(v_plan_code, 'none'),
    'plan_name', COALESCE(v_plan_name, 'No plan'),
    'status', COALESCE(v_sub_status, 'none'),
    'period_end', v_period_end,
    'max_courts', COALESCE(v_override, v_plan_courts),
    'active_courts', v_courts,
    'max_active_venues', COALESCE(v_plan_venues, 1),
    'can_publish', public.venue_is_entitled(p_venue_id),
    'is_public', public.venue_is_public(p_venue_id),
    'features', COALESCE(v_plan_features, '{}'::jsonb)
  );
END;
$$;
-- ---------------------------------------------------------------------------
-- 15. Grants (after all definitions)
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.public_venue_day(TEXT, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_venue_day(TEXT, DATE) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_entitlements(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owner_request_upgrade(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_staff_invitation(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_booking_by_token(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_set_booking_status(UUID, public.booking_status, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_venue_status(UUID, public.venue_status) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_subscription(UUID, TEXT, TEXT, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_booking_status(UUID, public.booking_status) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_plan(TEXT, TEXT, BIGINT, INT, INT, JSONB, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_support_status(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.venue_is_public(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.venue_is_entitled(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.venue_max_courts(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.venue_subscription(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_booking_price(UUID, UUID, DATE, TIME, INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_booking_hold(TEXT, UUID, TEXT, DATE, TIME, INT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_booking_from_hold(UUID, TEXT, TEXT, TEXT, INT, TEXT, public.payment_method, TEXT, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_manual_booking(UUID, UUID, TEXT, DATE, TIME, INT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.expire_stale_holds() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_own_booking(UUID, TEXT) TO authenticated;

GRANT SELECT ON public.public_venues TO anon, authenticated;

-- Profiles visibility for co-members and platform admins (needed for staff/admin consoles).
DROP POLICY IF EXISTS profiles_admin_read ON public.profiles;
CREATE POLICY profiles_admin_read ON public.profiles FOR SELECT
  USING (
    public.is_platform_admin()
    OR EXISTS (
      SELECT 1 FROM public.venue_members me
      JOIN public.venue_members them ON them.venue_id = me.venue_id
      WHERE me.user_id = auth.uid() AND them.user_id = profiles.id
    )
  );