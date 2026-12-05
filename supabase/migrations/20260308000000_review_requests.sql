-- Turfly review requests (Google review links, owner-mediated wa.me)
-- Forward-only; requires 20260301, 20260304 and 20260307.

-- ---------------------------------------------------------------------------
-- 1. Per-venue review settings
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.review_settings (
  venue_id UUID PRIMARY KEY REFERENCES public.venues(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT false,
  google_review_url TEXT
    CHECK (google_review_url IS NULL OR (google_review_url ~ '^https://' AND length(google_review_url) <= 2048)),
  place_id TEXT CHECK (place_id IS NULL OR (length(place_id) BETWEEN 5 AND 256 AND place_id ~ '^[A-Za-z0-9_-]+$')),
  delay_hours INT NOT NULL DEFAULT 2 CHECK (delay_hours BETWEEN 0 AND 720),
  window_days INT NOT NULL DEFAULT 14 CHECK (window_days BETWEEN 1 AND 90),
  cooldown_days INT NOT NULL DEFAULT 60 CHECK (cooldown_days BETWEEN 0 AND 3650),
  default_language TEXT NOT NULL DEFAULT 'en' CHECK (default_language IN ('en', 'hi', 'mr')),
  templates JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (NOT enabled OR google_review_url IS NOT NULL OR place_id IS NOT NULL)
);

-- ---------------------------------------------------------------------------
-- 2. Requests and suppression list
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.review_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  sport_slug TEXT,
  resource_name TEXT,
  status TEXT NOT NULL DEFAULT 'eligible'
    CHECK (status IN ('eligible', 'link_opened', 'marked_sent', 'skipped', 'opted_out', 'expired')),
  channel TEXT NOT NULL DEFAULT 'wa_me' CHECK (channel IN ('wa_me', 'whatsapp_business')),
  message_snapshot TEXT,
  opened_by UUID REFERENCES auth.users(id),
  opened_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_review_requests_venue_status
  ON public.review_requests(venue_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_review_requests_phone
  ON public.review_requests(venue_id, customer_phone, created_at DESC);

CREATE TABLE IF NOT EXISTS public.review_suppressions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  phone_normalized TEXT NOT NULL CHECK (phone_normalized ~ '^\+[1-9][0-9]{7,14}$'),
  reason TEXT NOT NULL DEFAULT 'owner_request' CHECK (length(reason) <= 200),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (venue_id, phone_normalized)
);

-- ---------------------------------------------------------------------------
-- 3. Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_review_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE
  v_digits TEXT := regexp_replace(COALESCE(p_phone, ''), '[^0-9]', '', 'g');
BEGIN
  IF v_digits = '' THEN RETURN NULL; END IF;
  -- India is the default market; accept a leading country code without
  -- silently reinterpreting other international numbers.
  IF length(v_digits) = 10 AND left(v_digits, 1) IN ('6', '7', '8', '9') THEN
    RETURN '+91' || v_digits;
  END IF;
  IF length(v_digits) = 11 AND left(v_digits, 1) = '0' THEN
    v_digits := substr(v_digits, 2);
    IF left(v_digits, 1) IN ('6', '7', '8', '9') THEN RETURN '+91' || v_digits; END IF;
  END IF;
  IF length(v_digits) = 12 AND left(v_digits, 2) = '91' AND substr(v_digits, 3, 1) IN ('6', '7', '8', '9') THEN
    RETURN '+' || v_digits;
  END IF;
  IF length(v_digits) BETWEEN 8 AND 15 THEN RETURN '+' || v_digits; END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_actor_allowed(p_venue_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL
    AND (
      public.has_venue_role(p_venue_id, ARRAY['owner', 'manager'])
      OR public.is_platform_admin()
    );
$$;

-- ---------------------------------------------------------------------------
-- 4. Eligibility (server-computed; safe phone only to authorized members)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.review_eligible_players(p_venue_id UUID)
RETURNS TABLE (
  booking_id UUID,
  venue_id UUID,
  customer_name TEXT,
  customer_phone TEXT,
  sport_slug TEXT,
  resource_name TEXT,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  google_review_url TEXT,
  preferred_language TEXT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.review_actor_allowed(p_venue_id) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  RETURN QUERY
  SELECT
    b.id,
    b.venue_id,
    b.customer_name,
    public.normalize_review_phone(b.customer_phone) AS customer_phone,
    b.sport_slug,
    COALESCE(c.name, 'Court') AS resource_name,
    b.starts_at,
    b.ends_at,
    COALESCE(NULLIF(rs.google_review_url, ''),
      CASE WHEN rs.place_id IS NOT NULL
        THEN 'https://search.google.com/local/writereview?placeid=' || rs.place_id
        ELSE NULL
      END) AS google_review_url,
    COALESCE(rs.default_language, 'en')
  FROM public.bookings b
  JOIN public.review_settings rs ON rs.venue_id = b.venue_id
  LEFT JOIN public.courts c ON c.id = b.court_id
  WHERE b.venue_id = p_venue_id
    AND rs.enabled
    AND (rs.google_review_url IS NOT NULL OR rs.place_id IS NOT NULL)
    AND b.status IN ('confirmed', 'checked_in', 'completed')
    AND b.ends_at + make_interval(hours => rs.delay_hours) <= now()
    AND b.ends_at >= now() - make_interval(days => rs.window_days)
    AND public.normalize_review_phone(b.customer_phone) IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.review_requests rr WHERE rr.booking_id = b.id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.review_suppressions s
      WHERE s.venue_id = b.venue_id
        AND s.phone_normalized = public.normalize_review_phone(b.customer_phone)
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.review_requests prior
      JOIN public.bookings pb ON pb.id = prior.booking_id
      WHERE prior.venue_id = b.venue_id
        AND prior.created_at > now() - make_interval(days => rs.cooldown_days)
        AND public.normalize_review_phone(pb.customer_phone) = public.normalize_review_phone(b.customer_phone)
    )
  ORDER BY b.ends_at ASC;
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. Record actions (atomic; eligibility rechecked server-side)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_review_link_opened(
  p_booking_id UUID,
  p_message_snapshot TEXT,
  p_channel TEXT DEFAULT 'wa_me'
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_player RECORD;
  v_venue UUID;
  v_request public.review_requests%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF p_channel NOT IN ('wa_me', 'whatsapp_business') THEN RAISE EXCEPTION 'invalid_channel'; END IF;
  IF length(COALESCE(p_message_snapshot, '')) > 4000 THEN RAISE EXCEPTION 'message_too_long'; END IF;

  SELECT b.venue_id INTO v_venue FROM public.bookings b WHERE b.id = p_booking_id;
  IF v_venue IS NULL THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF NOT public.review_actor_allowed(v_venue) THEN RAISE EXCEPTION 'not_authorized'; END IF;

  SELECT * INTO v_player
  FROM public.review_eligible_players(v_venue)
  WHERE booking_id = p_booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'review_not_eligible'; END IF;

  INSERT INTO public.review_requests (
    venue_id, booking_id, customer_name, customer_phone, sport_slug, resource_name,
    status, channel, message_snapshot, opened_by, opened_at
  ) VALUES (
    v_venue, p_booking_id, v_player.customer_name, v_player.customer_phone,
    v_player.sport_slug, v_player.resource_name, 'link_opened', p_channel,
    NULLIF(btrim(COALESCE(p_message_snapshot, '')), ''), v_actor, now()
  )
  ON CONFLICT (booking_id) DO NOTHING
  RETURNING * INTO v_request;

  IF v_request.id IS NULL THEN
    RAISE EXCEPTION 'review_already_recorded';
  END IF;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_actor, 'review_request.link_opened', 'review_requests', v_request.id::TEXT, v_venue,
    jsonb_build_object('booking_id', p_booking_id, 'channel', p_channel));

  RETURN jsonb_build_object(
    'id', v_request.id,
    'booking_id', p_booking_id,
    'customer_name', v_player.customer_name,
    'phone', v_player.customer_phone,
    'sport_slug', v_player.sport_slug,
    'resource_name', v_player.resource_name,
    'starts_at', v_player.starts_at,
    'ends_at', v_player.ends_at,
    'google_review_url', v_player.google_review_url,
    'preferred_language', v_player.preferred_language,
    'status', v_request.status
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_review_request_status(
  p_booking_id UUID,
  p_status TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor UUID := auth.uid();
  v_venue UUID;
  v_phone TEXT;
  v_request_id UUID;
BEGIN
  IF v_actor IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF p_status NOT IN ('marked_sent', 'skipped', 'opted_out') THEN RAISE EXCEPTION 'invalid_status'; END IF;

  SELECT b.venue_id, public.normalize_review_phone(b.customer_phone)
  INTO v_venue, v_phone
  FROM public.bookings b WHERE b.id = p_booking_id;
  IF v_venue IS NULL THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF NOT public.review_actor_allowed(v_venue) THEN RAISE EXCEPTION 'not_authorized'; END IF;

  UPDATE public.review_requests rr
  SET status = p_status, updated_at = now()
  WHERE rr.booking_id = p_booking_id AND rr.venue_id = v_venue
  RETURNING rr.id INTO v_request_id;

  IF v_request_id IS NULL THEN
    INSERT INTO public.review_requests (
      venue_id, booking_id, customer_name, customer_phone, sport_slug, resource_name,
      status, channel, opened_by, opened_at
    )
    SELECT v_venue, p_booking_id, e.customer_name, e.customer_phone, e.sport_slug, e.resource_name,
      p_status, 'wa_me', v_actor, now()
    FROM public.review_eligible_players(v_venue) e
    WHERE e.booking_id = p_booking_id
    RETURNING id INTO v_request_id;
    IF v_request_id IS NULL THEN RAISE EXCEPTION 'review_not_eligible'; END IF;
  END IF;

  IF p_status = 'opted_out' AND v_phone IS NOT NULL THEN
    INSERT INTO public.review_suppressions (venue_id, phone_normalized, reason, created_by)
    VALUES (v_venue, v_phone, COALESCE(NULLIF(left(p_reason, 200), ''), 'owner_request'), v_actor)
    ON CONFLICT (venue_id, phone_normalized) DO NOTHING;
  END IF;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_actor, 'review_request.status', 'review_requests', v_request_id::TEXT, v_venue,
    jsonb_build_object('booking_id', p_booking_id, 'status', p_status));

  RETURN jsonb_build_object('ok', true, 'id', v_request_id, 'status', p_status);
END;
$$;

-- ---------------------------------------------------------------------------
-- 6. RLS and grants
-- ---------------------------------------------------------------------------
ALTER TABLE public.review_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_suppressions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS review_settings_member_manage ON public.review_settings;
CREATE POLICY review_settings_member_manage ON public.review_settings
  FOR ALL TO authenticated
  USING (public.has_venue_role(venue_id, ARRAY['owner', 'manager']) OR public.is_platform_admin())
  WITH CHECK (public.has_venue_role(venue_id, ARRAY['owner', 'manager']) OR public.is_platform_admin());

DROP POLICY IF EXISTS review_requests_member_read ON public.review_requests;
CREATE POLICY review_requests_member_read ON public.review_requests
  FOR SELECT TO authenticated
  USING (public.has_venue_role(venue_id, ARRAY['owner', 'manager']) OR public.is_platform_admin());

DROP POLICY IF EXISTS review_suppressions_member_manage ON public.review_suppressions;
CREATE POLICY review_suppressions_member_manage ON public.review_suppressions
  FOR ALL TO authenticated
  USING (public.has_venue_role(venue_id, ARRAY['owner', 'manager']) OR public.is_platform_admin())
  WITH CHECK (public.has_venue_role(venue_id, ARRAY['owner', 'manager']) OR public.is_platform_admin());

REVOKE ALL ON TABLE public.review_settings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.review_requests FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.review_suppressions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.review_settings TO authenticated;
GRANT SELECT ON public.review_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.review_suppressions TO authenticated;
GRANT ALL ON public.review_settings, public.review_requests, public.review_suppressions TO service_role;

REVOKE ALL ON FUNCTION public.review_eligible_players(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_eligible_players(UUID) TO authenticated;
REVOKE ALL ON FUNCTION public.record_review_link_opened(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_review_link_opened(UUID, TEXT, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.record_review_request_status(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_review_request_status(UUID, TEXT, TEXT) TO authenticated;
REVOKE ALL ON FUNCTION public.normalize_review_phone(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.review_actor_allowed(UUID) FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.review_settings IS
  'Per-venue Google review link and eligibility window. Managed by venue owners/managers only.';
COMMENT ON TABLE public.review_requests IS
  'Owner-mediated review requests. status=link_opened only means wa.me was opened, never delivered/read.';
COMMENT ON TABLE public.review_suppressions IS
  'Venue-scoped do-not-contact list for review requests.';
COMMENT ON FUNCTION public.review_eligible_players(UUID) IS
  'Server-computed eligible players for a venue. Returns normalized phone only to authorized members.';
COMMENT ON FUNCTION public.record_review_link_opened(UUID, TEXT, TEXT) IS
  'Atomically rechecks eligibility and records link_opened. Does not send WhatsApp messages.';
