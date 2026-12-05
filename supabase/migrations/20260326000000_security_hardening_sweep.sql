-- =============================================================================
-- Turfly Security Hardening Sweep (2026-03-26)
-- Forward-only migration closing remaining P1/P2 audit findings:
--   1. Suspended owner revocation across has_venue_role() (P1-2)
--   2. Restrict owner_phone_verified() boolean oracle to self or platform admin (P2-11)
--   3. Revoke anon direct SELECT on internal created_by columns (P2-3)
--   4. Revoke pgmq schema privileges from PUBLIC/anon/authenticated when present (P2-8)
-- =============================================================================

-- 1. Make has_venue_role() owner-account-active aware so suspended owners cannot
--    read customer PII or mutate staff/branding/review/handover records.
CREATE OR REPLACE FUNCTION public.has_venue_role(p_venue_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.owner_account_active(auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.venue_members vm
      WHERE vm.venue_id = p_venue_id
        AND vm.user_id = auth.uid()
        AND vm.role::text = ANY (p_roles)
    );
$$;

-- 2. Restrict owner_phone_verified() to self or platform admin.
CREATE OR REPLACE FUNCTION public.owner_phone_verified(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target uuid := COALESCE(p_user_id, auth.uid());
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;
  IF v_target <> auth.uid() AND NOT public.is_platform_admin() THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1
    FROM auth.users u
    WHERE u.id = v_target
      AND u.phone IS NOT NULL
      AND u.phone_confirmed_at IS NOT NULL
  );
END;
$$;

-- 3. Restrict anon column-level visibility on venue_closures and venue_branding_versions
--    so internal created_by UUIDs and private notes are never exposed to anonymous callers.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'venue_closures'
  ) THEN
    REVOKE SELECT ON public.venue_closures FROM anon;
    GRANT SELECT (id, venue_id, court_id, starts_at, ends_at, created_at)
      ON public.venue_closures TO anon;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'venue_branding_versions'
  ) THEN
    REVOKE SELECT ON public.venue_branding_versions FROM anon;
    GRANT SELECT (id, venue_id, version, status, config, published_at, created_at)
      ON public.venue_branding_versions TO anon;
  END IF;
END $$;

-- 4. Lock down pgmq schema privileges if extension is installed.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'pgmq') THEN
    REVOKE ALL ON SCHEMA pgmq FROM PUBLIC, anon, authenticated;
    REVOKE ALL ON ALL TABLES IN SCHEMA pgmq FROM PUBLIC, anon, authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA pgmq FROM PUBLIC, anon, authenticated;
  END IF;
END $$;
