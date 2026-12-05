-- Turfly permission enforcement and ownership/slug integrity (20260315).
-- Forward-only. Applies the audited P0/P1 database gaps without rewriting an
-- earlier migration:
--   * permission-aware RLS for bookings, holds, payments, refunds, events,
--     invitations, subscriptions, support tickets and members;
--   * manage_pricing/manage_resources/manage_bookings write gates;
--   * co-owner permissions, first-owner membership insert and slug attachment;
--   * suspended-owner access/publication gates;
--   * hidden internal views and public availability projection;
--   * export_data enforcement RPC;
--   * safe non-concurrent indexes for the real access paths.

-- ---------------------------------------------------------------------------
-- 1. Permission helpers and suspended-owner helper
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.owner_account_active(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_user_id IS NOT NULL
     AND COALESCE((
       SELECT oa.status = 'active'
       FROM public.owner_accounts oa
       WHERE oa.user_id = p_user_id
     ), true);
$$;
REVOKE ALL ON FUNCTION public.owner_account_active(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_account_active(UUID) TO authenticated, service_role;

COMMENT ON FUNCTION public.owner_account_active(UUID) IS
  'False only when an owner_accounts row exists with status=suspended. Missing rows are legacy-active; used by membership, permission and publication gates.';

-- Co-owners are owners, not explicit-only staff. A suspended account loses
-- every effective permission, including the primary-owner shortcut.
CREATE OR REPLACE FUNCTION public._venue_permission_for(
  p_venue_id UUID,
  p_user_id UUID,
  p_permission TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_owner UUID;
  v_role TEXT;
  v_granted BOOLEAN;
BEGIN
  IF p_venue_id IS NULL OR p_user_id IS NULL OR p_permission IS NULL THEN
    RETURN false;
  END IF;
  IF p_permission NOT IN (
    'view_bookings', 'manage_bookings', 'cancel_bookings', 'mark_collected',
    'refund', 'view_finance', 'manage_pricing', 'manage_resources',
    'manage_website', 'manage_staff', 'export_data', 'send_reviews',
    'manage_notifications', 'check_in'
  ) THEN
    RETURN false;
  END IF;

  IF NOT public.owner_account_active(p_user_id) THEN
    RETURN false;
  END IF;

  SELECT owner_user_id INTO v_owner FROM public.venues WHERE id = p_venue_id;
  IF v_owner IS NULL THEN RETURN false; END IF;

  -- An owner always has every permission, even without a venue_members row.
  IF v_owner = p_user_id THEN RETURN true; END IF;

  SELECT role::TEXT INTO v_role
  FROM public.venue_members
  WHERE venue_id = p_venue_id AND user_id = p_user_id;
  IF v_role IS NULL THEN RETURN false; END IF;

  -- A co-owner membership is an owner and receives the full matrix.
  IF v_role = 'owner' THEN RETURN true; END IF;

  -- Explicit grants/revocations override role defaults.
  SELECT granted INTO v_granted
  FROM public.venue_permissions
  WHERE venue_id = p_venue_id AND user_id = p_user_id AND permission = p_permission;
  IF FOUND THEN RETURN v_granted; END IF;

  IF v_role = 'manager' THEN RETURN true; END IF;
  IF v_role = 'bookings_only' THEN
    RETURN p_permission IN ('view_bookings', 'manage_bookings', 'check_in', 'mark_collected');
  END IF;
  IF v_role = 'staff' THEN
    RETURN false;
  END IF;
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public._venue_permission_for(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.has_booking_permission(
  p_booking_id UUID,
  p_permission TEXT
)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((
    SELECT public._venue_permission_for(b.venue_id, auth.uid(), p_permission)
    FROM public.bookings b
    WHERE b.id = p_booking_id
  ), false);
$$;
REVOKE ALL ON FUNCTION public.has_booking_permission(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_booking_permission(UUID, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_payment_permission(
  p_payment_id UUID,
  p_permission TEXT
)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((
    SELECT public._venue_permission_for(b.venue_id, auth.uid(), p_permission)
    FROM public.payments p
    JOIN public.bookings b ON b.id = p.booking_id
    WHERE p.id = p_payment_id
  ), false);
$$;
REVOKE ALL ON FUNCTION public.has_payment_permission(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_payment_permission(UUID, TEXT) TO authenticated, service_role;

-- Self/admin-only membership answers; arbitrary UUIDs no longer provide an
-- oracle. Suspended owner accounts lose tenant access.
CREATE OR REPLACE FUNCTION public.has_venue_membership(
  p_venue_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    p_venue_id IS NOT NULL
    AND p_user_id IS NOT NULL
    AND (p_user_id = auth.uid() OR public.is_platform_admin())
    AND public.owner_account_active(p_user_id)
    AND (
      EXISTS (
        SELECT 1 FROM public.venue_members m
        WHERE m.venue_id = p_venue_id AND m.user_id = p_user_id
      )
      OR EXISTS (
        SELECT 1 FROM public.venues v
        WHERE v.id = p_venue_id AND v.owner_user_id = p_user_id
      )
    ),
    false
  );
$$;
REVOKE ALL ON FUNCTION public.has_venue_membership(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_venue_membership(UUID, UUID) TO anon, authenticated, service_role;

-- Preserve the 20260313 active-venue limit and add the suspended-owner gate.
CREATE OR REPLACE FUNCTION public.venue_is_public(p_venue_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.venues v
    WHERE v.id = p_venue_id
      AND v.status = 'approved'
      AND public.owner_account_active(v.owner_user_id)
      AND public.venue_is_entitled(v.id)
      AND (SELECT count(*) FROM public.courts c WHERE c.venue_id = v.id AND c.is_active) <= public.venue_max_courts(v.id)
      AND (
        SELECT count(*)
        FROM public.venues peer
        WHERE peer.owner_user_id = v.owner_user_id
          AND peer.status = 'approved'
          AND public.owner_account_active(peer.owner_user_id)
          AND public.venue_is_entitled(peer.id)
          AND (SELECT count(*) FROM public.courts pc WHERE pc.venue_id = peer.id AND pc.is_active) <= public.venue_max_courts(peer.id)
          AND peer.created_at <= v.created_at
      ) <= COALESCE(
        (SELECT sp.max_active_venues
         FROM public.subscriptions s
         JOIN public.subscription_plans sp ON sp.code = s.plan
         WHERE s.venue_id = v.id
         ORDER BY s.created_at DESC
         LIMIT 1),
        1
      )
  );
$$;
REVOKE ALL ON FUNCTION public.venue_is_public(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.venue_is_public(UUID) TO anon, authenticated, service_role;

-- Business-state helpers are not public API. venue_is_public remains anon-safe
-- because it is SECURITY DEFINER and still owner-executes the internals.
REVOKE ALL ON FUNCTION public.venue_is_entitled(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.venue_is_entitled(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.venue_max_courts(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.venue_max_courts(UUID) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Permission-aware data boundary
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS bookings_select ON public.bookings;
CREATE POLICY bookings_select ON public.bookings FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_venue_permission(venue_id, 'view_bookings')
    OR public.has_venue_permission(venue_id, 'manage_bookings')
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS holds_select_member ON public.booking_holds;
CREATE POLICY holds_select_member ON public.booking_holds FOR SELECT TO authenticated
  USING (
    public.has_venue_permission(venue_id, 'view_bookings')
    OR public.has_venue_permission(venue_id, 'manage_bookings')
    OR public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS payments_member_read ON public.payments;
CREATE POLICY payments_member_read ON public.payments FOR SELECT TO authenticated
  USING (
    public.has_booking_permission(booking_id, 'view_finance')
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS refunds_member_read ON public.refunds;
CREATE POLICY refunds_member_read ON public.refunds FOR SELECT TO authenticated
  USING (
    public.has_payment_permission(payment_id, 'view_finance')
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS booking_events_member_read ON public.booking_events;
CREATE POLICY booking_events_member_read ON public.booking_events FOR SELECT TO authenticated
  USING (
    public.has_booking_permission(booking_id, 'view_bookings')
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS staff_invites_select ON public.staff_invitations;
CREATE POLICY staff_invites_select ON public.staff_invitations FOR SELECT TO authenticated
  USING (
    (
      public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
      AND public.owner_account_active(auth.uid())
    )
    OR public.has_venue_permission(venue_id, 'manage_staff')
    OR lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS subscriptions_member_read ON public.subscriptions;
CREATE POLICY subscriptions_member_read ON public.subscriptions FOR SELECT TO authenticated
  USING (
    (
      public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
      AND public.owner_account_active(auth.uid())
    )
    OR public.has_venue_permission(venue_id, 'view_finance')
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS support_select_scope ON public.support_tickets;
CREATE POLICY support_select_scope ON public.support_tickets FOR SELECT TO authenticated
  USING (
    opened_by = auth.uid()
    OR (
      venue_id IS NOT NULL
      AND public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
      AND public.owner_account_active(auth.uid())
    )
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS members_select ON public.venue_members;
CREATE POLICY members_select ON public.venue_members FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
      AND public.owner_account_active(auth.uid())
    )
    OR public.is_platform_admin()
  );

-- Least-privilege writes: pricing/resources are permission-gated, not merely
-- membership-gated. SELECT stays unchanged (public rules are already safe).
DROP POLICY IF EXISTS rules_member_all ON public.price_rules;
DROP POLICY IF EXISTS rules_pricing_write ON public.price_rules;
CREATE POLICY rules_pricing_write ON public.price_rules FOR ALL TO authenticated
  USING (public.has_venue_permission(venue_id, 'manage_pricing') OR public.is_platform_admin())
  WITH CHECK (public.has_venue_permission(venue_id, 'manage_pricing') OR public.is_platform_admin());

DROP POLICY IF EXISTS hours_member_all ON public.operating_hours;
DROP POLICY IF EXISTS hours_resources_write ON public.operating_hours;
CREATE POLICY hours_resources_write ON public.operating_hours FOR ALL TO authenticated
  USING (public.has_venue_permission(venue_id, 'manage_resources') OR public.is_platform_admin())
  WITH CHECK (public.has_venue_permission(venue_id, 'manage_resources') OR public.is_platform_admin());

DROP POLICY IF EXISTS special_hours_member_all ON public.special_hours;
DROP POLICY IF EXISTS special_hours_resources_write ON public.special_hours;
CREATE POLICY special_hours_resources_write ON public.special_hours FOR ALL TO authenticated
  USING (public.has_venue_permission(venue_id, 'manage_resources') OR public.is_platform_admin())
  WITH CHECK (public.has_venue_permission(venue_id, 'manage_resources') OR public.is_platform_admin());

DROP POLICY IF EXISTS closures_member_all ON public.venue_closures;
DROP POLICY IF EXISTS closures_resources_write ON public.venue_closures;
CREATE POLICY closures_resources_write ON public.venue_closures FOR ALL TO authenticated
  USING (public.has_venue_permission(venue_id, 'manage_resources') OR public.is_platform_admin())
  WITH CHECK (public.has_venue_permission(venue_id, 'manage_resources') OR public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- 3. Membership / ownership integrity
-- ---------------------------------------------------------------------------
-- The venue creator can insert the first owner membership even without an
-- existing venue_members row. Managers may add operational staff but can
-- never grant owner.
DROP POLICY IF EXISTS members_insert_scoped ON public.venue_members;
CREATE POLICY members_insert_scoped ON public.venue_members FOR INSERT TO authenticated
  WITH CHECK (
    public.has_venue_permission(venue_id, 'manage_staff')
    AND (
      (
        role = 'owner'
        AND public.has_venue_role(venue_id, ARRAY['owner'])
      )
      OR (
        role <> 'owner'
        AND (
          public.has_venue_role(venue_id, ARRAY['owner'])
          OR role IN ('staff', 'bookings_only')
        )
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Slug attachment RPC (direct updates remain revoked)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.attach_slug_reservation(
  p_slug TEXT,
  p_venue_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user UUID := auth.uid();
  v_slug TEXT := public.normalize_venue_slug(p_slug);
  v_venue RECORD;
  v_res RECORD;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF v_slug IS NULL OR v_slug = '' THEN RAISE EXCEPTION 'invalid_slug'; END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = p_venue_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  IF v_venue.owner_user_id <> v_user AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF public.normalize_venue_slug(v_venue.slug) <> v_slug THEN
    RAISE EXCEPTION 'slug_mismatch';
  END IF;

  SELECT * INTO v_res
  FROM public.venue_slug_reservations
  WHERE slug = v_slug
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'reservation_not_found'; END IF;
  IF v_res.owner_user_id <> v_user AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF v_res.state NOT IN ('reserved', 'pending_approval') THEN
    RAISE EXCEPTION 'invalid_reservation_state';
  END IF;

  UPDATE public.venue_slug_reservations
  SET venue_id = p_venue_id,
      updated_at = now()
  WHERE slug = v_slug;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_user, 'attach_slug_reservation', 'venue_slug_reservations', v_slug,
    p_venue_id, jsonb_build_object('slug', v_slug)
  );

  RETURN jsonb_build_object('ok', true, 'slug', v_slug, 'venue_id', p_venue_id);
END;
$$;
REVOKE ALL ON FUNCTION public.attach_slug_reservation(TEXT, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attach_slug_reservation(TEXT, UUID) TO authenticated, service_role;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.venue_slug_reservations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.venue_slug_reservations TO authenticated;

-- Submission sees the attached reservation. Any co-owner may submit as long as
-- the reservation belongs to the venue's primary owner.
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
  SELECT * INTO v_res
  FROM public.venue_slug_reservations
  WHERE venue_id = p_venue_id
    AND slug = v_venue.slug
    AND owner_user_id = v_venue.owner_user_id
    AND state IN ('reserved', 'pending_approval');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'subdomain_not_reserved';
  END IF;
  UPDATE public.venues SET status = 'pending_review', submitted_at = now(), updated_at = now() WHERE id = p_venue_id;
  UPDATE public.venue_slug_reservations
  SET state = 'pending_approval', updated_at = now(), draft_id = NULL
  WHERE venue_id = p_venue_id AND slug = v_venue.slug;
  UPDATE public.venue_onboarding_drafts SET status = 'submitted', current_step = 6, updated_at = now()
  WHERE user_id = v_user AND venue_id = p_venue_id AND status = 'in_progress';
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_user, 'submit_venue_for_review', 'venues', p_venue_id::text, p_venue_id, jsonb_build_object('slug', v_venue.slug));
  RETURN jsonb_build_object('ok', true, 'status', 'pending_review', 'slug', v_venue.slug);
END;
$$;
REVOKE ALL ON FUNCTION public.submit_venue_for_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_venue_for_review(UUID) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Hidden internal views and public availability projection
-- ---------------------------------------------------------------------------
ALTER VIEW public.pending_online_payments SET (security_invoker = true);
REVOKE ALL ON TABLE public.pending_online_payments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.pending_online_payments TO service_role;

REVOKE ALL ON TABLE public.business_members FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.business_members TO service_role;

REVOKE ALL ON TABLE public.availability_blocks FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, venue_id, court_id, starts_at, ends_at, reason, created_at)
  ON TABLE public.availability_blocks TO anon, authenticated;
GRANT SELECT ON TABLE public.availability_blocks TO service_role;

-- ---------------------------------------------------------------------------
-- 6. RPC permission gates
-- ---------------------------------------------------------------------------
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
  IF NOT public.has_venue_permission(p_venue_id, 'manage_bookings') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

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
REVOKE ALL ON FUNCTION public.create_manual_booking(UUID, UUID, TEXT, DATE, TIME, INT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_manual_booking(UUID, UUID, TEXT, DATE, TIME, INT, TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.reschedule_booking(
  p_booking_id UUID,
  p_date DATE,
  p_start_time TIME,
  p_duration_minutes INT
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_b RECORD;
  v_venue RECORD;
  v_court RECORD;
  v_hours RECORD;
  v_member BOOLEAN;
  v_starts TIMESTAMPTZ;
  v_ends TIMESTAMPTZ;
  v_price RECORD;
  v_conflict BOOLEAN;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  v_member := public.has_venue_membership(v_b.venue_id, v_caller);
  IF NOT (v_member OR v_b.user_id = v_caller) THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF v_member AND NOT public.has_venue_permission(v_b.venue_id, 'manage_bookings') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;
  IF v_b.status <> 'confirmed' THEN RAISE EXCEPTION 'invalid_state'; END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = v_b.venue_id;
  IF NOT v_member AND NOT public.venue_is_public(v_venue.id) THEN RAISE EXCEPTION 'venue_not_published'; END IF;

  IF NOT v_member THEN
    IF v_b.starts_at - now() < make_interval(hours => COALESCE(v_venue.cancellation_hours, 4)) THEN
      RAISE EXCEPTION 'reschedule_window_closed';
    END IF;
  END IF;

  SELECT * INTO v_court FROM public.courts WHERE id = v_b.court_id;
  SELECT * INTO v_hours FROM public.operating_hours
  WHERE venue_id = v_venue.id AND (court_id = v_b.court_id OR court_id IS NULL)
    AND weekday = EXTRACT(DOW FROM p_date)::INT AND NOT is_closed
  ORDER BY court_id NULLS LAST LIMIT 1;
  IF NOT FOUND OR p_start_time < v_hours.open_time
     OR (p_start_time + make_interval(mins => p_duration_minutes))::time > v_hours.close_time THEN
    RAISE EXCEPTION 'outside_operating_hours';
  END IF;

  v_starts := (p_date + p_start_time) AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata');
  v_ends := v_starts + make_interval(mins => p_duration_minutes);
  IF v_starts <= now() OR p_duration_minutes < 15 OR p_duration_minutes > 300 THEN
    RAISE EXCEPTION 'invalid_time_window';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_b.court_id::TEXT, 0));

  SELECT EXISTS (
    SELECT 1 FROM public.bookings x
    WHERE x.court_id = v_b.court_id AND x.id <> v_b.id
      AND x.status IN ('held','pending_payment','confirmed','checked_in','completed')
      AND x.time_range && tstzrange(v_starts, v_ends, '[)')
    UNION ALL
    SELECT 1 FROM public.booking_holds h
    WHERE h.court_id = v_b.court_id AND h.hold_expires_at > now()
      AND tstzrange(h.starts_at, h.ends_at, '[)') && tstzrange(v_starts, v_ends, '[)')
    UNION ALL
    SELECT 1 FROM public.venue_closures c
    WHERE (c.court_id = v_b.court_id OR c.court_id IS NULL)
      AND tstzrange(c.starts_at, c.ends_at, '[)') && tstzrange(v_starts, v_ends, '[)')
  ) INTO v_conflict;
  IF v_conflict THEN RAISE EXCEPTION 'slot_not_available'; END IF;

  SELECT * INTO v_price FROM public.resolve_booking_price(v_venue.id, v_b.court_id, p_date, p_start_time, p_duration_minutes);

  IF v_b.payment_status = 'paid' AND v_price.amount_paise <> v_b.total_amount_paise THEN
    RAISE EXCEPTION 'paid_reschedule_price_mismatch';
  END IF;

  UPDATE public.bookings
  SET starts_at = v_starts,
      ends_at = v_ends,
      amount_paise = v_price.amount_paise,
      total_amount_paise = v_price.amount_paise,
      discount_paise = 0,
      coupon_id = NULL,
      coupon_code = NULL,
      applied_rule_id = v_price.rule_id,
      applied_rule_name = v_price.rule_name,
      pricing_snapshot = jsonb_build_object('amount_paise', v_price.amount_paise, 'rule_id', v_price.rule_id, 'rule_name', v_price.rule_name, 'priced_at', now(), 'rescheduled', true),
      rescheduled_at = now(),
      reschedule_count = reschedule_count + 1,
      updated_by = v_caller,
      updated_at = now()
  WHERE id = p_booking_id;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_caller, 'reschedule_booking', 'bookings', p_booking_id, v_b.venue_id,
          jsonb_build_object('from', v_b.starts_at, 'to', v_starts, 'amount', v_price.amount_paise));

  RETURN jsonb_build_object(
    'booking_id', p_booking_id,
    'starts_at', v_starts,
    'ends_at', v_ends,
    'amount_paise', v_price.amount_paise
  );
END;
$$;
REVOKE ALL ON FUNCTION public.reschedule_booking(UUID, DATE, TIME, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reschedule_booking(UUID, DATE, TIME, INT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_closure(
  p_venue_id UUID,
  p_court_id UUID,
  p_starts_at TIMESTAMPTZ,
  p_ends_at TIMESTAMPTZ,
  p_reason TEXT DEFAULT 'maintenance'
)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_id UUID;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.has_venue_membership(p_venue_id, v_caller) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF NOT public.has_venue_permission(p_venue_id, 'manage_bookings')
     OR NOT public.has_venue_permission(p_venue_id, 'manage_resources') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;
  INSERT INTO public.venue_closures (venue_id, court_id, starts_at, ends_at, reason, created_by)
  VALUES (p_venue_id, p_court_id, p_starts_at, p_ends_at, p_reason, v_caller)
  RETURNING id INTO v_id;
  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (v_caller, 'create_closure', 'venue_closures', v_id, p_venue_id,
          jsonb_build_object('starts', p_starts_at, 'ends', p_ends_at, 'reason', p_reason));
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_closure(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_closure(UUID, UUID, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) TO authenticated, service_role;

-- Export reads customer PII, so it is a dedicated permission-bearing RPC rather
-- than an implicit side effect of bookings SELECT.
CREATE OR REPLACE FUNCTION public.export_venue_bookings(
  p_venue_id UUID,
  p_from DATE,
  p_to DATE
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_tz TEXT;
  v_day_start TIMESTAMPTZ;
  v_day_end TIMESTAMPTZ;
  v_rows JSONB;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF p_from IS NULL OR p_to IS NULL OR p_to < p_from THEN
    RAISE EXCEPTION 'invalid_date_range';
  END IF;
  IF p_to - p_from > 366 THEN
    RAISE EXCEPTION 'date_range_too_large';
  END IF;
  IF NOT (public.has_venue_permission(p_venue_id, 'export_data') OR public.is_platform_admin()) THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  SELECT COALESCE(timezone, 'Asia/Kolkata') INTO v_tz FROM public.venues WHERE id = p_venue_id;
  IF v_tz IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  v_day_start := p_from::timestamp AT TIME ZONE v_tz;
  v_day_end := (p_to + 1)::timestamp AT TIME ZONE v_tz;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'public_code', b.public_code,
      'customer_name', b.customer_name,
      'customer_phone', b.customer_phone,
      'starts_at', b.starts_at,
      'ends_at', b.ends_at,
      'status', b.status,
      'payment_status', b.payment_status,
      'payment_method', b.payment_method,
      'booking_source', b.booking_source,
      'amount_paise', b.amount_paise,
      'total_amount_paise', b.total_amount_paise
    ) ORDER BY b.starts_at
  ), '[]'::jsonb) INTO v_rows
  FROM public.bookings b
  WHERE b.venue_id = p_venue_id
    AND b.starts_at >= v_day_start
    AND b.starts_at < v_day_end;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller, 'export_venue_bookings', 'bookings', p_venue_id::TEXT, p_venue_id,
    jsonb_build_object('from', p_from, 'to', p_to, 'rows', jsonb_array_length(v_rows))
  );

  RETURN jsonb_build_object(
    'venue_id', p_venue_id,
    'from', p_from,
    'to', p_to,
    'rows', v_rows
  );
END;
$$;
REVOKE ALL ON FUNCTION public.export_venue_bookings(UUID, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.export_venue_bookings(UUID, DATE, DATE) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. Safe indexes for real access paths (no CONCURRENTLY in this transaction)
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_venue_permissions_user_granted
  ON public.venue_permissions(user_id, venue_id, permission)
  WHERE granted;

CREATE INDEX IF NOT EXISTS idx_bookings_venue_status_starts
  ON public.bookings(venue_id, status, starts_at DESC);

CREATE INDEX IF NOT EXISTS idx_booking_holds_venue_expiry
  ON public.booking_holds(venue_id, hold_expires_at);

CREATE INDEX IF NOT EXISTS idx_payments_booking_status
  ON public.payments(booking_id, status);

CREATE INDEX IF NOT EXISTS idx_review_requests_phone_normalized
  ON public.review_requests(venue_id, public.normalize_review_phone(customer_phone), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cash_handovers_venue_approved_decided
  ON public.cash_handovers(venue_id, decided_at)
  WHERE status = 'approved' AND decided_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_staff_invitations_venue_created
  ON public.staff_invitations(venue_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 8. Documentation comments
-- ---------------------------------------------------------------------------
COMMENT ON FUNCTION public.has_booking_permission(UUID, TEXT) IS
  'Effective venue permission for auth.uid() on the venue that owns a booking.';
COMMENT ON FUNCTION public.has_payment_permission(UUID, TEXT) IS
  'Effective venue permission for auth.uid() on the venue that owns a payment.';
COMMENT ON FUNCTION public.has_venue_membership(UUID, UUID) IS
  'Self/platform-admin only membership answer. Suspended owner accounts return false; used by RLS and server RPCs.';
COMMENT ON FUNCTION public.venue_is_public(UUID) IS
  'Approved + entitled + within court/active-venue limits + owner account active. Suspended owners disappear from public reads.';
COMMENT ON FUNCTION public.attach_slug_reservation(TEXT, UUID) IS
  'Attaches an owner-held slug reservation to the matching venue. Direct updates on venue_slug_reservations are revoked.';
COMMENT ON FUNCTION public.export_venue_bookings(UUID, DATE, DATE) IS
  'Permission-bearing CSV/export source requiring export_data (or platform admin). Returns only the requested venue/date range and writes an audit row.';
