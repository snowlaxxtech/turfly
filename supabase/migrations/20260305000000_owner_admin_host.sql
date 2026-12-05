-- Turfly owner admin host resolution + slug-change guard.

CREATE OR REPLACE FUNCTION public.venue_admin_by_slug(p_slug TEXT)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', v.id, 'name', v.name, 'slug', v.slug, 'status', v.status
  )
  FROM public.venues v
  WHERE v.slug = public.normalize_venue_slug(p_slug)
  LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.venue_admin_by_slug(TEXT) TO anon, authenticated;

-- Draft venues may change their slug while a live reservation exists. Published
-- venues cannot silently change their public address.
CREATE OR REPLACE FUNCTION public.venues_guard_slug_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.slug IS DISTINCT FROM OLD.slug THEN
    IF OLD.status IN ('approved', 'pending_review', 'suspended') THEN
      RAISE EXCEPTION 'slug_change_requires_admin';
    END IF;
    IF COALESCE(auth.role(), '') IN ('authenticated', 'anon') THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.venue_slug_reservations r
        WHERE r.slug = NEW.slug AND r.owner_user_id = auth.uid()
          AND r.state IN ('reserved', 'pending_approval')
      ) THEN
        RAISE EXCEPTION 'slug_not_reserved';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS venues_guard_slug_change ON public.venues;
CREATE TRIGGER venues_guard_slug_change BEFORE UPDATE ON public.venues
FOR EACH ROW EXECUTE FUNCTION public.venues_guard_slug_change();
