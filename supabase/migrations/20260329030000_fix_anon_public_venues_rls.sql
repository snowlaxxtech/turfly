-- Fix anonymous (public) SELECT on public.venues / public.public_venues.
--
-- 20260329000000_fix_venues_insert_returning_rls.sql referenced
-- public.owner_account_active(auth.uid()) directly inside venues_public_read
-- (which applies to BOTH anon and authenticated). Because EXECUTE on
-- public.owner_account_active(uuid) is intentionally revoked from anon,
-- Postgres rejected every anonymous SELECT on public_venues with
-- "permission denied for function owner_account_active", causing public
-- turf pages and subdomains (<slug>.bookturfly.in) to 404.
--
-- Fix: split SELECT policies cleanly by role so anon only evaluates
-- public.venue_is_public(id), while authenticated owners/members/admins
-- evaluate owner_user_id / owner_account_active / has_venue_membership.

DROP POLICY IF EXISTS venues_public_read ON public.venues;
DROP POLICY IF EXISTS venues_member_read ON public.venues;

CREATE POLICY venues_public_read ON public.venues
  FOR SELECT TO anon, authenticated
  USING (public.venue_is_public(id));

CREATE POLICY venues_member_read ON public.venues
  FOR SELECT TO authenticated
  USING (
    (owner_user_id = auth.uid() AND public.owner_account_active(auth.uid()))
    OR public.has_venue_membership(id, auth.uid())
    OR public.is_platform_admin()
  );

-- Ensure anon and authenticated can execute venue_is_public(uuid) and read public_venues.
GRANT EXECUTE ON FUNCTION public.venue_is_public(UUID) TO anon, authenticated, service_role;
GRANT SELECT ON public.public_venues TO anon, authenticated;
