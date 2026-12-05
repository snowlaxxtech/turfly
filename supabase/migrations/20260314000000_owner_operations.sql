-- Turfly owner operations (20260314).
-- Forward-only. Adds QR check-in, offline collections, daily closing,
-- cash handovers, provider settlement imports and the staff permission matrix.
-- All client access is RPC-first; raw token/check-in/finance rows are not
-- exposed to anon or authenticated table reads.

-- ---------------------------------------------------------------------------
-- 1. Staff permissions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.venue_permissions (
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  permission TEXT NOT NULL CHECK (permission IN (
    'view_bookings', 'manage_bookings', 'cancel_bookings', 'mark_collected',
    'refund', 'view_finance', 'manage_pricing', 'manage_resources',
    'manage_website', 'manage_staff', 'export_data', 'send_reviews',
    'manage_notifications', 'check_in'
  )),
  granted BOOLEAN NOT NULL DEFAULT true,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (venue_id, user_id, permission)
);
CREATE INDEX IF NOT EXISTS idx_venue_permissions_user
  ON public.venue_permissions(user_id, venue_id);
CREATE INDEX IF NOT EXISTS idx_venue_permissions_venue
  ON public.venue_permissions(venue_id);

ALTER TABLE public.venue_permissions ENABLE ROW LEVEL SECURITY;

-- Direct reads: staff may see only their own grants; owner/manager/admin see
-- all rows for the venue. Writes also go through set_staff_permission(), but
-- the policy and guard trigger below make direct owner/manager writes safe.
DROP POLICY IF EXISTS venue_permissions_select ON public.venue_permissions;
CREATE POLICY venue_permissions_select ON public.venue_permissions FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS venue_permissions_manage ON public.venue_permissions;
CREATE POLICY venue_permissions_manage ON public.venue_permissions FOR ALL
  USING (
    public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  )
  WITH CHECK (
    public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  );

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

  SELECT owner_user_id INTO v_owner FROM public.venues WHERE id = p_venue_id;
  IF v_owner IS NULL THEN RETURN false; END IF;

  -- An owner always has every permission, even without a venue_members row.
  IF v_owner = p_user_id THEN RETURN true; END IF;

  -- Revoked membership means no permissions. has_venue_membership() also
  -- covers legacy owner rows, but the owner branch above already handled that.
  SELECT role::TEXT INTO v_role
  FROM public.venue_members
  WHERE venue_id = p_venue_id AND user_id = p_user_id;
  IF v_role IS NULL THEN RETURN false; END IF;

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
    -- Staff receive everything explicitly; this mirrors the principle that a
    -- staff account is not a manager by accident.
    RETURN false;
  END IF;
  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.has_venue_permission(
  p_venue_id UUID,
  p_permission TEXT
)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public._venue_permission_for(p_venue_id, auth.uid(), p_permission);
$$;

CREATE OR REPLACE FUNCTION public.venue_permissions_guard()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_venue_id UUID := COALESCE(NEW.venue_id, OLD.venue_id);
  v_user_id UUID := COALESCE(NEW.user_id, OLD.user_id);
  v_owner UUID;
  v_target_role TEXT;
  v_is_owner BOOLEAN;
