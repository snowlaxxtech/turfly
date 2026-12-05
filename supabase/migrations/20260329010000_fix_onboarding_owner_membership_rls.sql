-- Fix owner membership bootstrap deadlock on newly created venues.
--
-- 20260326000000_security_hardening_sweep.sql tightened public.has_venue_role()
-- to check public.owner_account_active(auth.uid()), but dropped the fallback
-- branch checking venues.owner_user_id = auth.uid() when 'owner' is in p_roles.
-- Because members_insert_scoped requires has_venue_role(venue_id, ARRAY['owner']),
-- a newly created venue could not insert its own first venue_members row.
--
-- This forward-only migration:
--   1. Restores the active-owner check on public.venues inside has_venue_role()
--      while preserving suspended-owner revocation via owner_account_active().
--   2. Adds an AFTER INSERT trigger on public.venues so every new venue
--      atomically receives its owner row in public.venue_members.
--   3. Backfills any existing draft/active venues missing their owner member row.

CREATE OR REPLACE FUNCTION public.has_venue_role(p_venue_id uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.owner_account_active(auth.uid())
    AND (
      EXISTS (
        SELECT 1
        FROM public.venue_members vm
        WHERE vm.venue_id = p_venue_id
          AND vm.user_id = auth.uid()
          AND vm.role::text = ANY (p_roles)
      )
      OR (
        'owner' = ANY (p_roles)
        AND EXISTS (
          SELECT 1
          FROM public.venues v
          WHERE v.id = p_venue_id
            AND v.owner_user_id = auth.uid()
        )
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.ensure_owner_venue_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.owner_user_id IS NOT NULL THEN
    INSERT INTO public.venue_members (venue_id, user_id, role)
    VALUES (NEW.id, NEW.owner_user_id, 'owner')
    ON CONFLICT (venue_id, user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS ensure_owner_venue_member ON public.venues;
CREATE TRIGGER ensure_owner_venue_member
AFTER INSERT ON public.venues
FOR EACH ROW
EXECUTE FUNCTION public.ensure_owner_venue_member();

INSERT INTO public.venue_members (venue_id, user_id, role)
SELECT v.id, v.owner_user_id, 'owner'
FROM public.venues v
WHERE v.owner_user_id IS NOT NULL
ON CONFLICT (venue_id, user_id) DO NOTHING;
