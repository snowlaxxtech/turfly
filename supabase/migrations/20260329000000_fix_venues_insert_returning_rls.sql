-- Fix Postgres RLS INSERT ... RETURNING snapshot visibility on public.venues.
--
-- Previously, venues_public_read checked public.has_venue_membership(id, auth.uid()),
-- which is a STABLE SQL function that queries public.venues with the caller's
-- pre-INSERT snapshot. During `INSERT INTO public.venues ... RETURNING id`,
-- the newly inserted row is not yet visible to STABLE subqueries and the
-- venue_members row does not exist yet, causing Postgres to reject the RETURNING
-- tuple with "new row violates row-level security policy for table venues".
--
-- Evaluating `(owner_user_id = auth.uid() AND public.owner_account_active(auth.uid()))`
-- directly on the tuple resolves the RETURNING check cleanly while preserving
-- suspended-owner enforcement.

DROP POLICY IF EXISTS venues_public_read ON public.venues;
CREATE POLICY venues_public_read ON public.venues FOR SELECT
  USING (
    (owner_user_id = auth.uid() AND public.owner_account_active(auth.uid()))
    OR public.venue_is_public(id)
    OR public.has_venue_membership(id, auth.uid())
    OR public.is_platform_admin()
  );
