-- Turfly launch privacy and legacy-RPC hardening.
-- Forward-only. Does not rewrite already-applied migrations.

-- The compatibility view exposed owner UUIDs to any authenticated user.
REVOKE ALL ON TABLE public.business_members_public FROM PUBLIC, anon, authenticated;

-- Legacy booking RPCs are not used by the current app. They accepted client
-- amounts/status and/or allowed public booking-code enumeration.
REVOKE ALL ON FUNCTION public.reserve_slot(
  UUID, UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, TEXT, TEXT, BIGINT, public.payment_method
) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.check_booking_status(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_booking_status(TEXT) TO service_role;

-- Owners must not be able to reactivate a suspended owner account themselves.
CREATE OR REPLACE FUNCTION public.guard_owner_account_status()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT public.is_platform_admin()
     AND auth.uid() = OLD.user_id THEN
    RAISE EXCEPTION 'owner_status_requires_admin';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS owner_accounts_guard_status ON public.owner_accounts;
CREATE TRIGGER owner_accounts_guard_status BEFORE UPDATE ON public.owner_accounts
FOR EACH ROW EXECUTE FUNCTION public.guard_owner_account_status();

-- A manager may manage operational staff but may not delete a co-owner.
DROP POLICY IF EXISTS members_delete_manager ON public.venue_members;
CREATE POLICY members_delete_scoped ON public.venue_members FOR DELETE
  USING (
    user_id = auth.uid()
    OR public.is_platform_admin()
    OR (
      role <> 'owner'
      AND public.has_venue_role(venue_id, ARRAY['owner', 'manager'])
    )
    OR (
      role = 'owner'
      AND public.has_venue_role(venue_id, ARRAY['owner'])
    )
  );

COMMENT ON FUNCTION public.guard_owner_account_status() IS
  'Blocks self-reactivation/suspension changes by owners; platform admin only.';