BEGIN
  -- Trusted server roles and direct SQL fixtures (no JWT) are allowed.
  IF auth.role() = 'service_role' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF current_user IN ('postgres', 'supabase_admin') AND auth.uid() IS NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  SELECT owner_user_id INTO v_owner FROM public.venues WHERE id = v_venue_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  v_is_owner := v_owner = auth.uid();

  IF NOT (
    v_is_owner
    OR public.has_venue_role(v_venue_id, ARRAY['owner', 'manager'])
    OR public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF v_user_id = v_owner OR EXISTS (
      SELECT 1 FROM public.venue_members m
      WHERE m.venue_id = v_venue_id AND m.user_id = v_user_id AND m.role = 'owner'
    ) THEN
      RAISE EXCEPTION 'owner_permission_immutable';
    END IF;
    RETURN OLD;
  END IF;

  IF v_user_id = v_owner OR EXISTS (
    SELECT 1 FROM public.venue_members m
    WHERE m.venue_id = v_venue_id AND m.user_id = v_user_id AND m.role = 'owner'
  ) THEN
    RAISE EXCEPTION 'owner_permission_immutable';
  END IF;

  SELECT role::TEXT INTO v_target_role
  FROM public.venue_members
  WHERE venue_id = v_venue_id AND user_id = v_user_id;
  IF v_target_role IS NULL THEN RAISE EXCEPTION 'target_not_member'; END IF;

  -- Only an owner (or platform admin) may grant refund/manage_staff to a
  -- bookings_only account, even if a manager is doing the write.
  IF NEW.granted
     AND v_target_role = 'bookings_only'
     AND NEW.permission IN ('refund', 'manage_staff')
     AND NOT v_is_owner
     AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'owner_required';
  END IF;

  NEW.updated_by := COALESCE(auth.uid(), NEW.updated_by);
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS venue_permissions_guard ON public.venue_permissions;
CREATE TRIGGER venue_permissions_guard
BEFORE INSERT OR UPDATE OR DELETE ON public.venue_permissions
FOR EACH ROW EXECUTE FUNCTION public.venue_permissions_guard();

CREATE OR REPLACE FUNCTION public.set_staff_permission(
  p_venue_id UUID,
  p_user_id UUID,
  p_permission TEXT,
  p_granted BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_owner UUID;
  v_caller_role TEXT;
  v_target_role TEXT;
  v_is_owner BOOLEAN;
  v_caller_is_manager BOOLEAN;
  v_previous BOOLEAN;
  v_row public.venue_permissions%ROWTYPE;
  v_effective BOOLEAN;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF p_permission NOT IN (
    'view_bookings', 'manage_bookings', 'cancel_bookings', 'mark_collected',
    'refund', 'view_finance', 'manage_pricing', 'manage_resources',
    'manage_website', 'manage_staff', 'export_data', 'send_reviews',
    'manage_notifications', 'check_in'
  ) THEN
    RAISE EXCEPTION 'invalid_permission';
  END IF;

  SELECT owner_user_id INTO v_owner FROM public.venues WHERE id = p_venue_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  v_is_owner := v_owner = v_caller;

  SELECT role::TEXT INTO v_caller_role
  FROM public.venue_members
  WHERE venue_id = p_venue_id AND user_id = v_caller;
  v_caller_is_manager := COALESCE(v_caller_role IN ('owner', 'manager'), false);

  IF NOT (
    v_is_owner
    OR v_caller_is_manager
    OR public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  IF p_user_id = v_owner OR EXISTS (
    SELECT 1 FROM public.venue_members m
    WHERE m.venue_id = p_venue_id AND m.user_id = p_user_id AND m.role = 'owner'
  ) THEN
    RAISE EXCEPTION 'owner_permission_immutable';
  END IF;

  SELECT role::TEXT INTO v_target_role
  FROM public.venue_members
  WHERE venue_id = p_venue_id AND user_id = p_user_id;
  IF v_target_role IS NULL THEN RAISE EXCEPTION 'target_not_member'; END IF;

  IF p_granted
     AND v_target_role = 'bookings_only'
     AND p_permission IN ('refund', 'manage_staff')
     AND NOT v_is_owner
     AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'owner_required';
  END IF;

  SELECT granted INTO v_previous
  FROM public.venue_permissions
  WHERE venue_id = p_venue_id AND user_id = p_user_id AND permission = p_permission;

  INSERT INTO public.venue_permissions
    (venue_id, user_id, permission, granted, updated_by, updated_at)
  VALUES
    (p_venue_id, p_user_id, p_permission, p_granted, v_caller, now())
  ON CONFLICT (venue_id, user_id, permission) DO UPDATE
    SET granted = EXCLUDED.granted,
        updated_by = EXCLUDED.updated_by,
        updated_at = now()
  RETURNING * INTO v_row;

  v_effective := public._venue_permission_for(p_venue_id, p_user_id, p_permission);

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'staff_permission.set',
    'venue_permissions',
    p_user_id::TEXT,
    p_venue_id,
    jsonb_build_object(
      'permission', p_permission,
      'granted', p_granted,
      'previous', v_previous,
      'effective', v_effective,
      'target_role', v_target_role
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'venue_id', p_venue_id,
    'user_id', p_user_id,
    'permission', p_permission,
    'granted', v_row.granted,
    'effective', v_effective
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.list_staff_permissions(p_venue_id UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_full BOOLEAN;
  v_members JSONB;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT (
    public.has_venue_membership(p_venue_id, v_caller)
    OR public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  v_full := public.has_venue_role(p_venue_id, ARRAY['owner', 'manager'])
            OR public.is_platform_admin();

  WITH permissions AS (
    SELECT unnest(ARRAY[
      'view_bookings', 'manage_bookings', 'cancel_bookings', 'mark_collected',
      'refund', 'view_finance', 'manage_pricing', 'manage_resources',
      'manage_website', 'manage_staff', 'export_data', 'send_reviews',
      'manage_notifications', 'check_in'
    ]) AS permission
  ),
  members AS (
    SELECT m.user_id, m.role::TEXT AS role
    FROM public.venue_members m
    WHERE m.venue_id = p_venue_id
    UNION ALL
    SELECT v.owner_user_id, 'owner'
    FROM public.venues v
    WHERE v.id = p_venue_id
      AND v.owner_user_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.venue_members m2
        WHERE m2.venue_id = v.id AND m2.user_id = v.owner_user_id
      )
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'user_id', m.user_id,
      'role', m.role,
      'full_name', p.full_name,
      'permissions', (
        SELECT jsonb_object_agg(
          perms.permission,
          public._venue_permission_for(p_venue_id, m.user_id, perms.permission)
        )
        FROM permissions perms
      )
    )
    ORDER BY m.role, m.user_id
  ), '[]'::jsonb)
  INTO v_members
  FROM members m
  LEFT JOIN public.profiles p ON p.id = m.user_id
  WHERE v_full OR m.user_id = v_caller;

  RETURN jsonb_build_object(
    'venue_id', p_venue_id,
    'full', v_full,
    'members', v_members
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. QR check-in
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.booking_qr_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at TIMESTAMPTZ NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (booking_id)
);
CREATE INDEX IF NOT EXISTS idx_booking_qr_tokens_venue_expiry
  ON public.booking_qr_tokens(venue_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_booking_qr_tokens_expiry
  ON public.booking_qr_tokens(expires_at);

ALTER TABLE public.booking_qr_tokens ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.check_ins (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  checked_in_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (booking_id)
);
CREATE INDEX IF NOT EXISTS idx_check_ins_venue_time
  ON public.check_ins(venue_id, checked_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_check_ins_user
  ON public.check_ins(checked_in_by, checked_in_at DESC);

ALTER TABLE public.check_ins ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.mask_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN p_phone IS NULL THEN NULL
    WHEN length(regexp_replace(p_phone, '\D', '', 'g')) = 0 THEN NULL
    ELSE '******' || right(regexp_replace(p_phone, '\D', '', 'g'), 4)
  END;
$$;

CREATE OR REPLACE FUNCTION public.issue_booking_qr(p_booking_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_b RECORD;
  v_authorized BOOLEAN;
  v_token TEXT;
  v_hash TEXT;
  v_expires TIMESTAMPTZ;
  v_reissued BOOLEAN;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF p_booking_id IS NULL THEN RAISE EXCEPTION 'booking_not_found'; END IF;

  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;

  -- Booking owner OR any venue member may issue a pass. The token itself is
  -- still bound to the venue and to a single booking.
  v_authorized := (v_b.user_id = v_caller)
                  OR public.has_venue_membership(v_b.venue_id, v_caller);
  IF NOT v_authorized THEN RAISE EXCEPTION 'not_authorized'; END IF;

  IF v_b.status NOT IN ('confirmed', 'checked_in') THEN
    RAISE EXCEPTION 'invalid_booking_state';
  END IF;

  -- The credential lives until 24 hours after the slot ends. Check-in itself
  -- is separately windowed inside check_in_booking().
  v_expires := v_b.ends_at + INTERVAL '24 hours';
  IF v_expires <= now() THEN RAISE EXCEPTION 'check_in_window_closed'; END IF;

  v_token := encode(gen_random_bytes(32), 'hex');
  v_hash := encode(digest(v_token, 'sha256'), 'hex');
  SELECT EXISTS (
    SELECT 1 FROM public.booking_qr_tokens WHERE booking_id = p_booking_id
  ) INTO v_reissued;

  INSERT INTO public.booking_qr_tokens
    (venue_id, booking_id, token_hash, expires_at, created_by, revoked_at)
  VALUES
    (v_b.venue_id, p_booking_id, v_hash, v_expires, v_caller, NULL)
  ON CONFLICT (booking_id) DO UPDATE
    SET token_hash = EXCLUDED.token_hash,
        expires_at = EXCLUDED.expires_at,
        created_by = EXCLUDED.created_by,
        created_at = now(),
        revoked_at = NULL;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'booking_qr.issued',
    'booking_qr_tokens',
    p_booking_id::TEXT,
    v_b.venue_id,
    jsonb_build_object('booking_id', p_booking_id, 'expires_at', v_expires)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'booking_id', p_booking_id,
    'venue_id', v_b.venue_id,
    'public_code', v_b.public_code,
    'token', v_token,
    'expires_at', v_expires,
    'reissued', v_reissued
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.check_in_booking(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_hash TEXT;
  v_t RECORD;
  v_b RECORD;
  v_ci RECORD;
  v_collected BIGINT;
  v_outstanding BIGINT;
  v_window_end TIMESTAMPTZ;
  v_court_name TEXT;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF p_token IS NULL OR length(trim(p_token)) < 16 OR length(trim(p_token)) > 256 THEN
    RAISE EXCEPTION 'invalid_token';
  END IF;

  v_hash := encode(digest(trim(p_token), 'sha256'), 'hex');

  SELECT * INTO v_t FROM public.booking_qr_tokens WHERE token_hash = v_hash;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_token'; END IF;

  SELECT * INTO v_b FROM public.bookings WHERE id = v_t.booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_token'; END IF;

  -- Tenant scope: the token's venue must be the booking's venue, and the
  -- caller must be an active member of that venue with check_in permission.
  IF v_t.venue_id <> v_b.venue_id THEN RAISE EXCEPTION 'invalid_token'; END IF;
  IF NOT public.has_venue_membership(v_b.venue_id, v_caller) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF NOT public.has_venue_permission(v_b.venue_id, 'check_in') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  IF v_t.revoked_at IS NOT NULL THEN RAISE EXCEPTION 'invalid_token'; END IF;
  IF v_t.expires_at <= now() THEN RAISE EXCEPTION 'token_expired'; END IF;

  SELECT court_name INTO v_court_name FROM (
    SELECT c.name AS court_name FROM public.courts c WHERE c.id = v_b.court_id
  ) s;

  -- Duplicate scans are safe and idempotent: return the existing check-in
  -- record plus a duplicate flag instead of creating a second row.
  IF v_b.status = 'checked_in' THEN
    SELECT * INTO v_ci FROM public.check_ins WHERE booking_id = v_b.id;
    IF FOUND THEN
      v_collected := public._booking_collected_paise(v_b.id);
      v_outstanding := GREATEST(v_b.total_amount_paise - v_collected, 0);
      INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
      VALUES (
        v_caller, 'check_in_duplicate', 'check_ins', v_ci.id::TEXT, v_b.venue_id,
        jsonb_build_object('booking_id', v_b.id)
      );
      RETURN jsonb_build_object(
        'ok', true,
        'duplicate', true,
        'check_in_id', v_ci.id,
        'booking_id', v_b.id,
        'venue_id', v_b.venue_id,
        'public_code', v_b.public_code,
        'customer_name', v_b.customer_name,
        'customer_phone_masked', public.mask_phone(v_b.customer_phone),
        'sport_slug', v_b.sport_slug,
        'court_name', v_court_name,
        'starts_at', v_b.starts_at,
        'ends_at', v_b.ends_at,
        'booking_status', v_b.status,
        'checked_in_at', v_ci.checked_in_at,
        'total_amount_paise', v_b.total_amount_paise,
        'collected_paise', v_collected,
        'outstanding_paise', v_outstanding,
        'paid', v_outstanding <= 0
      );
    END IF;
  END IF;

  IF v_b.status <> 'confirmed' THEN RAISE EXCEPTION 'booking_not_confirmed'; END IF;

  -- Opens 60 minutes before the start. Closes 60 minutes after the start, or
  -- at the slot end for sessions longer than 60 minutes (whichever is later).
  IF now() < v_b.starts_at - INTERVAL '60 minutes' THEN
    RAISE EXCEPTION 'check_in_not_open';
  END IF;
  v_window_end := GREATEST(v_b.starts_at + INTERVAL '60 minutes', v_b.ends_at);
  IF now() > v_window_end THEN
    RAISE EXCEPTION 'check_in_window_closed';
  END IF;

  INSERT INTO public.check_ins (venue_id, booking_id, checked_in_by, metadata)
  VALUES (v_b.venue_id, v_b.id, v_caller, jsonb_build_object('source', 'qr'))
  ON CONFLICT (booking_id) DO NOTHING
  RETURNING * INTO v_ci;

  IF v_ci.id IS NULL THEN
    -- Lost a race with another scanner; return the winning row safely.
    SELECT * INTO v_ci FROM public.check_ins WHERE booking_id = v_b.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'check_in_failed'; END IF;
    v_collected := public._booking_collected_paise(v_b.id);
    v_outstanding := GREATEST(v_b.total_amount_paise - v_collected, 0);
    RETURN jsonb_build_object(
      'ok', true,
      'duplicate', true,
      'check_in_id', v_ci.id,
      'booking_id', v_b.id,
      'venue_id', v_b.venue_id,
      'public_code', v_b.public_code,
      'customer_name', v_b.customer_name,
      'customer_phone_masked', public.mask_phone(v_b.customer_phone),
      'sport_slug', v_b.sport_slug,
      'court_name', v_court_name,
      'starts_at', v_b.starts_at,
      'ends_at', v_b.ends_at,
      'booking_status', 'checked_in',
      'checked_in_at', v_ci.checked_in_at,
      'total_amount_paise', v_b.total_amount_paise,
      'collected_paise', v_collected,
      'outstanding_paise', v_outstanding,
      'paid', v_outstanding <= 0
    );
  END IF;

  UPDATE public.bookings
  SET status = 'checked_in',
      checked_in_at = COALESCE(checked_in_at, now()),
      updated_by = v_caller,
      updated_at = now()
  WHERE id = v_b.id AND status = 'confirmed';
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_transition'; END IF;

  v_collected := public._booking_collected_paise(v_b.id);
  v_outstanding := GREATEST(v_b.total_amount_paise - v_collected, 0);

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'check_in_booking',
    'check_ins',
    v_ci.id::TEXT,
    v_b.venue_id,
    jsonb_build_object('booking_id', v_b.id, 'public_code', v_b.public_code)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'check_in_id', v_ci.id,
    'booking_id', v_b.id,
    'venue_id', v_b.venue_id,
    'public_code', v_b.public_code,
    'customer_name', v_b.customer_name,
    'customer_phone_masked', public.mask_phone(v_b.customer_phone),
    'sport_slug', v_b.sport_slug,
    'court_name', v_court_name,
    'starts_at', v_b.starts_at,
    'ends_at', v_b.ends_at,
    'booking_status', 'checked_in',
    'checked_in_at', v_ci.checked_in_at,
    'total_amount_paise', v_b.total_amount_paise,
    'collected_paise', v_collected,
    'outstanding_paise', v_outstanding,
    'paid', v_outstanding <= 0
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Offline collections
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.offline_collections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  method TEXT NOT NULL CHECK (method IN ('cash', 'upi', 'card', 'other')),
  note TEXT,
  collected_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  collected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  idempotency_key TEXT CHECK (
    idempotency_key IS NULL OR (length(idempotency_key) BETWEEN 1 AND 128)
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_offline_collections_idempotency
  ON public.offline_collections(venue_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_offline_collections_venue_time
  ON public.offline_collections(venue_id, collected_at DESC);
CREATE INDEX IF NOT EXISTS idx_offline_collections_booking
  ON public.offline_collections(booking_id, collected_at DESC);

ALTER TABLE public.offline_collections ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public._booking_collected_paise(p_booking_id UUID)
RETURNS BIGINT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT GREATEST(
    COALESCE((
      SELECT sum(p.amount_paise) FROM public.payments p
      WHERE p.booking_id = p_booking_id AND p.status = 'captured'
    ), 0)
    - COALESCE((
      SELECT sum(r.amount_paise)
      FROM public.refunds r
      JOIN public.payments p ON p.id = r.payment_id
      WHERE p.booking_id = p_booking_id
        AND r.status IN ('initiated', 'completed')
    ), 0)
    + COALESCE((
      SELECT sum(c.amount_paise) FROM public.offline_collections c
      WHERE c.booking_id = p_booking_id
    ), 0),
    0
  );
$$;

CREATE OR REPLACE FUNCTION public.booking_payment_summary(p_booking_id UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_b RECORD;
  v_online BIGINT;
  v_refunds BIGINT;
  v_offline BIGINT;
  v_collected BIGINT;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF NOT (
    v_b.user_id = v_caller
    OR public.has_venue_permission(v_b.venue_id, 'view_bookings')
    OR public.has_venue_permission(v_b.venue_id, 'view_finance')
    OR public.is_platform_admin()
  ) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  SELECT COALESCE(sum(amount_paise), 0) INTO v_online
  FROM public.payments
  WHERE booking_id = p_booking_id AND status = 'captured';
  SELECT COALESCE(sum(r.amount_paise), 0) INTO v_refunds
  FROM public.refunds r
  JOIN public.payments p ON p.id = r.payment_id
  WHERE p.booking_id = p_booking_id AND r.status IN ('initiated', 'completed');
  SELECT COALESCE(sum(amount_paise), 0) INTO v_offline
  FROM public.offline_collections WHERE booking_id = p_booking_id;

  v_collected := GREATEST(v_online - v_refunds + v_offline, 0);

  RETURN jsonb_build_object(
    'booking_id', v_b.id,
    'venue_id', v_b.venue_id,
    'public_code', v_b.public_code,
    'booking_status', v_b.status,
    'payment_status', v_b.payment_status,
    'total_amount_paise', v_b.total_amount_paise,
    'online_collected_paise', v_online,
    'refunds_paise', v_refunds,
    'offline_collected_paise', v_offline,
    'collected_paise', v_collected,
    'outstanding_paise', GREATEST(v_b.total_amount_paise - v_collected, 0)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_offline_collection(
  p_booking_id UUID,
  p_amount_paise BIGINT,
  p_method TEXT,
  p_note TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_b RECORD;
  v_existing RECORD;
  v_key TEXT := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
  v_collected_before BIGINT;
  v_outstanding_before BIGINT;
  v_collected_after BIGINT;
  v_outstanding_after BIGINT;
  v_row public.offline_collections%ROWTYPE;
  v_new_payment_status public.payment_status;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF p_booking_id IS NULL THEN RAISE EXCEPTION 'booking_not_found'; END IF;
  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  IF p_method NOT IN ('cash', 'upi', 'card', 'other') THEN RAISE EXCEPTION 'invalid_method'; END IF;
  IF v_key IS NOT NULL AND length(v_key) > 128 THEN RAISE EXCEPTION 'invalid_idempotency_key'; END IF;

  SELECT * INTO v_b FROM public.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'booking_not_found'; END IF;

  IF NOT (
    public.has_venue_permission(v_b.venue_id, 'mark_collected')
    OR public.has_venue_permission(v_b.venue_id, 'manage_bookings')
  ) THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  -- Idempotent replay is checked before the outstanding balance so a retry of
  -- an already-applied collection does not fail after the balance reaches zero.
  IF v_key IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.offline_collections
    WHERE venue_id = v_b.venue_id AND idempotency_key = v_key;
    IF FOUND THEN
      IF v_existing.booking_id IS DISTINCT FROM p_booking_id
         OR v_existing.amount_paise <> p_amount_paise
         OR v_existing.method <> p_method THEN
        RAISE EXCEPTION 'idempotency_conflict';
      END IF;
      v_collected_after := public._booking_collected_paise(p_booking_id);
      v_outstanding_after := GREATEST(v_b.total_amount_paise - v_collected_after, 0);
      RETURN jsonb_build_object(
        'ok', true,
        'duplicate', true,
        'collection_id', v_existing.id,
        'booking_id', p_booking_id,
        'venue_id', v_b.venue_id,
        'amount_paise', v_existing.amount_paise,
        'method', v_existing.method,
        'collected_paise', v_collected_after,
        'outstanding_paise', v_outstanding_after,
        'payment_status', v_b.payment_status
      );
    END IF;
  END IF;

  IF v_b.status NOT IN ('confirmed', 'checked_in', 'completed') THEN
    RAISE EXCEPTION 'invalid_booking_state';
  END IF;

  v_collected_before := public._booking_collected_paise(p_booking_id);
  v_outstanding_before := GREATEST(v_b.total_amount_paise - v_collected_before, 0);
  IF v_outstanding_before <= 0 THEN RAISE EXCEPTION 'booking_already_paid'; END IF;
  IF p_amount_paise > v_outstanding_before THEN
    RAISE EXCEPTION 'amount_exceeds_outstanding';
  END IF;

  INSERT INTO public.offline_collections
    (venue_id, booking_id, amount_paise, method, note, collected_by, collected_at, idempotency_key)
  VALUES
    (v_b.venue_id, p_booking_id, p_amount_paise, p_method, p_note, v_caller, now(), v_key)
  RETURNING * INTO v_row;

  v_collected_after := public._booking_collected_paise(p_booking_id);
  v_outstanding_after := GREATEST(v_b.total_amount_paise - v_collected_after, 0);
  v_new_payment_status := CASE
    WHEN v_outstanding_after <= 0 THEN 'paid'::public.payment_status
    ELSE 'pay_at_venue'::public.payment_status
  END;

  -- total_amount_paise remains the immutable price snapshot. Only the payment
  -- status is changed; partial collections are visible through the balance RPC.
  UPDATE public.bookings
  SET payment_status = v_new_payment_status,
      updated_by = v_caller,
      updated_at = now()
  WHERE id = p_booking_id;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'offline_collection.recorded',
    'offline_collections',
    v_row.id::TEXT,
    v_b.venue_id,
    jsonb_build_object(
      'booking_id', p_booking_id,
      'amount_paise', p_amount_paise,
      'method', p_method,
      'outstanding_paise', v_outstanding_after,
      'payment_status', v_new_payment_status
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'collection_id', v_row.id,
    'booking_id', p_booking_id,
    'venue_id', v_b.venue_id,
    'amount_paise', v_row.amount_paise,
    'method', v_row.method,
    'collected_paise', v_collected_after,
    'outstanding_paise', v_outstanding_after,
    'payment_status', v_new_payment_status
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 4. Daily closing and cash handovers
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_closings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  business_date DATE NOT NULL,
  expected_cash_paise BIGINT NOT NULL DEFAULT 0,
  actual_cash_paise BIGINT NOT NULL DEFAULT 0 CHECK (actual_cash_paise >= 0),
  totals JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved')),
  note TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (venue_id, business_date)
);
CREATE INDEX IF NOT EXISTS idx_daily_closings_venue_date
  ON public.daily_closings(venue_id, business_date DESC);

ALTER TABLE public.daily_closings ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.cash_handovers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  from_user UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  to_user UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected')),
  note TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at TIMESTAMPTZ,
  decided_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  CHECK (from_user <> to_user)
);
CREATE INDEX IF NOT EXISTS idx_cash_handovers_venue_status
  ON public.cash_handovers(venue_id, status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_cash_handovers_from_user
  ON public.cash_handovers(from_user, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_cash_handovers_to_user
  ON public.cash_handovers(to_user, requested_at DESC);

ALTER TABLE public.cash_handovers ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public._daily_totals(
  p_venue_id UUID,
  p_date DATE
)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_tz TEXT;
  v_cash BIGINT;
  v_upi BIGINT;
  v_card BIGINT;
  v_other BIGINT;
  v_online BIGINT;
  v_refunds BIGINT;
  v_expenses BIGINT;
  v_cash_expenses BIGINT;
  v_handovers BIGINT;
  v_bookings_count INT;
  v_bookings_total BIGINT;
  v_outstanding BIGINT;
BEGIN
  SELECT COALESCE(timezone, 'Asia/Kolkata') INTO v_tz
  FROM public.venues WHERE id = p_venue_id;
  IF v_tz IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;

  SELECT
    COALESCE(sum(amount_paise) FILTER (WHERE method = 'cash'), 0),
    COALESCE(sum(amount_paise) FILTER (WHERE method = 'upi'), 0),
    COALESCE(sum(amount_paise) FILTER (WHERE method = 'card'), 0),
    COALESCE(sum(amount_paise) FILTER (WHERE method = 'other'), 0)
  INTO v_cash, v_upi, v_card, v_other
  FROM public.offline_collections
  WHERE venue_id = p_venue_id
    AND (collected_at AT TIME ZONE v_tz)::date = p_date;

  SELECT COALESCE(sum(p.amount_paise), 0) INTO v_online
  FROM public.payments p
  JOIN public.bookings b ON b.id = p.booking_id
  WHERE b.venue_id = p_venue_id
    AND p.status = 'captured'
    AND (p.created_at AT TIME ZONE v_tz)::date = p_date;

  SELECT COALESCE(sum(r.amount_paise), 0) INTO v_refunds
  FROM public.refunds r
  JOIN public.payments p ON p.id = r.payment_id
  JOIN public.bookings b ON b.id = p.booking_id
  WHERE b.venue_id = p_venue_id
    AND r.status IN ('initiated', 'completed')
    AND (r.created_at AT TIME ZONE v_tz)::date = p_date;

  SELECT
    COALESCE(sum(amount_paise), 0),
    COALESCE(sum(amount_paise) FILTER (
      WHERE paid_via IS NOT NULL AND lower(paid_via) LIKE '%cash%'
    ), 0)
  INTO v_expenses, v_cash_expenses
  FROM public.expenses
  WHERE venue_id = p_venue_id AND spent_on = p_date;

  SELECT COALESCE(sum(amount_paise), 0) INTO v_handovers
  FROM public.cash_handovers
  WHERE venue_id = p_venue_id
    AND status = 'approved'
    AND decided_at IS NOT NULL
    AND (decided_at AT TIME ZONE v_tz)::date = p_date;

  SELECT
    count(*)::INT,
    COALESCE(sum(b.total_amount_paise), 0),
    COALESCE(sum(GREATEST(b.total_amount_paise - public._booking_collected_paise(b.id), 0)), 0)
  INTO v_bookings_count, v_bookings_total, v_outstanding
  FROM public.bookings b
  WHERE b.venue_id = p_venue_id
    AND (b.starts_at AT TIME ZONE v_tz)::date = p_date;

  RETURN jsonb_build_object(
    'business_date', p_date,
    'timezone', v_tz,
    'cash_collections_paise', v_cash,
    'upi_collections_paise', v_upi,
    'card_collections_paise', v_card,
    'other_collections_paise', v_other,
    'offline_collections_paise', v_cash + v_upi + v_card + v_other,
    'online_captured_paise', v_online,
    'refunds_paise', v_refunds,
    'expenses_paise', v_expenses,
    'cash_expenses_paise', v_cash_expenses,
    'expected_cash_paise', v_cash - v_cash_expenses,
    'bookings_count', v_bookings_count,
    'bookings_total_paise', v_bookings_total,
    'bookings_outstanding_paise', v_outstanding,
    'cash_handovers_approved_paise', v_handovers,
    'provider_settlements_included', false
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.close_day(
  p_venue_id UUID,
  p_date DATE,
  p_actual_cash_paise BIGINT,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_venue RECORD;
  v_totals JSONB;
  v_expected BIGINT;
  v_row public.daily_closings%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO v_venue FROM public.venues WHERE id = p_venue_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'venue_not_found'; END IF;

  IF NOT public.has_venue_permission(p_venue_id, 'view_finance') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;
  IF p_date IS NULL THEN RAISE EXCEPTION 'invalid_date'; END IF;
  IF p_date > (now() AT TIME ZONE COALESCE(v_venue.timezone, 'Asia/Kolkata'))::date THEN
    RAISE EXCEPTION 'future_date';
  END IF;
  IF p_actual_cash_paise IS NULL OR p_actual_cash_paise < 0 THEN
    RAISE EXCEPTION 'invalid_amount';
  END IF;

  v_totals := public._daily_totals(p_venue_id, p_date);
  v_expected := (v_totals->>'expected_cash_paise')::BIGINT;

  SELECT * INTO v_row
  FROM public.daily_closings
  WHERE venue_id = p_venue_id AND business_date = p_date
  FOR UPDATE;

  IF FOUND THEN
    IF v_row.status = 'approved' THEN RAISE EXCEPTION 'closing_already_approved'; END IF;
    UPDATE public.daily_closings
    SET expected_cash_paise = v_expected,
        actual_cash_paise = p_actual_cash_paise,
        totals = v_totals,
        status = 'submitted',
        note = COALESCE(p_note, note),
        submitted_at = now(),
        approved_by = NULL,
        approved_at = NULL,
        updated_at = now()
    WHERE id = v_row.id
    RETURNING * INTO v_row;
  ELSE
    INSERT INTO public.daily_closings
      (venue_id, business_date, expected_cash_paise, actual_cash_paise, totals,
       status, note, created_by, submitted_at, updated_at)
    VALUES
      (p_venue_id, p_date, v_expected, p_actual_cash_paise, v_totals,
       'submitted', p_note, v_caller, now(), now())
    RETURNING * INTO v_row;
  END IF;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'daily_closing.submitted',
    'daily_closings',
    v_row.id::TEXT,
    p_venue_id,
    jsonb_build_object(
      'business_date', p_date,
      'expected_cash_paise', v_expected,
      'actual_cash_paise', p_actual_cash_paise,
      'variance_paise', p_actual_cash_paise - v_expected
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'closing_id', v_row.id,
    'venue_id', p_venue_id,
    'business_date', p_date,
    'status', v_row.status,
    'expected_cash_paise', v_expected,
    'actual_cash_paise', p_actual_cash_paise,
    'variance_paise', p_actual_cash_paise - v_expected,
    'totals', v_totals
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_daily_closing(p_closing_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_row public.daily_closings%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT * INTO v_row FROM public.daily_closings WHERE id = p_closing_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'closing_not_found'; END IF;
  IF NOT public.has_venue_role(v_row.venue_id, ARRAY['owner', 'manager'])
     AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF NOT public.has_venue_permission(v_row.venue_id, 'view_finance') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;
  IF v_row.status = 'approved' THEN RAISE EXCEPTION 'closing_already_approved'; END IF;
  IF v_row.status <> 'submitted' THEN RAISE EXCEPTION 'closing_not_submitted'; END IF;

  UPDATE public.daily_closings
  SET status = 'approved',
      approved_by = v_caller,
      approved_at = now(),
      updated_at = now()
  WHERE id = p_closing_id
  RETURNING * INTO v_row;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'daily_closing.approved',
    'daily_closings',
    p_closing_id::TEXT,
    v_row.venue_id,
    jsonb_build_object('business_date', v_row.business_date)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'closing_id', v_row.id,
    'venue_id', v_row.venue_id,
    'business_date', v_row.business_date,
    'status', v_row.status,
    'approved_at', v_row.approved_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.request_cash_handover(
  p_venue_id UUID,
  p_amount_paise BIGINT,
  p_to_user UUID,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_venue RECORD;
  v_target_role TEXT;
  v_target_is_approver BOOLEAN;
  v_row public.cash_handovers%ROWTYPE;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  IF p_to_user IS NULL OR p_to_user = v_caller THEN RAISE EXCEPTION 'invalid_target'; END IF;

  SELECT * INTO v_venue FROM public.venues WHERE id = p_venue_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'venue_not_found'; END IF;

  IF NOT public.has_venue_membership(p_venue_id, v_caller) THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF NOT (
    public.has_venue_permission(p_venue_id, 'mark_collected')
    OR public.has_venue_permission(p_venue_id, 'view_finance')
  ) THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  SELECT role::TEXT INTO v_target_role
  FROM public.venue_members
  WHERE venue_id = p_venue_id AND user_id = p_to_user;

  v_target_is_approver := (v_venue.owner_user_id = p_to_user)
    OR COALESCE(v_target_role IN ('owner', 'manager'), false);
  IF NOT v_target_is_approver THEN RAISE EXCEPTION 'invalid_target'; END IF;

  INSERT INTO public.cash_handovers
    (venue_id, amount_paise, from_user, to_user, status, note, requested_at)
  VALUES
    (p_venue_id, p_amount_paise, v_caller, p_to_user, 'requested', p_note, now())
  RETURNING * INTO v_row;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'cash_handover.requested',
    'cash_handovers',
    v_row.id::TEXT,
    p_venue_id,
    jsonb_build_object('amount_paise', p_amount_paise, 'to_user', p_to_user)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'handover_id', v_row.id,
    'venue_id', p_venue_id,
    'amount_paise', v_row.amount_paise,
    'to_user', v_row.to_user,
    'status', v_row.status,
    'requested_at', v_row.requested_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.decide_cash_handover(
  p_handover_id UUID,
  p_approve BOOLEAN,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_row public.cash_handovers%ROWTYPE;
  v_new_status TEXT;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF p_approve IS NULL THEN RAISE EXCEPTION 'invalid_decision'; END IF;

  SELECT * INTO v_row FROM public.cash_handovers WHERE id = p_handover_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'handover_not_found'; END IF;

  IF NOT public.has_venue_role(v_row.venue_id, ARRAY['owner', 'manager'])
     AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;
  IF v_row.from_user = v_caller THEN
    RAISE EXCEPTION 'cannot_decide_own_handover';
  END IF;
  IF v_row.status <> 'requested' THEN
    RAISE EXCEPTION 'handover_already_decided';
  END IF;

  v_new_status := CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END;
  UPDATE public.cash_handovers
  SET status = v_new_status,
      decided_at = now(),
      decided_by = v_caller,
      note = COALESCE(p_note, note)
  WHERE id = p_handover_id
  RETURNING * INTO v_row;

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_caller,
    'cash_handover.decided',
    'cash_handovers',
    p_handover_id::TEXT,
    v_row.venue_id,
    jsonb_build_object(
      'status', v_new_status,
      'from_user', v_row.from_user,
      'to_user', v_row.to_user,
      'amount_paise', v_row.amount_paise
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'handover_id', v_row.id,
    'venue_id', v_row.venue_id,
    'status', v_row.status,
    'decided_at', v_row.decided_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.venue_operations_summary(
  p_venue_id UUID,
  p_date DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller UUID := auth.uid();
  v_tz TEXT;
  v_date DATE;
  v_totals JSONB;
  v_closing public.daily_closings%ROWTYPE;
  v_pending_count INT;
  v_pending_amount BIGINT;
BEGIN
  IF v_caller IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT COALESCE(timezone, 'Asia/Kolkata') INTO v_tz FROM public.venues WHERE id = p_venue_id;
  IF v_tz IS NULL THEN RAISE EXCEPTION 'venue_not_found'; END IF;
  IF NOT public.has_venue_permission(p_venue_id, 'view_finance') THEN
    RAISE EXCEPTION 'permission_denied';
  END IF;

  v_date := COALESCE(p_date, (now() AT TIME ZONE v_tz)::date);
  v_totals := public._daily_totals(p_venue_id, v_date);

  SELECT * INTO v_closing
  FROM public.daily_closings
  WHERE venue_id = p_venue_id AND business_date = v_date;

  SELECT count(*)::INT, COALESCE(sum(amount_paise), 0)
  INTO v_pending_count, v_pending_amount
  FROM public.cash_handovers
  WHERE venue_id = p_venue_id AND status = 'requested';

  RETURN jsonb_build_object(
    'venue_id', p_venue_id,
    'business_date', v_date,
    'totals', v_totals,
    'closing', CASE WHEN v_closing.id IS NULL THEN NULL ELSE jsonb_build_object(
      'id', v_closing.id,
      'status', v_closing.status,
      'expected_cash_paise', v_closing.expected_cash_paise,
      'actual_cash_paise', v_closing.actual_cash_paise,
      'variance_paise', v_closing.actual_cash_paise - v_closing.expected_cash_paise,
      'submitted_at', v_closing.submitted_at,
      'approved_at', v_closing.approved_at
    ) END,
    'pending_handovers_count', v_pending_count,
    'pending_handovers_amount_paise', v_pending_amount
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. Provider settlements (import-only; no client writes and no invented data)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.settlements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_settlement_id TEXT NOT NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'imported' CHECK (status IN ('imported', 'reconciled', 'failed')),
  settled_at TIMESTAMPTZ,
  raw JSONB NOT NULL DEFAULT '{}'::jsonb,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_settlement_id)
);
CREATE INDEX IF NOT EXISTS idx_settlements_venue_time
  ON public.settlements(venue_id, settled_at DESC);

ALTER TABLE public.settlements ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 6. Harden existing booking status transitions with the permission matrix
-- ---------------------------------------------------------------------------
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

  -- Database-definable permissions. UI/server actions still re-check these,
  -- but direct RPC calls cannot bypass the matrix.
  IF p_status = 'checked_in' THEN
    IF NOT public.has_venue_permission(v_b.venue_id, 'check_in') THEN
      RAISE EXCEPTION 'permission_denied';
    END IF;
  ELSIF p_status = 'completed' THEN
    IF NOT public.has_venue_permission(v_b.venue_id, 'manage_bookings') THEN
      RAISE EXCEPTION 'permission_denied';
    END IF;
  ELSIF p_status IN ('cancelled_by_venue', 'no_show') THEN
    IF NOT public.has_venue_permission(v_b.venue_id, 'cancel_bookings') THEN
      RAISE EXCEPTION 'permission_denied';
    END IF;
    IF p_status = 'cancelled_by_venue'
       AND v_b.payment_status = 'paid'
       AND NOT public.has_venue_permission(v_b.venue_id, 'refund') THEN
      RAISE EXCEPTION 'permission_denied';
    END IF;
  ELSIF p_status IN ('confirmed', 'expired') THEN
    IF NOT public.has_venue_permission(v_b.venue_id, 'manage_bookings') THEN
      RAISE EXCEPTION 'permission_denied';
    END IF;
  END IF;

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
-- 7. Grants: token/check-in/finance rows are RPC-only for clients
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE public.booking_qr_tokens FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.check_ins FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.offline_collections FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.daily_closings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.cash_handovers FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.settlements FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.venue_permissions FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.booking_qr_tokens TO service_role;
GRANT ALL ON TABLE public.check_ins TO service_role;
GRANT ALL ON TABLE public.offline_collections TO service_role;
GRANT ALL ON TABLE public.daily_closings TO service_role;
GRANT ALL ON TABLE public.cash_handovers TO service_role;
GRANT ALL ON TABLE public.settlements TO service_role;
GRANT ALL ON TABLE public.venue_permissions TO service_role;

-- Staff may read their own grants; owner/manager writes are covered by RLS
-- and the guard trigger. set_staff_permission() is the canonical write path.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.venue_permissions TO authenticated;

REVOKE ALL ON FUNCTION public._venue_permission_for(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_venue_permission(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_venue_permission(UUID, TEXT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.venue_permissions_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_staff_permission(UUID, UUID, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_staff_permission(UUID, UUID, TEXT, BOOLEAN) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.list_staff_permissions(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_staff_permissions(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.mask_phone(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.issue_booking_qr(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_booking_qr(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.check_in_booking(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_in_booking(TEXT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public._booking_collected_paise(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.booking_payment_summary(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.booking_payment_summary(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.record_offline_collection(UUID, BIGINT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_offline_collection(UUID, BIGINT, TEXT, TEXT, TEXT) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public._daily_totals(UUID, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.close_day(UUID, DATE, BIGINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_day(UUID, DATE, BIGINT, TEXT) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.approve_daily_closing(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_daily_closing(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.request_cash_handover(UUID, BIGINT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_cash_handover(UUID, BIGINT, UUID, TEXT) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.decide_cash_handover(UUID, BOOLEAN, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decide_cash_handover(UUID, BOOLEAN, TEXT) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.venue_operations_summary(UUID, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.venue_operations_summary(UUID, DATE) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 8. Documentation
-- ---------------------------------------------------------------------------
COMMENT ON TABLE public.venue_permissions IS
  'Per-user, per-venue permission overrides. Owner always has all permissions; manager defaults to all; staff are explicit-only; bookings_only has a limited operational default.';
COMMENT ON FUNCTION public.has_venue_permission(UUID, TEXT) IS
  'Effective permission for auth.uid() on a venue. SECURITY DEFINER; false for revoked/non-members and unknown keys.';
COMMENT ON FUNCTION public.set_staff_permission(UUID, UUID, TEXT, BOOLEAN) IS
  'Audited owner/manager write. Only an owner (or platform admin) may grant refund or manage_staff to bookings_only.';
COMMENT ON TABLE public.booking_qr_tokens IS
  'SHA-256 hashes of single-use QR pass tokens. Raw tokens are returned only by issue_booking_qr() and never stored.';
COMMENT ON COLUMN public.booking_qr_tokens.token_hash IS
  'SHA-256 hex of the raw 32-byte token. Raw token is never persisted or logged.';
COMMENT ON FUNCTION public.issue_booking_qr(UUID) IS
  'Issues/reissues a 32-byte random QR token for a booking owner or venue member. Token expires 24h after the slot end; old hash is replaced.';
COMMENT ON FUNCTION public.check_in_booking(TEXT) IS
  'Authenticated venue member with check_in permission. Opens 60 min before start; closes 60 min after start or at slot end (later of the two). Duplicate scans return the existing check-in with duplicate=true.';
COMMENT ON TABLE public.check_ins IS
  'One check-in per booking. Written only by check_in_booking(); no client table access.';
COMMENT ON TABLE public.offline_collections IS
  'Cash/UPI/card/other collections recorded by staff. Amounts are validated against the booking outstanding balance; total price snapshots are never changed.';
COMMENT ON FUNCTION public.record_offline_collection(UUID, BIGINT, TEXT, TEXT, TEXT) IS
  'Records an offline collection up to the outstanding balance. Idempotent per (venue, idempotency_key); marks payment_status paid only when fully collected.';
COMMENT ON TABLE public.daily_closings IS
  'One reconciliation per venue/business date (venue timezone). expected_cash is derived from cash collections and cash expenses; provider settlements are never invented.';
COMMENT ON FUNCTION public.close_day(UUID, DATE, BIGINT, TEXT) IS
  'Requires view_finance. Upserts a submitted closing, computes expected cash from collections/expenses and includes bookings/refunds in totals JSON. Approved closings cannot be overwritten.';
COMMENT ON FUNCTION public.approve_daily_closing(UUID) IS
  'Owner/manager approval for a submitted closing. Audited.';
COMMENT ON TABLE public.cash_handovers IS
  'Cash movement request between venue users. Owner/manager decides; nobody may decide their own request.';
COMMENT ON TABLE public.settlements IS
  'Provider settlement imports only. Intentionally has no client grants/RPCs; a future verified importer populates it. No money movement is inferred.';
COMMENT ON FUNCTION public.venue_operations_summary(UUID, DATE) IS
  'Safe finance totals for the owner UI. Requires view_finance; returns no raw rows or guest PII.';
COMMENT ON FUNCTION public.booking_payment_summary(UUID) IS
  'Safe booking balance for booking owners and venue members with view_bookings/view_finance. Returns no guest PII.';
