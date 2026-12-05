-- Enforce that once a venue is submitted or live, only platform admins can change its subdomain slug.
--
-- 1. Updates public.venues_guard_slug_change() so:
--    - Owners / staff / anon can NEVER change slug once status is pending_review, approved, or suspended.
--    - Platform admins (is_platform_admin()) and service_role CAN change it on support request.
-- 2. Adds public.admin_update_venue_slug(p_venue_id, p_new_slug, p_reason) with full audit logging.

CREATE OR REPLACE FUNCTION public.venues_guard_slug_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.slug IS DISTINCT FROM OLD.slug THEN
    IF OLD.status IN ('approved', 'pending_review', 'suspended') THEN
      IF COALESCE(auth.role(), '') IN ('authenticated', 'anon') AND NOT public.is_platform_admin() THEN
        RAISE EXCEPTION 'slug_change_requires_admin';
      END IF;
    ELSIF COALESCE(auth.role(), '') IN ('authenticated', 'anon') AND NOT public.is_platform_admin() THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.venue_slug_reservations r
        WHERE r.slug = NEW.slug
          AND r.owner_user_id = auth.uid()
          AND r.state IN ('reserved', 'pending_approval')
      ) THEN
        RAISE EXCEPTION 'slug_not_reserved';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_venue_slug(
  p_venue_id UUID,
  p_new_slug TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_slug TEXT := public.normalize_venue_slug(p_new_slug);
  v_old_slug TEXT;
  v_owner UUID;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.is_platform_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;
  IF v_slug IS NULL OR length(v_slug) < 3 OR length(v_slug) > 60 OR v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
    RAISE EXCEPTION 'invalid_slug';
  END IF;

  SELECT slug, owner_user_id INTO v_old_slug, v_owner
  FROM public.venues
  WHERE id = p_venue_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'venue_not_found'; END IF;

  IF v_old_slug = v_slug THEN
    RETURN jsonb_build_object('ok', true, 'venue_id', p_venue_id, 'old_slug', v_old_slug, 'new_slug', v_slug, 'unchanged', true);
  END IF;

  IF EXISTS (SELECT 1 FROM public.venues WHERE slug = v_slug AND id <> p_venue_id) THEN
    RAISE EXCEPTION 'slug_taken';
  END IF;

  UPDATE public.venues
  SET slug = v_slug, updated_at = now()
  WHERE id = p_venue_id;

  -- Keep slug reservation table consistent if a reservation existed for this venue.
  UPDATE public.venue_slug_reservations
  SET state = 'released', updated_at = now()
  WHERE venue_id = p_venue_id AND slug = v_old_slug;

  INSERT INTO public.venue_slug_reservations (slug, owner_user_id, venue_id, state, reserved_until)
  VALUES (v_slug, v_owner, p_venue_id, 'published', now() + INTERVAL '100 years')
  ON CONFLICT (slug) DO UPDATE
    SET owner_user_id = EXCLUDED.owner_user_id,
        venue_id = EXCLUDED.venue_id,
        state = 'published',
        updated_at = now();

  INSERT INTO public.audit_logs (actor, action, entity, entity_id, venue_id, metadata)
  VALUES (
    v_user,
    'admin.venue_slug_changed',
    'venues',
    p_venue_id::TEXT,
    p_venue_id,
    jsonb_build_object('old_slug', v_old_slug, 'new_slug', v_slug, 'reason', NULLIF(trim(COALESCE(p_reason, '')), ''))
  );

  RETURN jsonb_build_object('ok', true, 'venue_id', p_venue_id, 'old_slug', v_old_slug, 'new_slug', v_slug);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_venue_slug(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_venue_slug(UUID, TEXT, TEXT) TO authenticated, service_role;
