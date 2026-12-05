-- Harden platform-admin database access with an MFA assurance check.
-- The middleware already gates admin pages and actions; this closes the
-- direct PostgREST and RPC path for an authenticated AAL1 session.
--
-- Service-role traffic is allowed because it is only issued to trusted server
-- code. Normal platform roles must present an AAL2 JWT after TOTP enrolment.

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.platform_roles pr
      WHERE pr.user_id = auth.uid()
        AND pr.role = 'platform_admin'
    )
    AND (
      COALESCE(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      OR COALESCE(auth.role(), '') = 'service_role'
    );
$$;

COMMENT ON FUNCTION public.is_platform_admin() IS
  'Platform admin check for RLS and RPCs. Requires AAL2 for user sessions; service_role is trusted server code.';
